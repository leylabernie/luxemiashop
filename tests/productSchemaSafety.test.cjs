const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { build } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { HelmetProvider } = require('react-helmet-async');
const { MemoryRouter } = require('react-router-dom');
const { serializeJsonLd } = require('../src/lib/serializeJsonLd.cjs');
const root = path.resolve(__dirname, '..');

async function load(entry) {
  const { outputFiles } = await build({
    entryPoints: [path.join(root, entry)], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
    alias: { '@': path.join(root, 'src') },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports);
  return module.exports;
}

const poison = 'Quoted "value" \\ newline\n</ScRiPt><script data-schema-injection>alert(1)</script> < & \u2028\u2029';
const parseScripts = (html) => [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => JSON.parse(match[1]));

test('JSON-LD serialization round-trips text and cannot terminate its HTML script', () => {
  const input = { '@type': 'Product', name: poison, price: '0.00', available: false, optional: null };
  const serialized = serializeJsonLd(input);
  assert.deepEqual(JSON.parse(serialized), input);
  assert.doesNotMatch(serialized, /</);
  assert.throws(() => serializeJsonLd(undefined), /JSON-serializable/);
});

test('the existing React emitter outputs one Product, preserving API money, stock and image', async () => {
  const SEOHead = (await load('src/components/seo/SEOHead.tsx')).default;
  const helmet = {};
  renderToStaticMarkup(React.createElement(HelmetProvider, { context: helmet },
    React.createElement(SEOHead, {
      title: 'Fixture', canonical: 'https://luxemia.shop/product/fixture', type: 'product',
      product: { name: poison, description: poison, price: '1299.99', currency: 'EUR',
        image: 'https://cdn.shopify.com/variant.jpg', availability: 'OutOfStock', sku: 'fixture' },
    })));
  const scripts = helmet.helmet.script.toString();
  assert.doesNotMatch(scripts, /<script data-schema-injection>/);
  const products = parseScripts(scripts).filter(node => node['@type'] === 'Product');
  assert.equal(products.length, 1);
  assert.equal(products[0].name, poison);
  assert.equal(products[0].offers.price, '1299.99');
  assert.equal(products[0].offers.priceCurrency, 'EUR');
  assert.equal(products[0].offers.availability, 'https://schema.org/OutOfStock');
  assert.match(products[0].image[0], /cdn\.shopify\.com\/variant\.jpg/);
});

test('a ProductGroup replaces, rather than duplicates, the React Product node', async () => {
  const SEOHead = (await load('src/components/seo/SEOHead.tsx')).default;
  const helmet = {};
  const group = { '@context': 'https://schema.org', '@type': 'ProductGroup', name: poison,
    hasVariant: [{ '@type': 'Product', name: 'A', offers: { '@type': 'Offer', price: '12.34', priceCurrency: 'USD' } }] };
  renderToStaticMarkup(React.createElement(HelmetProvider, { context: helmet },
    React.createElement(SEOHead, { title: 'Fixture', canonical: 'https://luxemia.shop/product/fixture',
      structuredProduct: group, product: { name: 'Unused fallback', price: '99.00', currency: 'USD', image: '' } })));
  const nodes = parseScripts(helmet.helmet.script.toString());
  assert.equal(nodes.filter(node => node['@type'] === 'Product').length, 0);
  assert.deepEqual(nodes.find(node => node['@type'] === 'ProductGroup'), group);
});

test('ProductGroup automatically varies by size whenever size-bearing variants are supplied', async () => {
  const { generateProductGroupSchema } = await load('src/lib/schema.ts');
  const product = {
    name: 'Silk suit', description: 'Fixture', url: 'https://luxemia.shop/product/silk-suit',
    image: [], productGroupId: 'silk-suit', variesBy: [],
  };
  const group = generateProductGroupSchema({
    ...product,
    variants: ['S', 'M'].map((size, index) => ({
      id: String(index + 1), name: `Silk suit — ${size}`, description: 'Fixture',
      url: `${product.url}?variant=${index + 1}`, image: [], size,
      price: '99.00', currency: 'USD', availability: 'InStock',
    })),
  });
  assert.deepEqual(group.variesBy, ['https://schema.org/size']);
  assert.equal(group.hasVariant.length, 2);
  assert.deepEqual(group.hasVariant.map(variant => variant.size), ['S', 'M']);
});

test('existing footer retains privacy and policy destinations without unverified identity claims', async () => {
  const Footer = (await load('src/components/layout/Footer.tsx')).default;
  const html = renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Footer)));
  assert.doesNotMatch(html, /Glamour Indian Wear|owned and operated by|<address/);
  for (const route of ['/privacy', '/terms', '/shipping', '/returns']) assert(html.includes(`href="${route}"`));
  assert.match(html, /Philadelphia, PA/);
});

