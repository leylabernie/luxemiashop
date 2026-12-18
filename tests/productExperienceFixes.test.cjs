const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

test('product sizing tab includes a compact inch reference table before its sizing-guide link', () => {
  const source = read('src/components/product/ProductTabs.tsx');
  const table = source.indexOf('<table className="w-full min-w-[34rem] text-left text-xs"');
  const guideLink = source.indexOf('href="/size-guide"', table);
  assert.ok(table >= 0 && guideLink > table);
  for (const label of ['Bust (in)', 'Waist (in)', 'Hip (in)', 'Length (in)']) assert.ok(source.includes(label), label);
  for (const [usSize, alpha] of [[34, 'XS'], [36, 'S'], [38, 'M'], [40, 'L'], [42, 'XL'], [44, 'XXL']]) {
    assert.match(source, new RegExp(`${usSize}: '${alpha}'`));
  }
  assert.match(source, /Garment length is product-specific/);
});

test('shipping tab copy is capitalized and each tracking/destination sentence is punctuated', () => {
  const source = read('src/components/product/ProductTabs.tsx');
  assert.match(source, /Tracking is sent after dispatch; carrier transit starts at dispatch\.<\/span>/);
  assert.match(source, /Tracked shipping is available to addresses in seven countries\.<\/span>/);
  assert.doesNotMatch(source, /<span>shipping addresses in seven countries only<\/span>/);
});

test('homepage privacy panel moves away from the trust ribbon on desktop', () => {
  const consent = read('src/components/MarketingConsent.tsx');
  const homepage = read('src/lib/homepageValueProposition.ts');
  assert.match(homepage, /Custom-Stitched to Your Fit/);
  assert.ok(consent.includes("isHomepageRoute ? 'lg:bottom-auto lg:top-[9.5rem] lg:left-auto lg:right-3' : 'lg:bottom-2 lg:left-2'"));
  assert.match(consent, /id="marketing-privacy-choices"/);
});

test('product-page WhatsApp button uses the left gutter, clear of right-side purchase controls', () => {
  const source = read('src/components/WhatsAppButton.tsx');
  assert.match(source, /isProductRoute \? 'bottom-36 md:bottom-24 left-4 right-auto'/);
  const productInfo = read('src/components/product/ProductInfo.tsx');
  assert.match(productInfo, /aria-label=\{isWishlisted \? 'Remove product from wishlist' : 'Save product to wishlist'\}/);
});

test('all ProductGroup emitters resolve actual size options before building variesBy', () => {
  const productDetail = read('src/pages/ProductDetail.tsx');
  const prerender = read('scripts/prerender.js');
  const middleware = read('src/middleware/htmlGenerator.ts');
  for (const source of [productDetail, prerender, middleware]) {
    assert.match(source, /getActualProductSizeValues\(\[\{ name: option\.name, values: \[option\.value\] \}\]\)/);
  }
  assert.match(prerender, /emittedSchemaVariants\.some\(\(variant\) => Boolean\(variant\.size\)\)/);
  assert.match(productDetail, /variants\.some\(\(variant\) => variant\.size\)/);
  assert.match(middleware, /schemaVariants\.some\(\(variant\) => variant\.size\)/);
});
