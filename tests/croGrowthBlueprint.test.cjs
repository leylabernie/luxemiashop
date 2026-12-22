const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { build, buildSync } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');

const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function loadTsModule(relPath, define = {}) {
  const { outputFiles } = buildSync({
    entryPoints: [path.join(root, relPath)],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    packages: 'external',
    jsx: 'automatic',
    alias: { '@': path.join(root, 'src') },
    define,
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, mod, mod.exports);
  return mod.exports;
}

function loadPageWithoutChrome(relPath) {
  const source = read(relPath)
    .replace(/^import \{ (Header|Footer|SEOHead) \} from .*;$/gm, 'const $1 = () => null;')
    .replace(/^import (Header|Footer|SEOHead) from .*;$/gm, 'const $1 = () => null;');
  const { outputFiles } = buildSync({
    stdin: { contents: source, loader: 'tsx', resolveDir: root },
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    packages: 'external',
    jsx: 'automatic',
    alias: { '@': path.join(root, 'src') },
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, mod, mod.exports);
  return mod.exports.default;
}

test('Task 1: /alterations page, policy redirects, and Footer policy/contact links are wired', () => {
  const Alterations = loadPageWithoutChrome('src/pages/Alterations.tsx');
  const html = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Alterations)));

  assert.match(html, /2-inch.*internal seam allowance|2-Inch Internal Seam Allowance/i);
  assert.match(html, /\$20.*Local Alteration Credit/i);
  assert.match(html, /5–7 business days to US\/UK\/CA via DHL\/FedEx/);
  assert.match(html, /Other shipping methods and rates, if available/);
  assert.match(html, /Custom stitching delivery: 15–18 business days total/);
  assert.doesNotMatch(html, /ships? (?:within )?1–2 business days|6–9 business days|8–12 business days/);
  assert.match(html, /3-Point Quality Assurance Check/);
  assert.match(html, /hello@luxemia\.shop/);
  assert.match(html, /\+1-215-341-9990/);
  assert.doesNotMatch(html, /continuous unboxing/i);

  const vercel = JSON.parse(read('vercel.json'));
  const redirectSources = new Set((vercel.redirects || []).map((r) => r.source));
  for (const expectedSource of [
    '/policies/refund-policy',
    '/policies/return-policy',
    '/policies/shipping-policy',
    '/policies/privacy-policy',
    '/policies/terms-of-service',
    '/pages/alterations-policy',
    '/alteration-policy',
  ]) {
    assert.ok(redirectSources.has(expectedSource), `Missing redirect source ${expectedSource}`);
  }

  const rewriteSources = (vercel.rewrites || []).map((r) => r.source);
  const gmcIdx = rewriteSources.indexOf('/api/gmc-feed');
  const spaIdx = rewriteSources.indexOf('/((?!api/|assets/|.*\\..*).*)');
  assert.ok(gmcIdx >= 0, 'Missing /api/gmc-feed rewrite in vercel.json');
  assert.ok(spaIdx === -1 || gmcIdx < spaIdx, '/api/gmc-feed rewrite must precede SPA fallback');

  const FooterMod = loadTsModule('src/components/layout/Footer.tsx');
  const Footer = FooterMod.Footer || FooterMod.default;
  const footerHtml = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Footer)));
  for (const href of ['/shipping', '/returns', '/alterations', '/privacy', '/terms', '/contact']) {
    assert.ok(footerHtml.includes(`href="${href}"`), `Footer missing policy link ${href}`);
  }
  assert.match(footerHtml, /hello@luxemia\.shop/);
  assert.match(footerHtml, /215.*341.*9990/);
  assert.match(footerHtml, /Philadelphia, PA/);
});

