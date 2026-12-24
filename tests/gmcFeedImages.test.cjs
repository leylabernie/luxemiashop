const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const test = require('node:test');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
const CDN = 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files';

function loadTsModule(relativePath, expose = '') {
  const filename = path.join(root, relativePath);
  const input = expose
    ? { stdin: { contents: `${fs.readFileSync(filename, 'utf8')}\nexport { ${expose} };`, loader: 'ts', resolveDir: path.dirname(filename) } }
    : { entryPoints: [filename] };
  const result = buildSync({
    ...input,
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    packages: 'external',
    // The compatibility feed checks this at module load; no real token or network is needed.
    define: { 'process.env.SHOPIFY_STOREFRONT_TOKEN': '"test-fixture"' },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports);
  return module.exports;
}

function loadStaticFeed() {
  const filename = path.join(root, 'scripts/generate-static-feed.cjs');
  const source = fs.readFileSync(filename, 'utf8');
  const mainCall = source.indexOf('main().catch');
  assert.ok(mainCall > 0, 'load the real generator without running build/network work');
  const module = { exports: {} };
  new Function('require', 'module', '__dirname', `${source.slice(0, mainCall).replace(/^#![^\n]*\n/, '')}\nmodule.exports = { forceJpeg, generateProductItemXml, ALL_PRODUCTS_QUERY };`)(
    createRequire(filename), module, path.dirname(filename),
  );
  return module.exports;
}

const gmc = loadTsModule('api/gmc-feed.ts');
const { normalizeShopifyMerchantImageUrl: normalize } = loadTsModule('src/lib/merchantImageUrl.ts');
const compatibilityFeed = loadTsModule('api/merchant-feed.ts', 'forceJpeg, PRODUCTS_QUERY');
const staticFeed = loadStaticFeed();

function assertLargeJpeg(rawUrl, filename, version) {
  const url = new URL(rawUrl);
  assert.equal(url.pathname, `/s/files/1/0746/4707/7035/files/${filename}`);
  assert.equal(url.searchParams.get('v'), version);
  assert.deepEqual(url.searchParams.getAll('width'), ['1500']);
  assert.deepEqual(url.searchParams.getAll('quality'), ['90']);
  assert.deepEqual(url.searchParams.getAll('format'), ['jpg']);
  for (const key of ['height', 'crop', 'maxWidth', 'maxHeight', 'scale', 'dpr', 'fit', 'pad']) {
    assert.equal(url.searchParams.has(key), false, `no residual ${key} cap`);
  }
  assert.equal(url.hash, '');
}

function fixtureProduct() {
  return {
    id: 'gid://shopify/Product/8801',
    handle: 'resolution-test-georgette-saree',
    title: 'Red Georgette Festive Saree',
    description: 'Red georgette saree with embroidered details.',
    vendor: 'LuxeMia',
    productType: 'Saree',
    availableForSale: true,
    tags: ['fabric:Georgette', 'color:Red'],
    priceRange: { minVariantPrice: { amount: '179.00', currencyCode: 'USD' } },
    options: [{ name: 'Size', values: ['Free Size'] }],
    images: {
      edges: Array.from({ length: 6 }, (_, i) => ({
        node: { url: `${CDN}/resolution-gallery-${i}_240x320_crop_center.jpg?width=240&height=320&crop=center&v=${i + 1}&quality=10` },
      })),
    },
    variants: {
      edges: [{
        node: {
          id: 'gid://shopify/ProductVariant/99001',
          title: 'Free Size',
          sku: 'LM-99001',
          availableForSale: true,
          price: { amount: '179.00', currencyCode: 'USD' },
          compareAtPrice: { amount: '199.00', currencyCode: 'USD' },
          image: { url: `${CDN}/resolution-variant_small.jpg?width=100&v=9&height=100&crop=top&format=webp` },
          selectedOptions: [{ name: 'Size', value: 'Free Size' }, { name: 'Color', value: 'Red' }],
        },
      }],
      pageInfo: { hasNextPage: false, endCursor: null },
    },
  };
}

test('GMC Storefront requests original gallery and variant url fields through pagination', async () => {
  const requests = [];
  const products = [fixtureProduct(), { ...fixtureProduct(), handle: 'resolution-test-second' }];
  const fetched = await gmc.fetchAllActiveShopifyProducts(async (_url, options) => {
    requests.push(JSON.parse(options.body));
    const index = requests.length - 1;
    return new Response(JSON.stringify({ data: { products: {
      pageInfo: { hasNextPage: index === 0, endCursor: index === 0 ? 'page-two' : null },
      edges: [{ node: products[index] }],
    } } }), { status: 200 });
  });

  assert.deepEqual(fetched, products);
  assert.equal(requests.length, 2);
  assert.deepEqual(requests.map(({ variables }) => variables), [
    { first: 100, after: null }, { first: 100, after: 'page-two' },
  ]);
  for (const { query } of requests) {
    assert.match(query, /images\(first:\s*5\)\s*\{\s*edges\s*\{\s*node\s*\{\s*url\s+altText/);
    assert.match(query, /image\s*\{\s*url\s+altText/);
    assert.doesNotMatch(query, /transformedSrc|url\s*\(|maxWidth|maxHeight|\btransform\s*:/);
  }
});

test('static, compatibility and product-detail queries also leave Image.url untransformed', () => {
  const productSource = fs.readFileSync(path.join(root, 'src/lib/shopify.ts'), 'utf8');
  const productQuery = productSource.match(/const PRODUCT_BY_HANDLE_QUERY = `([\s\S]*?)`;/)?.[1];
  assert.ok(productQuery);
  for (const query of [staticFeed.ALL_PRODUCTS_QUERY, compatibilityFeed.PRODUCTS_QUERY, productQuery]) {
    assert.match(query, /images\(first:/);
    assert.match(query, /image\s*\{\s*url/);
    assert.doesNotMatch(query, /transformedSrc|url\s*\(|maxWidth|maxHeight|\btransform\s*:/);
  }
});

test('transform-first URLs keep a real query string and the original Shopify version', () => {
  for (const query of [
    'width=240&v=123&height=320&crop=center',
    'height=320&width=240&v=123',
    'format=webp&quality=10&v=123&crop=top',
    'crop=center&v=123',
    'v=123&width=240',
  ]) {
    assertLargeJpeg(gmc.forceGmcSafeImageUrl(`${CDN}/resolution-original.jpg?${query}`), 'resolution-original.jpg', '123');
  }
});

test('duplicate, mixed-case and underscored thumbnail transforms cannot survive normalization', () => {
  const url = normalize(`${CDN}/resolution-original.png?width=80&width=160&HEIGHT=100&maxWidth=200&max_height=300&crop=center&scale=2&dpr=2&fit=cover&pad=20&quality=5&format=webp&v=42&cache=keep#preview`);
  assertLargeJpeg(url, 'resolution-original.png', '42');
  assert.deepEqual([...new URL(url).searchParams.keys()].sort(), ['cache', 'format', 'quality', 'v', 'width']);
  assert.equal(new URL(url).searchParams.get('cache'), 'keep');
  assert.equal(normalize(url), url, 'normalization is idempotent');
});

test('legacy Shopify named, dimension, crop and retina suffixes resolve to the original asset path', () => {
  for (const suffix of [
    '_pico', '_icon', '_thumb', '_small', '_compact', '_medium', '_large', '_grande', '_master',
    '_100x100', '_400x', '_x600', '_400x600_crop_center', '_300x300_crop_top@2x', '_600x@3x',
    '_400x400.progressive',
  ]) {
    assertLargeJpeg(normalize(`${CDN}/resolution-original${suffix}.jpg?v=1`), 'resolution-original.jpg', '1');
  }
  for (const name of ['dress_small_floral.jpg', 'dress_1200.jpg', 'dress_400x400_detail.png']) {
    assertLargeJpeg(normalize(`${CDN}/${name}?v=1`), name, '1');
  }
  const storeUrl = normalize('https://fixture.myshopify.com/cdn/shop/files/dress_200x.png?height=200&v=2');
  assert.equal(new URL(storeUrl).pathname, '/cdn/shop/files/dress.png');
  assert.equal(new URL(storeUrl).searchParams.get('width'), '1500');
  assert.equal(new URL(storeUrl).searchParams.has('height'), false);
});

test('only actual Shopify image hosts are resized; external and invalid inputs are preserved', () => {
  for (const url of [
    'https://example.com/dress_small.jpg?width=80&height=80',
    'https://cdn.shopify.com.example.com/dress_100x.jpg?width=100',
    'https://example.com/dress.jpg?source=cdn.shopify.com&width=80',
    'https://cdn.shopify.com@example.com/dress_small.jpg?width=80',
    'ftp://cdn.shopify.com/dress_small.jpg?width=80',
    '/images/gmc/reviewed.jpg',
    'not an image URL',
    '',
  ]) {
    assert.equal(normalize(url), url);
    assert.equal(gmc.forceGmcSafeImageUrl(url), url);
  }
  assert.equal(gmc.forceGmcSafeImageUrl(null), '');
  assert.equal(gmc.forceGmcSafeImageUrl(undefined), '');
});

test('WebP JPEG substitutions happen after removing legacy sizes and keep the safe version', () => {
  assert.equal(
    gmc.forceGmcSafeImageUrl(`${CDN}/17708061151830169163_100x100.webp?width=100&v=1770806115&height=100`),
    'https://luxemia.shop/images/gmc/17708061151830169163.jpg',
  );
  assert.equal(
    gmc.forceGmcSafeImageUrl(`${CDN}/resolution-original_small.webp?height=100&v=123&width=100&crop=center`),
    'https://luxemia.shop/gmc-images/resolution-original.jpg?v=123',
  );
  const { buildUpstreamShopifyJpegUrl } = loadTsModule('api/gmc-image.ts');
  const upstream = new URL(buildUpstreamShopifyJpegUrl('resolution-original', '123'));
  assert.equal(upstream.pathname, '/s/files/1/0746/4707/7035/files/resolution-original.webp');
  assert.equal(upstream.searchParams.get('width'), '1500');
  assert.equal(upstream.searchParams.get('format'), 'jpg');
  assert.equal(upstream.searchParams.has('height'), false);
  assert.equal(upstream.searchParams.has('crop'), false);
});

test('GMC keeps the variant primary, four additional images and all non-image row rules', () => {
  const product = fixtureProduct();
  const [row] = gmc.buildGmcFeedRows([product]);
  assertLargeJpeg(row.imageLink, 'resolution-variant.jpg', '9');
  assert.equal(row.additionalImageLinks.length, 4);
  row.additionalImageLinks.forEach((url, i) => assertLargeJpeg(url, `resolution-gallery-${i}.jpg`, String(i + 1)));

  const originals = structuredClone(product);
  originals.variants.edges[0].node.image.url = `${CDN}/resolution-variant.jpg?v=9`;
  originals.images.edges.forEach(({ node }, i) => { node.url = `${CDN}/resolution-gallery-${i}.jpg?v=${i + 1}`; });
  assert.deepEqual(gmc.buildGmcFeedRows([product]), gmc.buildGmcFeedRows([originals]));
  assert.deepEqual(gmc.buildGmcFeedRows([product], { idMode: 'merchant' }), gmc.buildGmcFeedRows([originals], { idMode: 'merchant' }));
  assert.equal(row.price, '199.00 USD');
  assert.equal(row.salePrice, '179.00 USD');
  assert.equal(row.checkoutLinkTemplate, 'https://luxemia.shop/cart/99001:1');

  product.variants.edges[0].node.image = null;
  assertLargeJpeg(gmc.buildGmcFeedRows([product])[0].imageLink, 'resolution-gallery-0.jpg', '1');
  assert.equal(gmc.buildGmcFeedRows([{ ...product, availableForSale: false }]).length, 0);
  assert.equal(gmc.buildGmcFeedRows([{ ...product, handle: 'luxemia-tailoring-saree-finishing-add-ons' }]).length, 0);
});

test('XML image_link/additional_image_link and CSV image_link serialize large JPEG URLs', () => {
  const rows = gmc.buildGmcFeedRows([fixtureProduct()]);
  const xml = gmc.serializeGmcXml(rows);
  const images = [...xml.matchAll(/<g:(?:image_link|additional_image_link)>([^<]+)<\/g:(?:image_link|additional_image_link)>/g)]
    .map((match) => match[1].replace(/&amp;/g, '&'));
  assert.deepEqual(images, [rows[0].imageLink, ...rows[0].additionalImageLinks]);
  assert.match(xml, /v=9&amp;width=1500&amp;quality=90&amp;format=jpg/);
  assert.doesNotMatch(xml, /[?&](?:amp;)?(?:height|crop)=|_small\.|_240x320/);
  const csv = gmc.serializeGmcCsv(rows);
  assert.equal(csv.split('\n')[0].split(',').length, 19, 'keep the existing CSV contract');
  assert.ok(csv.includes(rows[0].imageLink));
});

test('static and compatibility merchant feeds use the same uncropped 1500px JPEG normalization', () => {
  const input = `${CDN}/resolution-original_100x100_crop_bottom.jpg?height=100&crop=bottom&width=100&v=123&format=webp`;
  const expected = gmc.forceGmcSafeImageUrl(input);
  assert.equal(staticFeed.forceJpeg(input), expected);
  assert.equal(compatibilityFeed.forceJpeg(input), expected);
  for (const force of [staticFeed.forceJpeg, compatibilityFeed.forceJpeg]) {
    assert.equal(
      force(`${CDN}/resolution-original_100x.webp?height=100&v=123`),
      'https://luxemia.shop/gmc-images/resolution-original.jpg?v=123',
    );
  }

  const product = fixtureProduct();
  const xml = staticFeed.generateProductItemXml(product, product.variants.edges[0].node, new Map(), new Set());
  const images = [...xml.matchAll(/<g:(?:image_link|additional_image_link)>([^<]+)<\/g:(?:image_link|additional_image_link)>/g)]
    .map((match) => match[1].replace(/&amp;/g, '&'));
  assert.equal(images.length, 7);
  assertLargeJpeg(images[0], 'resolution-variant.jpg', '9');
  images.slice(1).forEach((url, i) => assertLargeJpeg(url, `resolution-gallery-${i}.jpg`, String(i + 1)));
});