test('build policy rewriters use the safe serializer and keep legal/return guards', () => {
  for (const file of ['scripts/apply-trust-source-of-truth.cjs', 'scripts/postprocess-built-trust.cjs']) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(source, /serializeJsonLd\(cleaned, 2\)/);
    assert.doesNotMatch(source, /JSON\.stringify\(cleaned/);
    assert.match(source, /Glamour Indian Wear/);
    assert.doesNotMatch(source, /delete[^\n]*hasMerchantReturnPolicy/);
  }
});

test('incomplete optional product shipping and global return overrides remain absent', async () => {
  const { generateProductSchema, generateReturnPolicySchema } = await load('src/lib/schema.ts');
  const product = generateProductSchema({ name: 'Fixture', description: 'Fixture', url: 'https://luxemia.shop/product/fixture', image: [], sku: 'fixture', price: '100.00', currency: 'USD', availability: 'InStock' });
  assert.equal(product.offers.shippingDetails.length, 5);
  for (const reference of product.offers.shippingDetails) {
    assert.deepEqual(Object.keys(reference).sort(), ['@type', 'hasShippingService']);
    assert.deepEqual(Object.keys(reference.hasShippingService), ['@id']);
  }
  assert.equal('merchantReturnLink' in product.offers, false);
  assert.equal(generateReturnPolicySchema()['@type'], 'MerchantReturnPolicy');
});


