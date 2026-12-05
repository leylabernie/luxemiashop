const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');
const { execFile } = require('node:child_process');
const { buildSync } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { HelmetProvider } = require('react-helmet-async');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const run = promisify(execFile);
const handle = 'seo-canonical-fixture';
const canonical = `https://luxemia.shop/product/${handle}`;
const template = '<html><head><title>Fixture</title><meta name="description" content="fixture" /><meta name="robots" content="index, follow" /><link rel="canonical" href="https://luxemia.shop/" /></head><body><div id="root"></div></body></html>';
const product = {
  id: 'gid://shopify/Product/1', handle, title: 'Cotton Lehenga Choli', productType: 'Lehenga Choli', vendor: 'LuxeMia',
  description: 'Cotton lehenga, choli and dupatta.', descriptionHtml: '<p>Cotton lehenga, choli and dupatta.</p>',
  tags: [], availableForSale: true, images: { edges: [] },
  priceRange: { minVariantPrice: { amount: '59.99', currencyCode: 'USD' } },
  options: [{ name: 'Size', values: ['S', 'M'] }],
  variants: { edges: ['100', '200'].map((id, index) => ({ node: {
    id: `gid://shopify/ProductVariant/${id}`, title: index ? 'M' : 'S', availableForSale: true,
    price: { amount: '59.99', currencyCode: 'USD' }, selectedOptions: [{ name: 'Size', value: index ? 'M' : 'S' }],
  } })) },
};

function load(entry) {
  const { outputFiles } = buildSync({
    entryPoints: [path.join(root, entry)], bundle: true, write: false, platform: 'node',
    format: 'cjs', packages: 'external', jsx: 'automatic', alias: { '@': path.join(root, 'src') },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports);
  return module.exports;
}

let rendererPromise;
function renderer() {
  return rendererPromise ||= (async () => {
    const original = read('scripts/prerender.js');
    const source = original.replace(/main\(\)\.catch\(err => \{[\s\S]*$/, 'export { generateHtml, routes };');
    assert.notEqual(source, original, 'Exercise the real renderer without running live catalog fetches');
    const file = path.join(root, 'scripts', `.canonical-parity-test-${process.pid}.mjs`);
    fs.writeFileSync(file, source);
    try { return await import(pathToFileURL(file).href); }
    finally { fs.unlinkSync(file); }
  })();
}

function canonicalLinks(html) {
  return [...html.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/gi)]
    .map(([tag]) => tag.match(/\bhref="([^"]+)"/)[1]);
}

function renderHead(props) {
  const SEOHead = load('src/components/seo/SEOHead.tsx').default;
  const context = {};
  renderToStaticMarkup(React.createElement(HelmetProvider, { context }, React.createElement(SEOHead, props)));
  return context.helmet.link.toString() + context.helmet.meta.toString();
}

async function initialHtml(suffix = '') {
  const { generateHtml } = await renderer();
  return generateHtml(template, {
    path: `/product/${handle}${suffix}`, title: product.title, h1: product.title,
    description: product.description, content: '', product,
  }, new Map([[handle, product]]));
}

test('canonical normalizer drops hosts, variants, attribution, fragments and trailing slashes', () => {
  const { getCanonicalUrl } = load('src/lib/canonicalUrl.ts');
  for (const input of [
    `/product/${handle}`, `/product/${handle}/?variant=100&utm_source=pinterest#size`,
    `https://fixture-preview.vercel.app/product/${handle}?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F100`,
    `https://www.luxemia.shop/product/${handle}///?variant=200`,
  ]) assert.equal(getCanonicalUrl(input), canonical);
  assert.equal(getCanonicalUrl('/?utm_source=test'), 'https://luxemia.shop/');
});

test('actual prerender and Helmet emit one identical product canonical for all variant URL forms', async () => {
  assert.match(read('src/pages/ProductDetail.tsx'), /canonical=\{`https:\/\/luxemia\.shop\/product\/\$\{product\.handle\}`\}/,
    'ProductDetail must pass its resolved handle, not location.href or a selected variant URL');
  for (const suffix of ['', '?variant=100', '?variant=gid%3A%2F%2Fshopify%2FProductVariant%2F200&utm_source=test', '/?variant=200#size']) {
    const html = await initialHtml(suffix);
    const head = renderHead({ title: product.title, canonical: `https://fixture-preview.vercel.app/product/${handle}${suffix}`, type: 'product' });
    assert.deepEqual(canonicalLinks(html), [canonical], suffix);
    assert.deepEqual(canonicalLinks(head), [canonical], suffix);
    assert.ok(head.includes(`property="og:url" content="${canonical}"`));
  }
});

test('size selection and measurement worksheet retain distinct metadata and reciprocal clean links', async () => {
  const { generateHtml, routes } = await renderer();
  const { STATIC_PAGE_METADATA } = load('src/lib/seoMetadata.ts');
  const sizeRoute = routes.find(route => route.path === '/size-guide');
  const measurementRoute = routes.find(route => route.path === '/sizing-measurements-guide');
  assert.notEqual(sizeRoute.title, measurementRoute.title);
  assert.match(sizeRoute.title, /Size Guide for US Sizes/);
  assert.match(measurementRoute.title, /Measurements.*Printable Worksheet/);
  assert.doesNotMatch(sizeRoute.description, /printable/i);
  assert.match(measurementRoute.description, /how to measure.*printable measurement worksheet/i);
  for (const [route, destination] of [[sizeRoute, '/sizing-measurements-guide'], [measurementRoute, '/size-guide']]) {
    const html = generateHtml(template, route, new Map());
    assert.ok(html.includes(`href="${destination}"`));
    assert.deepEqual(canonicalLinks(html), [`https://luxemia.shop${route.path}`]);
    assert.equal(STATIC_PAGE_METADATA[route.path].title, route.title);
    assert.equal(STATIC_PAGE_METADATA[route.path].description, route.description);
    assert.ok(route.description.length <= 155);
  }
  assert.match(read('src/pages/SizeGuide.tsx'), /to="\/sizing-measurements-guide"/);
  assert.match(read('src/components/SizingMeasurementsContent.tsx'), /to="\/size-guide"/);
});

test('HTTP audit accepts clean variant canonicals and fails mismatched, duplicate or missing tags and HTTP errors', async t => {
  const html = await initialHtml();
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://fixture');
    const mode = url.searchParams.get('audit');
    response.setHeader('Content-Type', 'text/html');
    if (mode === 'status') response.statusCode = 404;
    let body = html;
    if (mode === 'wrong') body = body.replace(`<link rel="canonical" href="${canonical}" />`, `<link rel="canonical" href="${canonical}?variant=100" />`);
    if (mode === 'multiple') body = body.replace('</head>', `<link href="${canonical}" rel="canonical"></head>`);
    if (mode === 'missing') body = body.replace(`<link rel="canonical" href="${canonical}" />`, '');
    response.end(body);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/product/${handle}`;
  const { stdout } = await run('bash', ['scripts/seo-audit/audit-canonicals.sh', base, `${base}?variant=100`], { cwd: root });
  assert.match(stdout, /Canonical audit complete: 0 failure\(s\)/);
  assert.equal((stdout.match(/PASS:/g) || []).length, 2);
  for (const mode of ['wrong', 'multiple', 'missing', 'status']) {
    await assert.rejects(run('bash', ['scripts/seo-audit/audit-canonicals.sh', `${base}?variant=100&audit=${mode}`], { cwd: root }),
      error => error.code === 1 && /FAIL:/.test(error.stderr), mode);
  }
});