test('Task 2: EstimatedDeliveryBadge uses approved route-based timing without inferred dates and SizingAlterationCallout guards jewelry', () => {
  const {
    EstimatedDeliveryBadge,
    buildEstimatedDeliveryBadgeModel,
  } = loadTsModule('src/components/pdp/EstimatedDeliveryBadge.tsx');
  const { SizingAlterationCallout } = loadTsModule('src/components/pdp/SizingAlterationCallout.tsx');

  const readyModel = buildEstimatedDeliveryBadgeModel({ isCustomTailored: false });
  assert.equal(readyModel.headline, 'Ready-to-Ship ready-made sizes dispatch promptly');
  assert.match(readyModel.subline, /5–7 business days to US\/UK\/CA via DHL\/FedEx/);
  assert.match(readyModel.subline, /Other shipping methods and rates, if available/);
  assert.doesNotMatch(readyModel.subline, /1–2 business days|6–9 business days|8–12 business days/);

  const customModel = buildEstimatedDeliveryBadgeModel({ isCustomTailored: true });
  assert.equal(customModel.headline, 'Custom or finishing requests add handling before dispatch');
  assert.match(customModel.subline, /Custom stitching delivery: 15–18 business days total/);
  assert.match(customModel.subline, /15–18 business days total/);
  assert.match(customModel.subline, /15–18 business days total/);
  assert.match(customModel.subline, /Dates are estimates, not guarantees/);
  assert.doesNotMatch(customModel.subline, /6–9 business days|8–12 business days total/);

  const badgeHtml = renderToStaticMarkup(
    React.createElement(EstimatedDeliveryBadge, { isCustomTailored: false }),
  );
  assert.match(badgeHtml, /data-testid="estimated-delivery-badge"/);
  assert.match(badgeHtml, /Ready-to-Ship ready-made sizes dispatch promptly/);
  assert.match(badgeHtml, /5–7 business days to US\/UK\/CA via DHL\/FedEx/);
  assert.doesNotMatch(badgeHtml, /Oct 26|Oct 29|Nov 3|6–9 business days/);

  // Verify EstimatedDeliveryBadge sits directly inside #product-add-to-bag in ProductInfo.tsx
  const productInfoSource = read('src/components/product/ProductInfo.tsx');
  const addToBagIdx = productInfoSource.indexOf('id="product-add-to-bag"');
  const badgeIdx = productInfoSource.indexOf('<EstimatedDeliveryBadge', addToBagIdx);
  assert.ok(addToBagIdx > 0 && badgeIdx > addToBagIdx, 'EstimatedDeliveryBadge must render under Add to Bag');

  // SizingAlterationCallout renders apparel details and omits jewelry
  const apparelHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(SizingAlterationCallout, {
        productTitle: 'Teal Georgette Embroidered Lehenga Choli',
        productType: 'Lehenga Choli',
        includedPieces: 'Lehenga skirt, choli blouse, and embroidered dupatta.',
        fabricSummary: 'Faux Georgette with soft micro-crepe lining',
      }),
    ),
  );
  assert.match(apparelHtml, /data-testid="sizing-alteration-callout"/);
  assert.match(apparelHtml, /Inner Lining Fabric/);
  assert.match(apparelHtml, /2-Inch Seam Margin/);
  assert.match(apparelHtml, /\$20 USD in Local Alteration Credit/);

  const jewelryHtml = renderToStaticMarkup(
    React.createElement(SizingAlterationCallout, {
      productTitle: 'Kundan Choker Necklace Set',
      isJewelry: true,
    }),
  );
  assert.equal(jewelryHtml, '');
});

