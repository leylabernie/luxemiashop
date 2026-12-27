const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const { build } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { HelmetProvider } = require('react-helmet-async');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const architecture = JSON.parse(read('src/config/seoArchitecture.json'));
const intros = JSON.parse(read('src/config/commercialCollectionIntros.json'));
const emptyCatalogRoutes = JSON.parse(read('src/config/emptyCatalogRoutes.json'));
const pageLocations = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);

async function load(entry, plugins = [], extra = {}) {
  const { outputFiles } = await build({
    entryPoints: [path.join(root, entry)], bundle: true, write: false, platform: 'node', format: 'cjs',
    packages: 'external', jsx: 'automatic', alias: { '@': path.join(root, 'src') }, plugins,
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', ...Object.keys(extra), outputFiles[0].text)(require, module, module.exports, ...Object.values(extra));
  return module.exports;
}

let rendererPromise;
function renderer() {
  return rendererPromise ||= (async () => {
    const original = read('scripts/prerender.js');
    const source = original.replace(/main\(\)\.catch\(err => \{[\s\S]*$/, 'export { generateHtml, routes };');
    assert.notEqual(source, original);
    const file = path.join(root, 'scripts', `.search-conversion-test-${process.pid}.mjs`);
    fs.writeFileSync(file, source);
    try { return await import(pathToFileURL(file).href); }
    finally { fs.unlinkSync(file); }
  })();
}

const template = '<html><head><title>Fixture</title><meta name="description" content="fixture" /><link rel="canonical" href="https://luxemia.shop/" /></head><body><div id="root"></div></body></html>';
const expectedMetadata = {
  '/sarees': ['Indian Sarees Online USA | Party & Wedding Sarees | LuxeMia', 'Shop embroidered & silk-blend Indian wedding sarees with contrast blouses in XS–XXL or Custom Fit. Fast 5–7 business day shipping to US/UK/CA.'],
  '/lehengas': ['Indian Lehenga Choli Online USA | Ready-to-Ship | LuxeMia', 'Fully stitched bridal, sangeet, haldi & mehendi lehengas shipped in 5–7 business days to US/UK/CA. Standard sizes XS–XXL plus Custom Fit tailoring.'],
  '/collections/sharara-suits': ['Sharara Suits & Festive Sets Online USA | LuxeMia', 'Shop wedding-ready sharara suits and palazzo sets in the USA. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.'],
  '/collections/wedding-guest-outfits': ['Indian Wedding Guest Outfits Online USA | LuxeMia', 'Shop ready-to-ship Indian wedding guest outfits, lehengas, sarees, and palazzo suits in the USA. Fast 5–7 business day delivery, sizes XS–XXL & Custom Fit.'],
};

test('commercial collection metadata matches the brief, including a fifth distinct designer-saree target', async () => {
  const { clampTitle, clampDescription } = await load('src/lib/meta/clamp.ts');
  for (const [route, [title, description]] of Object.entries(expectedMetadata)) {
    assert.equal(architecture.routes[route].title, title);
    assert.equal(architecture.routes[route].description, description);
  }
  for (const route of Object.keys(intros)) {
    const { title, description } = architecture.routes[route];
    assert.ok(title.length <= 60, route);
    assert.ok(description.length <= 155, route);
    assert.equal(clampTitle(title), title, `${route}: no truncation or duplicate brand`);
    // The wedding-guest snippet is 155 chars and is exempted from the default 154 clamp by a
    // per-route override in scripts/prerender.js (descriptionMaxLength); otherwise bots get a truncated sentence.
    const clampMax = route === '/collections/wedding-guest-outfits' ? 160 : undefined;
    assert.equal(clampDescription(description, clampMax), description, `${route}: preserve the complete snippet`);
  }
  assert.match(architecture.routes['/collections/designer-sarees'].title, /^Designer Wedding & Party Sarees/);
});

test('actual build copy remediations preserve all five approved collection titles and snippets', () => {
  const writes = new Map();
  const fixtureFs = {
    readFileSync(file, encoding) { return writes.has(file) ? writes.get(file) : fs.readFileSync(file, encoding); },
    writeFileSync(file, content) { writes.set(file, content); },
    existsSync: fs.existsSync,
  };
  for (const file of ['scripts/apply-trust-source-of-truth.cjs', 'scripts/finalize-approved-seo.cjs']) {
    const requireFromScript = createRequire(path.join(root, file));
    vm.runInNewContext(read(file), {
      __dirname: path.join(root, 'scripts'),
      require(name) { return name === 'fs' ? fixtureFs : requireFromScript(name); },
      console: { log() {} },
    }, { filename: file, timeout: 5000 });
  }
  const result = JSON.parse(writes.get(path.join(root, 'src/config/seoArchitecture.json')));
  for (const route of Object.keys(intros)) assert.deepEqual(result.routes[route], architecture.routes[route], route);
  const ts = writes.get(path.join(root, 'src/config/seoArchitecture.ts'));
  const match = ts.match(/\/\* seo-architecture-json:start \*\/\s*([\s\S]*?)\s*\/\* seo-architecture-json:end \*\//);
  assert.deepEqual(JSON.parse(match[1]), result);
});

test('all five collection intros and shopping links render identically in React and initial HTML before products', async () => {
  const Intro = (await load('src/components/collections/CommercialCollectionIntro.tsx')).default;
  const { getCommercialLandingConfig } = await load('src/config/commercialLandingPages.tsx');
  const { generateHtml, routes } = await renderer();
  const unrelatedProduct = { handle: 'intro-fixture', title: 'Fixture', productType: 'Fixture', tags: [], images: { edges: [] }, variants: { edges: [] } };
  const catalog = new Map([[unrelatedProduct.handle, unrelatedProduct]]);
  for (const [pathname, copy] of Object.entries(intros)) {
    const client = renderToStaticMarkup(React.createElement(Intro, { pathname }));
    const route = routes.find(item => item.path === pathname);
    assert.ok(route, pathname);
    const resolved = { ...route, category: route.category || getCommercialLandingConfig(route.commercialLanding).slug };
    const server = generateHtml(template, resolved, catalog);
    assert.ok(server.includes(client), `${pathname}: initial HTML must use the exact shared component`);
    assert.ok(server.indexOf(client) < server.indexOf('<h2>Products in this Collection</h2>'), pathname);
    assert.match(client, /orders at \$150\+ after discounts may qualify for free standard shipping/);
    assert.match(client, /Custom stitching delivery: 15–18 business days total/);
    assert.match(client, /15–18 business days total/);
    assert.match(client, /tel:\+12153419990/);
    assert.match(client, /mailto:hello@luxemia\.shop/);
    assert.ok(copy.intro.length > 70 && copy.intro.length < 260);
    for (const link of copy.links) {
      assert.match(link.href, /^\/(?!\/)[^?#]+$/);
      assert.notEqual(link.href, pathname);
      if (emptyCatalogRoutes.includes(link.href)) {
        assert.ok(!client.includes(`href="${link.href}"`), `${pathname}: empty destination must not be promoted`);
      } else {
        assert.ok(client.includes(`href="${link.href}"`));
      }
    }
  }
  assert.match(read('src/components/collections/CategoryListing.tsx'), /<CommercialCollectionIntro/);
  const wedding = read('src/pages/WeddingGuestOutfits.tsx');
  assert.match(wedding, /getIndexableRouteSeo\('\/collections\/wedding-guest-outfits'\)/);
  assert.match(wedding, /title=\{weddingGuestSeo\.title\}/);
  assert.match(wedding, /<CommercialCollectionIntro pathname="\/collections\/wedding-guest-outfits"/);
});

test('size-conversion article has exact metadata, illustrative U.S. references, caveats and a prominent shopping funnel', async () => {
  const { blogPosts } = await load('src/data/blogPosts.ts');
  const post = blogPosts.find(post => post.id === '67');
  assert.equal(post.seoTitle, 'Indian to US Clothing Size Chart (Women & Men) | LuxeMia');
  assert.equal(post.seoDescription, "Compare Indian and US clothing sizes using example women’s and men’s measurements. Check the garment’s size chart before choosing your fit.");
  assert.match(post.content, /Indian-to-US Size Reference Table/);
  assert.match(post.content, /Approx\. U\.S\. dress sizes to compare/);
  assert.match(post.content, /Bust \(in\).*Waist \(in\).*Hip \(in\)/);
  for (const size of ['S', 'M', 'L', 'XL']) assert.ok(post.content.includes(`<tr><td>${size}</td>`));
  for (const chest of [36, 38, 40, 42, 44]) {
    assert.ok(post.content.includes(`<tr><td>${chest}</td><td>${chest}</td><td>${(chest * 2.54).toFixed(1)}</td>`));
  }
  assert.match(post.content, /India XL size in US sizing/);
  assert.match(post.content, /Indian shirt size 42 in US sizing/);
  assert.match(post.content, /not (?:as )?a universal conversion/);
  assert.match(post.content, /exact product chart takes priority/);
  assert.match(post.content, /Body measurement versus garment measurement/);
  const cta = post.content.match(/<aside\b[^>]*aria-label="Shop by your measurements"[^>]*>([\s\S]*?)<\/aside>/)?.[1];
  assert.ok(cta, 'CTA must be a highlighted, in-article shopping block');
  assert.match(cta, /Shop Ready-to-Wear &amp; Custom-Stitched Outfits/);
  for (const href of ['/sarees', '/lehengas', '/collections/sharara-suits', '/collections/wedding-guest-outfits', '/sizing-measurements-guide']) {
    assert.ok(cta.includes(`href="${href}"`), href);
  }
  assert.match(cta, /bg-primary/);
  assert.match(cta, /orders at \$150\+ after discounts may qualify for free standard shipping/);
  assert.match(cta, /Custom stitching delivery: 15–18 business days total/);
  assert.match(cta, /15–18 business days total/);
  assert.match(cta, /Estimates are not guarantees/);
  const { generateHtml } = await renderer();
  const initial = generateHtml(template, { path: `/blog/${post.slug}`, title: post.seoTitle, description: post.seoDescription, h1: post.title, content: post.content }, new Map());
  const SEOHead = (await load('src/components/seo/SEOHead.tsx')).default;
  const context = {};
  renderToStaticMarkup(React.createElement(HelmetProvider, { context }, React.createElement(SEOHead, { title: post.seoTitle, description: post.seoDescription })));
  const escapedSeoTitle = post.seoTitle.replaceAll('&', '&amp;');
  assert.ok(initial.includes(`<title>${escapedSeoTitle}</title>`));
  assert.ok(context.helmet.title.toString().includes(escapedSeoTitle));
});

test('targeted titles, snippets, headings and new shopping copy obey the brand exclusions', async () => {
  const { blogPosts } = await load('src/data/blogPosts.ts');
  const post = blogPosts.find(post => post.id === '67');
  const blocked = /\b(?:bespoke|handwork|pure\s+silk|keshav|wholesalesalwar|out\s+luk\s+vol)\b/i;
  for (const pathname of Object.keys(intros)) {
    assert.doesNotMatch(JSON.stringify({ seo: architecture.routes[pathname], copy: intros[pathname] }), blocked, pathname);
  }
  assert.doesNotMatch([post.title, post.seoTitle, post.seoDescription, post.content].join('\n'), blocked);
});

test('dynamic sitemap drops variant, fragment and trailing-slash product handles', async () => {
  const handles = ['sitemap-fixture', 'sitemap-fixture?variant=100', 'sitemap-fixture#size', 'sitemap-fixture/', 'sitemap-fixture-'];
  const products = handles.map(handle => ({ node: { handle, title: handle, productType: 'Sarees', images: { edges: [] } } }));
  const plugins = [{ name: 'fixture-catalog', setup(build) {
    build.onLoad({ filter: /\/src\/lib\/shopify\.ts$/ }, () => ({ contents: 'export const fetchAllProducts = async () => __sitemapProducts;', loader: 'js' }));
  } }];
  const { generateXmlSitemap, fetchAllSitemapProducts } = await load('src/lib/dynamicSitemap.ts', plugins, { __sitemapProducts: products });
  assert.deepEqual((await fetchAllSitemapProducts()).map(product => product.handle), ['sitemap-fixture']);
  const locations = pageLocations(await generateXmlSitemap());
  assert.ok(locations.includes('https://luxemia.shop/product/sitemap-fixture'));
  assert.ok(locations.includes('https://luxemia.shop/size-guide'));
  assert.ok(locations.includes('https://luxemia.shop/sizing-measurements-guide'));
  for (const loc of locations) {
    assert.doesNotMatch(loc, /[?#]/);
    assert.ok(new URL(loc).pathname === '/' || !loc.endsWith('/'));
  }
});

test('edge sitemap refuses polluted database source IDs instead of publishing variant page URLs', async () => {
  let handler;
  const products = ['edge-sitemap-fixture', 'edge-sitemap-fixture?variant=100', 'edge-sitemap-fixture/'].map(source_id => ({
    source_id, title: 'Fixture', category: 'Sarees', image_url: 'https://example.test/image.jpg', image_urls: null, updated_at: '2026-12-01',
  }));
  const plugins = [{ name: 'fixture-database', setup(build) {
    build.onResolve({ filter: /^npm:@supabase\/supabase-js/ }, args => ({ path: args.path, namespace: 'database' }));
    build.onLoad({ filter: /.*/, namespace: 'database' }, () => ({ contents: 'export const createClient = () => ({ from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: __scraped, error: null }) }) }) }) });', loader: 'js' }));
  } }];
  await load('supabase/functions/generate-sitemap/index.ts', plugins, {
    Deno: { env: { get: () => 'fixture-only' }, serve(callback) { handler = callback; } }, __scraped: products,
  });
  const response = await handler(new Request('https://example.test/sitemap'));
  assert.equal(response.status, 200);
  const locations = pageLocations(await response.text());
  assert.ok(locations.includes('https://luxemia.shop/product/edge-sitemap-fixture'));
  assert.equal(locations.filter(loc => loc.startsWith('https://luxemia.shop/product/edge-sitemap-fixture')).length, 1);
  for (const loc of locations) {
    assert.doesNotMatch(loc, /[?#]/);
    assert.ok(new URL(loc).pathname === '/' || !loc.endsWith('/'));
  }
});

test('checked-in sitemap index and approved inventory contain only clean page URLs', () => {
  const locations = pageLocations(read('public/sitemap.xml'));
  assert.ok(locations.length > 0);
  for (const loc of locations) {
    assert.match(loc, /^https:\/\/luxemia\.shop\//);
    assert.doesNotMatch(loc, /[?#]/);
  }
  const { paths } = JSON.parse(read('scripts/approved-sitemap-inventory.json'));
  for (const route of paths) assert.doesNotMatch(route, /[?#]|[^:]\/$/);
});