test('blog citations use typed publishers in client and prerender markup', () => {
  const fixture = { title: 'Source title', url: 'https://example.com/source', publisher: 'House of Manish Malhotra' };
  for (const file of ['src/pages/BlogPost.tsx', 'scripts/prerender.js']) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const mapping = source.match(/isBasedOn["']?: (?:(?:post|route)\.)?sources\.map\(source => \(\{([\s\S]*?)\}\)\)/);
    assert(mapping, `${file} citation mapping present`);
    const citation = new Function('source', `return ({${mapping[1]}});`)(fixture);
    assert.deepEqual(citation.publisher, { '@type': 'Organization', name: fixture.publisher });
    assert.equal(citation.url, fixture.url);
    assert.equal(citation.name, fixture.title);
  }
});

test('current parity fixtures emit all source variants and factual size/color dimensions', async () => {
  const file = path.join(root, 'scripts', `.variant-parity-test-${process.pid}.mjs`);
  const original = fs.readFileSync(path.join(root, 'scripts/prerender.js'), 'utf8');
  fs.writeFileSync(file, original.replace(/main\(\)\.catch\(err => \{[\s\S]*$/, 'export { generateHtml };'));
  try {
    const { generateHtml } = await import(require('node:url').pathToFileURL(file).href);
    for (const product of require('./fixtures/variant-parity-20261109.json')) {
      const route = { path: `/product/${product.handle}`, productHandle: product.handle, h1: product.title, title: product.title, description: product.description, product };
      const html = generateHtml('<html><head><title>Fixture</title></head><body><div id="root"></div></body></html>', route, new Map([[product.handle, product]]));
      const group = parseScripts(html).find(schema => schema['@type'] === 'ProductGroup');
      assert.ok(group, product.handle);
      assert.deepEqual(group.hasVariant.map(v => new URL(v.url).searchParams.get('variant')).sort(), product.variants.edges.map(v => v.node.id.split('/').pop()).sort());
      const dimensions = product.handle.startsWith('kids-') ? ['https://schema.org/size'] : ['https://schema.org/color', 'https://schema.org/size'];
      assert.deepEqual(group.variesBy, dimensions);
      for (let i = 0; i < group.hasVariant.length; i++) {
        const option = product.variants.edges[i].node.selectedOptions.find(o => ['Size', 'Age'].includes(o.name));
        assert.equal(group.hasVariant[i].size, option.value);
      }
    }
  } finally { fs.unlinkSync(file); }
});

test('ProductGroup omits variants that lack a size the group varies by (Custom Fit)', async () => {
  const { generateProductGroupSchema } = await load('src/lib/schema.ts');
  const variant = (id, size) => ({
    id, name: `Lehenga — ${size || 'Custom Fit'}`, description: 'd',
    url: `https://luxemia.shop/product/x?variant=${id}`, image: ['/a.webp'],
    sku: id, size, price: '415.44', currency: 'USD', availability: 'InStock',
  });
  const group = generateProductGroupSchema({
    name: 'Lehenga', description: 'd', url: 'https://luxemia.shop/product/x', image: ['/a.webp'],
    productGroupId: 'px', variesBy: ['https://schema.org/size'],
    variants: [variant('A-32', '32'), variant('A-34', '34'), variant('A-CUSTOM', undefined)],
  });
  assert.deepEqual(group.hasVariant.map((item) => item.sku), ['A-32', 'A-34']);
  assert.ok(group.hasVariant.every((item) => item.size));
});

test('ProductGroup structured data uses absolute image URLs', async () => {
  const { generateProductGroupSchema } = await load('src/lib/schema.ts');
  const group = generateProductGroupSchema({
    name: 'Lehenga', description: 'd', url: 'https://luxemia.shop/product/x', image: ['/images/a.webp', 'https://cdn.example/b.jpg'],
    productGroupId: 'px', variesBy: ['https://schema.org/size'],
    variants: [{ id: 'A-32', name: 'Lehenga — 32', description: 'd', url: 'https://luxemia.shop/product/x?variant=A-32',
      image: ['/images/a.webp'], sku: 'A-32', size: '32', price: '1.00', currency: 'USD', availability: 'InStock' }],
  });
  assert.deepEqual(group.image, ['https://luxemia.shop/images/a.webp', 'https://cdn.example/b.jpg']);
  assert.deepEqual(group.hasVariant[0].image, ['https://luxemia.shop/images/a.webp']);
});


test('LM-BV3-173 fallback excludes Custom Fit with a following color from ProductGroup without changing the visible options', async () => {
  const { getBridalVol3ProductByHandle } = await load('src/middleware/bridalVol3Fallback.ts');
  const { generateProductHtml } = await load('src/middleware/htmlGenerator.ts');
  const handle = 'crimson-red-silk-rajputana-palace-bridal-lehenga-double-dupatta';
  const product = getBridalVol3ProductByHandle(handle);
  assert.ok(product);
  const options = product.variants.edges.map(({ node }) => node.selectedOptions.find(option => option.name === 'Size')?.value);
  assert.deepEqual(options, ['32', '34', '36', '38', '40', '42', '44', '46', 'Custom Fit']);
  const html = generateProductHtml(product, `https://luxemia.shop/product/${handle}`);
  assert.match(html, /Custom Fit/);
  const group = parseScripts(html).find(node => node['@type'] === 'ProductGroup');
  assert.equal(group.productGroupID, 'pLM-BV3-173');
  assert.deepEqual(group.hasVariant.map(variant => variant.size), ['32', '34', '36', '38', '40', '42', '44', '46']);
  assert.equal(group.hasVariant.some(variant => /Custom Fit/i.test(variant.name)), false);
});

test('tailoring request matching is segment-aware and retains genuine sizes and other variants', async () => {
  const { generateProductGroupSchema } = await load('src/lib/schema.ts');
  const make = (sku, name, size) => ({ sku, name, size, description: 'd', url: `https://luxemia.shop/product/x?variant=${sku}`, image: [], price: '1', currency: 'USD', availability: 'InStock' });
  const group = generateProductGroupSchema({
    name: 'Lehenga', description: 'd', url: 'https://luxemia.shop/product/x', image: [], productGroupId: 'x',
    variesBy: ['https://schema.org/size'], variants: [
      make('32', 'Lehenga — 32 / Red', '32'),
      make('request', 'Lehenga — Custom Fit / Crimson Red'),
      make('reverse', 'Lehenga — Red / Custom Fit'),
      make('real', 'Lehenga — Custom Fit / Red', '38'),
      make('other', 'Lehenga — Ready to Wear / Red'),
    ],
  });
  assert.deepEqual(group.hasVariant.map(variant => variant.sku), ['32', 'real', 'other']);
});