test('Task 3: Cross-domain GA4 linker decoration, item_category inference, and Google Ads conversion dispatch', () => {
  const { appendGaLinkerParams, isCheckoutRedirectHost, CROSS_DOMAIN_LINKER_DOMAINS } = loadTsModule('src/lib/gaLinker.ts');

  for (const expectedDomain of [
    'luxemia.shop',
    'www.luxemia.shop',
    'checkout.luxemia.shop',
    'lovable-project-zlh0w.myshopify.com',
  ]) {
    assert.ok(CROSS_DOMAIN_LINKER_DOMAINS.includes(expectedDomain), `Missing ${expectedDomain}`);
  }
  assert.equal(isCheckoutRedirectHost('lovable-project-zlh0w.myshopify.com'), true);
  assert.equal(isCheckoutRedirectHost('checkout.luxemia.shop'), true);
  assert.equal(isCheckoutRedirectHost('evil.example.com'), false);

  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  try {
    globalThis.document = { cookie: '_ga=GA1.1.123456789.1700000000; other=1' };
    globalThis.window = { location: { search: '?_gl=1*abc123*_ga*MTIz' } };

    const decorated = appendGaLinkerParams(
      'https://lovable-project-zlh0w.myshopify.com/cart/c/token123?key=abc',
    );
    const parsed = new URL(decorated);
    assert.equal(parsed.searchParams.get('key'), 'abc');
    assert.equal(parsed.searchParams.get('_ga'), 'GA1.1.123456789.1700000000');
    assert.equal(parsed.searchParams.get('_gl'), '1*abc123*_ga*MTIz');

    const checkoutSubdomain = appendGaLinkerParams('https://checkout.luxemia.shop/checkouts/cn/xyz');
    assert.equal(new URL(checkoutSubdomain).searchParams.get('_ga'), 'GA1.1.123456789.1700000000');

    // Never leak GA cookies to unrelated external domains
    const externalUrl = 'https://instagram.com/luxemiashop';
    assert.equal(appendGaLinkerParams(externalUrl), externalUrl);

    // Verify GA4 add_to_cart & begin_checkout items include item_category, item_brand, price, and optional Google Ads conversion
    const events = [];
    globalThis.window = {
      location: { search: '' },
      addEventListener() {},
      removeEventListener() {},
      luxemiaGoogleAdsConfig: {
        conversionId: 'AW-999888777',
        addToCartLabel: 'atcLabel123',
        beginCheckoutLabel: 'chkLabel456',
      },
      gtag: (...args) => events.push(args),
    };
    const analytics = loadTsModule('src/hooks/useAnalytics.ts');

    analytics.trackAddToCart({
      id: 'gid://shopify/ProductVariant/42',
      name: 'Emerald Silk Bridal Lehenga Choli',
      price: 289.0,
      quantity: 1,
      variant: 'M',
    });
    analytics.trackBeginCheckout(
      [
        {
          id: 'gid://shopify/ProductVariant/42',
          name: 'Emerald Silk Bridal Lehenga Choli',
          price: 289.0,
          quantity: 1,
        },
      ],
      289.0,
    );

    const atcGa4 = events.find((e) => e[0] === 'event' && e[1] === 'add_to_cart');
    assert.ok(atcGa4);
    assert.equal(atcGa4[2].currency, 'USD');
    assert.equal(atcGa4[2].value, 289);
    assert.equal(atcGa4[2].items[0].item_id, 'gid://shopify/ProductVariant/42');
    assert.equal(atcGa4[2].items[0].item_brand, 'LuxeMia');
    assert.equal(atcGa4[2].items[0].item_category, 'Lehengas');

    const adsEvents = events.filter((e) => e[0] === 'event' && e[1] === 'conversion');
    assert.equal(adsEvents.length, 2);
    assert.equal(adsEvents[0][2].send_to, 'AW-999888777/atcLabel123');
    assert.equal(adsEvents[1][2].send_to, 'AW-999888777/chkLabel456');
  } finally {
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
  }
});

