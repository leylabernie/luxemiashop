const test = require('node:test');
const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const path = require('node:path');
const bundle = esbuild.buildSync({ entryPoints: [path.join(__dirname, '../src/lib/catalogMaterial.ts')], bundle: true, platform: 'node', format: 'cjs', write: false });
const loaded = { exports: {} };
new Function('module', 'exports', bundle.outputFiles[0].text)(loaded, loaded.exports);
const { getCatalogMaterial } = loaded.exports;

test('a fabric-only metafield reaches merchant and storefront specifications', () => {
  assert.equal(getCatalogMaterial({ fabricMetafield: { value: 'Chinon' } }), 'Chinon');
  assert.equal(getCatalogMaterial({ metadata: { fabric: 'Pure Crepe' } }), 'Pure Crepe');
});

test('a variant material overrides a product-level value without choosing another variant', () => {
  const product = { fabricMetafield: { value: 'Cotton' }, options: [{ name: 'Fabric', values: ['Cotton', 'Silk'] }] };
  assert.equal(getCatalogMaterial(product, [{ name: 'Fabric', value: 'Silk' }]), 'Silk');
  assert.equal(getCatalogMaterial({ options: product.options }), '');
});

test('missing data stays missing and exact legacy fabric tags remain supported', () => {
  assert.equal(getCatalogMaterial({ tags: ['wedding', 'silk-inspired'] }), '');
  assert.equal(getCatalogMaterial({ tags: ['Fabric: Art Silk'] }), 'Art Silk');
  assert.equal(getCatalogMaterial({ materialMetafield: { value: '  ' }, tags: ['material:Viscose'] }), 'Viscose');
});


test('explicit title fabrics preserve compounds and omit style or supplementary fabrics', () => {
  assert.equal(getCatalogMaterial({ title: 'Dusty Pink Anarkali Suit, Chinon, Green Dupatta' }), 'Chinon');
  assert.equal(getCatalogMaterial({ title: 'Art Silk Saree with Cotton Blouse' }), 'Art Silk');
  assert.equal(getCatalogMaterial({ title: 'Cotton Silk Kurta' }), 'Cotton Silk');
  assert.equal(getCatalogMaterial({ title: 'Banarasi Saree with Silk Blouse' }), '');
  assert.equal(getCatalogMaterial({ title: 'Silk-inspired wedding outfit' }), '');
  assert.equal(getCatalogMaterial({ title: 'Silk Lehenga, Net Blouse and Net Dupatta' }), 'Silk / Net');
  // The store's own spelling for Vichitra silk must resolve like the canonical one.
  assert.equal(getCatalogMaterial({ title: 'Teal Green Vechitra Silk Embroidered Jacket Skirt Set' }), 'Vechitra Silk');
  assert.equal(getCatalogMaterial({ title: 'Teal Green Vichitra Silk Embroidered Jacket Skirt Set' }), 'Vichitra Silk');
});

test('a set whose fabric follows "in" after a supplementary piece keeps its fabric', () => {
  assert.equal(getCatalogMaterial({ title: 'Kurta Pajama with Jacket in Brown Silk for Festive Wear' }), 'Silk');
  assert.equal(getCatalogMaterial({ title: 'Kurta Pajama with Jacket in Pink' }), '');
  assert.equal(getCatalogMaterial({ title: 'Banarasi Saree with Silk Blouse' }), '');
});