test('Task 4: /api/gmc-feed builds optimized titles, canonical luxemia.shop links, JPEG images, XML, and 19-col CSV', async () => {
  const gmc = loadTsModule('api/gmc-feed.ts');

  const sampleProduct = {
    id: 'gid://shopify/Product/8801',
    handle: 'teal-georgette-sequin-sangeet-lehenga-choli',
    title: 'Handcrafted Teal Georgette Sequin Sangeet Lehenga Choli',
    description: '<p>100% authentic artisan-made teal georgette lehenga choli with zari and sequin embroidery for sangeet nights. Ships worldwide with free returns.</p>',
    vendor: 'LuxeMia',
    productType: 'Lehenga Choli',
    availableForSale: true,
    tags: ['sangeet', 'georgette', 'sequin'],
    featuredImage: { url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/lehenga-hero.webp?v=123&format=webp' },
    images: {
      edges: [
        { node: { url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/lehenga-hero.webp?v=123&format=webp' } },
        { node: { url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/lehenga-back.png?v=124' } },
      ],
    },
    variants: {
      edges: [
        {
          node: {
            id: 'gid://shopify/ProductVariant/99001',
            title: 'M / Teal',
            sku: 'LM-99001',
            availableForSale: true,
            price: { amount: '219.00', currencyCode: 'USD' },
            compareAtPrice: { amount: '259.00', currencyCode: 'USD' },
            image: null,
            selectedOptions: [
              { name: 'Size', value: 'M' },
              { name: 'Color', value: 'Teal' },
            ],
          },
        },
        {
          node: {
            id: 'gid://shopify/ProductVariant/99002',
            title: 'L / Teal',
            sku: 'LM-99002',
            availableForSale: true,
            price: { amount: '219.00', currencyCode: 'USD' },
            compareAtPrice: { amount: '259.00', currencyCode: 'USD' },
            image: null,
            selectedOptions: [
              { name: 'Size', value: 'L' },
              { name: 'Color', value: 'Teal' },
            ],
          },
        },
      ],
    },
  };

  const rows = gmc.buildGmcFeedRows([sampleProduct]);
  assert.equal(rows.length, 2);
  const row = rows[0];

  assert.equal(row.id, 'LM-99001');
  assert.equal(row.itemGroupId, 'teal-georgette-sequin-sangeet-lehenga-choli');
  // Merchant titles now lead with garment, color and fabric; the brand has its own field.
  assert.match(row.title, /^Lehenga Choli in /);
  assert.match(row.title, /Georgette/);
  assert.match(row.title, /Teal/);
  assert.match(row.title, /for Sangeet \(M\)$/);
  assert.ok(row.title.length <= 150);
  assert.doesNotMatch(row.title, /handcrafted|artisan|100%|worldwide/i);
  assert.doesNotMatch(row.description, /handcrafted|artisan|100%\s*authentic|worldwide|free returns|<p>/i);
  assert.equal(row.link, 'https://luxemia.shop/product/teal-georgette-sequin-sangeet-lehenga-choli?variant=99001');
  assert.match(row.imageLink, /\.jpg\?v=123$/);
  assert.doesNotMatch(row.imageLink, /webp|avif/i);
  assert.equal(row.price, '259.00 USD');
  assert.equal(row.salePrice, '219.00 USD');
  assert.equal(row.availability, 'in_stock');
  assert.equal(row.condition, 'new');
  assert.equal(row.brand, 'LuxeMia');

  const xml = gmc.serializeGmcXml(rows);
  assert.match(xml, /xmlns:g="http:\/\/base\.google\.com\/ns\/1\.0"/);
  assert.match(xml, /<g:id>LM-99001<\/g:id>/);
  assert.match(xml, /<g:link>https:\/\/luxemia\.shop\/product\/teal-georgette-sequin-sangeet-lehenga-choli\?variant=99001<\/g:link>/);
  assert.match(xml, /<g:checkout_link_template>https:\/\/luxemia\.shop\/cart\/99001:1<\/g:checkout_link_template>/);
  assert.match(xml, /<g:price>259\.00 USD<\/g:price>/);
  assert.match(xml, /<g:sale_price>219\.00 USD<\/g:sale_price>/);
  assert.match(xml, /<g:size_type>regular<\/g:size_type>/);
  assert.match(xml, /<g:size_system>US<\/g:size_system>/);
  assert.doesNotMatch(xml, /<g:country>US<\/g:country>/);
  for (const country of ['CA', 'GB', 'AU', 'NZ', 'ZA', 'MU']) {
    assert.match(xml, new RegExp(`<g:country>${country}</g:country>`));
  }

  const csv = gmc.serializeGmcCsv(rows);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0].split(',').length, 19);
  assert.equal(
    lines[0],
    'id,title,description,link,image_link,availability,price,google_product_category,brand,condition,gender,age_group,color,material,size,identifier_exists,custom_label_0,custom_label_1,shipping',
  );

  // Verify merchant ID continuity mode + production handle exclusions + committed WebP->JPG map
  const merchantRows = gmc.buildGmcFeedRows([sampleProduct], { idMode: 'merchant' });
  assert.equal(merchantRows[0].id, 'teal-georgette-sequin-sangeet-lehenga-choli-99001');

  const longHandleRows = gmc.buildGmcFeedRows(
    [
      {
        ...sampleProduct,
        handle: 'teal-georgette-sequin-sangeet-lehenga-choli-extra-long-bridal-edition',
      },
    ],
    { idMode: 'merchant' },
  );
  assert.equal(longHandleRows[0].id, 'p8801-v99001');

  const excludedRows = gmc.buildGmcFeedRows([
    { ...sampleProduct, handle: 'luxemia-tailoring-saree-finishing-add-ons' },
    { ...sampleProduct, handle: '3d-peacock-mirror-work-italian-silk-ready-made-blouse' },
    { ...sampleProduct, handle: 'aqua-blue-ready-to-wear-jacquard-silk-saree' },
  ]);
  assert.equal(excludedRows.length, 0);

  assert.equal(
    gmc.forceGmcSafeImageUrl(
      'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/17708061151830169163.webp?v=1770806115',
    ),
    'https://luxemia.shop/images/gmc/17708061151830169163.jpg',
  );
});

test('Post-Deployment Check 1: Server-side HTML emits JSON-LD schemas in <head> before client hydration', async () => {
  const { generateProductHtml } = loadTsModule('src/middleware/htmlGenerator.ts');

  const fixtureProduct = {
    id: 'gid://shopify/Product/91001',
    handle: 'crimson-banarasi-silk-bridal-lehenga',
    title: 'Crimson Banarasi Silk Bridal Lehenga',
    description: 'Crimson Banarasi silk bridal lehenga choli with zari embroidery.',
    vendor: 'LuxeMia',
    productType: 'Lehenga Choli',
    tags: ['silk', 'zari'],
    priceRange: {
      minVariantPrice: { amount: '349.00', currencyCode: 'USD' },
      maxVariantPrice: { amount: '349.00', currencyCode: 'USD' },
    },
    options: [{ name: 'Size', values: ['S', 'M'] }],
    images: {
      edges: [
        {
          node: {
            url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/crimson-lehenga-1.jpg?v=1',
            altText: 'Crimson Banarasi Silk Bridal Lehenga',
          },
        },
      ],
    },
    variants: {
      edges: [
        {
          node: {
            id: 'gid://shopify/ProductVariant/55001',
            title: 'S',
            sku: 'LM-55001',
            availableForSale: true,
            price: { amount: '349.00', currencyCode: 'USD' },
            compareAtPrice: null,
            image: null,
            selectedOptions: [{ name: 'Size', value: 'S' }],
          },
        },
      ],
    },
  };

  const serverHtml = generateProductHtml(
    fixtureProduct,
    'https://luxemia.shop/product/crimson-banarasi-silk-bridal-lehenga',
  );
  const headSection = serverHtml.split('</head>')[0];
  const prerenderSchemaMatches = [
    ...headSection.matchAll(
      /<script type="application\/ld\+json" data-prerender-schema>([\s\S]*?)<\/script>/g,
    ),
  ];
  assert.ok(prerenderSchemaMatches.length >= 5, 'Expected >= 5 server-side JSON-LD scripts in <head>');

  const parsedSchemas = prerenderSchemaMatches.map((m) => JSON.parse(m[1]));
  const types = parsedSchemas.map((s) => s['@type']);
  assert.ok(types.includes('Organization'));
  assert.ok(types.includes('Product'));
  assert.ok(types.includes('BreadcrumbList'));
  assert.ok(types.includes('WebPage'));
  assert.ok(types.includes('FAQPage'));

  // Verify main.tsx strips [data-prerender-schema] right before createRoot hydration to prevent duplicates
  const mainTsx = fs.readFileSync(path.join(root, 'src/main.tsx'), 'utf8');
  assert.match(mainTsx, /querySelectorAll\(['"]script\[data-prerender-schema\]['"]\)/);
});

test('Post-Deployment Check 2: Add-to-Cart -> Checkout URL carries _ga & _gl even when gtag sets cookie after drawer opens', async () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;

  try {
    const storageMap = new Map();
    globalThis.localStorage = {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: (k) => storageMap.delete(k),
      clear: () => storageMap.clear(),
    };

    // Start BEFORE gtag.js has set _ga cookie (simulating deferred requestIdleCallback load)
    globalThis.document = { cookie: '' };
    globalThis.window = {
      location: { search: '' },
      gtag: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      localStorage: globalThis.localStorage,
    };

    const built = await build({
      entryPoints: [path.join(root, 'src/stores/cartStore.ts')],
      bundle: true,
      write: false,
      platform: 'node',
      format: 'cjs',
      packages: 'external',
      alias: { '@': path.join(root, 'src') },
      plugins: [
        {
          name: 'mock-shopify-checkout',
          setup(b) {
            b.onResolve({ filter: /^@\/lib\/shopify$/ }, (a) => ({
              path: a.path,
              namespace: 'shopify-mock',
            }));
            b.onLoad({ filter: /.*/, namespace: 'shopify-mock' }, () => ({
              contents: `
                import { appendGaLinkerParams } from './gaLinker';
                export const createStorefrontCheckout = async () =>
                  appendGaLinkerParams('https://checkout.luxemia.shop/cart/c/Z2NwLXVzLWVhc3QxOjAx?channel=online_store&return_url=https%3A%2F%2Fluxemia.shop%2Forder-confirmation');
                export const fetchProductLookupByHandle=async()=>({status:'unavailable'}); export const fetchVariantLookupById=async()=>({status:'unavailable'}); export const fetchVariantLookupByIds=async()=>new Map();
              `,
              loader: 'ts',
              resolveDir: path.join(root, 'src/lib'),
            }));
            b.onResolve({ filter: /^sonner$/ }, () => ({ path: 'sonner', namespace: 'sonner-mock' }));
            b.onLoad({ filter: /.*/, namespace: 'sonner-mock' }, () => ({
              contents: `export const toast = { error() {}, success() {}, warning() {}, message() {} };`,
              loader: 'js',
            }));
          },
        },
      ],
    });

    const mod = { exports: {} };
    new Function('exports', 'require', 'module', '__filename', '__dirname', built.outputFiles[0].text)(
      mod.exports,
      require,
      mod,
      path.join(root, 'src/stores/cartStore.ts'),
      path.join(root, 'src/stores'),
    );

    const { useCartStore } = mod.exports;
    useCartStore.getState().clearCart();
    useCartStore.getState().addItem({
      product: {
        node: {
          id: 'gid://shopify/Product/91001',
          title: 'Crimson Banarasi Silk Bridal Lehenga',
          handle: 'crimson-banarasi-silk-bridal-lehenga',
          productType: 'Lehenga Choli',
          vendor: 'LuxeMia',
        },
      },
      variantId: 'gid://shopify/ProductVariant/55001',
      variantTitle: 'S',
      price: { amount: '349.00', currencyCode: 'USD' },
      quantity: 1,
      selectedOptions: [{ name: 'Size', value: 'S' }],
    });

    const initialCheckoutUrl = await useCartStore.getState().createCheckout({ trackEvents: false });
    assert.ok(initialCheckoutUrl.startsWith('https://checkout.luxemia.shop/cart/c/'));

    // Now gtag.js finishes loading and writes _ga cookie + _gl in URL BEFORE shopper clicks "Proceed to Secure Checkout"
    globalThis.document.cookie = '_ga=GA1.1.482910374.1795540000';
    globalThis.window.location.search = '?_gl=1*xyz987*_ga*NDgyOTEwMzc0LjE3OTU1NDAwMDA.';

    const anchorTarget = { href: initialCheckoutUrl };
    useCartStore.getState().trackCheckoutClick({ currentTarget: anchorTarget });

    const finalRedirectUrl = new URL(anchorTarget.href);
    assert.equal(finalRedirectUrl.hostname, 'checkout.luxemia.shop');
    assert.equal(finalRedirectUrl.searchParams.get('_ga'), 'GA1.1.482910374.1795540000');
    assert.equal(finalRedirectUrl.searchParams.get('_gl'), '1*xyz987*_ga*NDgyOTEwMzc0LjE3OTU1NDAwMDA.');
  } finally {
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
    globalThis.localStorage = originalLocalStorage;
  }
});

test('Phase 2 Check: CartDrawer activates WhatsApp Sizing & Stitching Concierge for carts > $200', async () => {
  const result = await build({
    entryPoints: [path.join(root, 'src/components/cart/CartDrawer.tsx')],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    jsx: 'automatic',
    external: ['react', 'react/jsx-runtime'],
    plugins: [
      {
        name: 'cart-drawer-fixtures',
        setup(b) {
          b.onResolve({ filter: /^@\/lib\/measurementRequest$/ }, () => ({
            path: path.join(root, 'src/lib/measurementRequest.ts'),
          }));
          b.onResolve({ filter: /^@\/config\/shippingPolicy$/ }, () => ({
            path: path.join(root, 'src/config/shippingPolicy.ts'),
          }));
          b.onResolve({ filter: /^(framer-motion|lucide-react|@\/)/ }, (a) => ({
            path: a.path,
            namespace: 'fixture',
          }));
          b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => {
            let contents = 'export default () => null;';
            if (a.path === 'framer-motion') {
              contents = `import React from 'react'; export const AnimatePresence = React.Fragment; export const motion = new Proxy({}, { get: (_, tag) => ({ children, className, role }) => React.createElement(tag, { className, role }, children) });`;
            } else if (a.path === 'lucide-react') {
              contents = `export const X=()=>null,Minus=X,Plus=X,Trash2=X,Loader2=X,ArrowRight=X,ShieldCheck=X,Award=X,Truck=X,Copy=X;`;
            } else if (a.path.includes('cartStore')) {
              contents = `export const useCartStore = () => globalThis.__conciergeCartFixture;`;
            } else if (a.path.includes('serviceAddOns')) {
              contents = `export const isGarmentAlterationCartLine = () => false; export const isHiddenBillingProductHandle = () => false;`;
            } else if (a.path.includes('imageUtils')) {
              contents = `export const getOptimizedImage = (x) => x;`;
            } else if (a.path.includes('/button')) {
              contents = `import React from 'react'; export const Button = ({ children, asChild, variant, size, ...props }) => asChild ? React.cloneElement(React.Children.only(children), props) : React.createElement('button', props, children);`;
            } else if (a.path.includes('welcomeOffer')) {
              contents = `export const WELCOME_OFFER = { code: 'FIRST10', discountPercent: 10, oneUsePerCustomer: true, appliesAtCheckout: true, usFreeShippingAfterDiscounts: true, enabled: true };`;
            }
            return { contents, loader: 'js' };
          });
        },
      },
    ],
  });

  const mod = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, mod, mod.exports);
  const CartDrawer = mod.exports.default;

  const renderBag = (amount) => {
    globalThis.__conciergeCartFixture = {
      items: [
        {
          variantId: 'gid://shopify/ProductVariant/99',
          variantTitle: 'Custom Stitched / M',
          selectedOptions: [],
          quantity: 1,
          price: { amount: String(amount), currencyCode: 'USD' },
          product: {
            node: {
              handle: 'crimson-banarasi-lehenga',
              title: 'Crimson Banarasi Lehenga',
              images: { edges: [] },
              variants: { edges: [] },
            },
          },
        },
      ],
      isLoading: false,
      checkoutError: null,
      checkoutUrl: 'https://checkout.luxemia.shop/cart/c/token123?channel=online_store',
      trackCheckoutClick() {},
      trackCartView() {},
    };
    return renderToStaticMarkup(React.createElement(CartDrawer, { isOpen: true, onClose: () => {} }));
  };

  assert.doesNotMatch(renderBag(199.99), /data-testid="whatsapp-cart-concierge"/);

  const highValueHtml = renderBag(249.0);
  assert.match(highValueHtml, /data-testid="whatsapp-cart-concierge"/);
  assert.match(highValueHtml, /https:\/\/wa\.me\/12153419990\?text=/);
  assert.match(highValueHtml, /Crimson%20Banarasi%20Lehenga/);
  assert.match(highValueHtml, /%24249\.00/);
});
