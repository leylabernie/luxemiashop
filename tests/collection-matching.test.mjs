import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
async function loadSource(entry) {
  const result = await esbuild.build({
    entryPoints: [path.join(root, entry)], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external', define: { 'import.meta.env': '{}' },
    alias: { '@': path.join(root, 'src') }, jsx: 'automatic',
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports);
  return module.exports;
}
const { matchSubcategory, applySubcategory, applyProductFiltersV2, listingPriceBounds, filterAndSortProducts } = await loadSource('src/lib/productFilters.ts');
const { getCommercialLandingConfig, getCommercialLandingSubcategory } = await loadSource('src/config/commercialLandingPages.tsx');
const { getCategoryConfig } = await loadSource('src/config/categoryConfig.tsx');
const product = (title, productType, tags = [], description = '') => ({
  title, productType, tags, description,
  priceRange: { minVariantPrice: { amount: '89.97', currencyCode: 'USD' } },
});

for (const [landing, title, type, tags] of [
  ['sharara-suits', 'Embroidered Silk Sharara Suit with Georgette Dupatta', 'Sharara Suit', ['sharara suit']],
  ['gharara-suits', 'Fuchsia Gharara Set in Georgette with Bead Embroidery', 'Readymade Gharara Set', ['gharara set']],
  ['anarkali-suits', 'Teal Premium Silk Embroidered Anarkali Palazzo Suit', 'Palazzo Suit', ['party wear']],
]) {
  test(`${landing}: a descriptive page label preserves the base category's real products`, () => {
    const config = getCommercialLandingConfig(landing);
    const slug = getCommercialLandingSubcategory(landing);
    const dedicated = config.subcategories.find(sub => sub.slug === slug);
    const original = getCategoryConfig(config.slug).subcategories.find(sub => sub.slug === slug);
    const node = product(title, type, tags);
    assert.equal(matchSubcategory(node, original), true);
    assert.equal(matchSubcategory(node, dedicated), true);
    assert.equal(applySubcategory([{ node }], dedicated).length, 1);
  });
}

test('style matching uses product type when a shortened title omits the silhouette', () => {
  const sub = getCommercialLandingConfig('gharara-suits').subcategories.find(sub => sub.slug === 'gharara');
  assert.equal(matchSubcategory(product('Fuchsia Embroidered Three-Piece Set', 'Readymade Gharara Set'), sub), true);
});

test('a gharara does not leak into sharara, including descriptive comparisons', () => {
  const sub = getCommercialLandingConfig('sharara-suits').subcategories.find(sub => sub.slug === 'sharara');
  assert.equal(matchSubcategory(product('Fuchsia Gharara Set', 'Gharara Set', ['gharara set'], 'Compare the cut with a sharara.'), sub), false);
  assert.equal(matchSubcategory(product('Shararalike Embroidered Set', 'Suit'), sub), false);
});


const { generateMetaDescription } = await loadSource('src/lib/productDescriptionEnrichment.ts');
const { clampDescription } = await loadSource('src/lib/meta/clamp.ts');
test('product search descriptions preserve identity and end with complete copy', () => {
  for (const [title, type] of [
    ['Royal Purple Gharara Set in Georgette with Bead Embroidery', 'Readymade Gharara Set'],
    ['Embroidered Silk Sharara Suit with Georgette Dupatta – MT-1079', 'Sharara Suit'],
    ['Slate Grey Chiffon Sequin Border Saree with Stitched Blouse', 'Saree'],
  ]) {
    const description = clampDescription(generateMetaDescription('', type, title));
    assert.ok(description.includes(title));
    assert.ok(description.length <= 155);
    assert.ok(description.endsWith('.'));
    assert.ok(!description.includes('…'));
  }
});

const {
  getPrimaryCategory,
  getCatalogDisplayCategory,
  getNewArrivalCategory,
  selectLatestArrivals,
  NEW_ARRIVALS_PER_CATEGORY,
  selectLatestArrivalsByCategory,
  selectLatestArrivalsAcrossCategories,
} = await import('../src/lib/catalogCategories.mjs');
const { filterByCategory } = await loadSource('src/hooks/useShopifyProducts.ts');
test('all current merchandise types have an accessible primary category', () => {
  const expected = {
    'Sherwani': 'menswear', 'Mens Kurta Pajama Set': 'menswear',
    'Lehenga Choli': 'lehengas', 'Bridal Lehenga': 'lehengas', 'Lehenga': 'lehengas', 'Navratri Lehenga': 'lehengas',
    'Saree': 'sarees', 'Saree with Stitched Blouse': 'sarees',
    'Sharara Suit': 'suits', 'Palazzo Suit': 'suits', 'Suit': 'suits', 'Salwar Suit': 'suits',
    'Kurti Set': 'suits', 'Palazzo Set': 'suits', 'Gown': 'suits', 'Suit Set': 'suits', 'Anarkali': 'suits',
    'Indo-Western Dress': 'indowestern', 'Indo-Western': 'indowestern', 'Jacket Set': 'indowestern', 'Skirt Set': 'indowestern',
    'Girls Ethnic Set': 'kids', 'Kids Boy Set': 'kids', 'Blouse': 'blouses', 'Couple Set': 'couple-outfits',
  };
  const products = Object.keys(expected).map((productType, index) => ({node: {
    ...product('Imported style', productType), id: String(index), createdAt: '2026-10-01T00:00:00Z',
  }}));
  for (const p of products) {
    const category = expected[p.node.productType];
    assert.equal(getPrimaryCategory(p.node), category);
    assert.equal(filterByCategory(products, category).includes(p), true, p.node.productType);
  }
});
test('boys and couple sets retain their category despite adult menswear words', () => {
  const boy = {node: product('Kurta Pajama Set for Boys', 'Kids Boy Set', ['boys', 'male'])};
  const couple = {node: product('Saree and Kurta Pajama Couple Set', 'Couple Set', ['men'])};
  assert.deepEqual(filterByCategory([boy, couple], 'kids'), [boy]);
  assert.deepEqual(filterByCategory([boy, couple], 'couple-outfits'), [couple]);
  assert.deepEqual(filterByCategory([boy, couple], 'menswear'), []);
  assert.equal(getCatalogDisplayCategory('Suit'), 'Salwar Kameez');
  assert.equal(getCatalogDisplayCategory('Suit Set'), 'Salwar Kameez');
});
test('New Arrivals keeps a fixed recent cap per category and replaces older items', () => {
  const now = Date.parse('2026-10-08T12:00:00Z');
  const types = [
    'Lehenga', 'Saree', 'Suit', 'Sherwani', 'Kids Ethnic Set',
    'Indo-Western', 'Blouse', 'Couple Set', 'Kundan Necklace Set',
  ];
  const products = types.flatMap((productType, categoryIndex) => Array.from({length: 7}, (_, index) => ({node: {
    ...product('Imported style', productType),
    id: `${productType}-${index}`,
    createdAt: new Date(now - ((categoryIndex + 1) * 86400000 + index * 3600000)).toISOString(),
  }})));
  products.push({node: {
    ...product('Old suit', 'Suit'), id: 'old-suit',
    createdAt: new Date(now - 31 * 86400000).toISOString(),
  }});
  products.push({node: {
    ...product('Billing add-on', 'Service Add-On'), id: 'service-add-on',
    createdAt: new Date(now).toISOString(),
  }});

  const grouped = selectLatestArrivalsByCategory(products, now, 2);
  const defaultGroups = selectLatestArrivalsByCategory(products, now);
  for (const productType of types) {
    const category = getNewArrivalCategory({ node: { productType } });
    const items = grouped.get(category);
    assert.equal(items.length, 2, `${category} should show no more than two newest arrivals`);
    const activeCount = productType === 'Suit' ? 8 : 7; // the old Suit is still active
    assert.equal(defaultGroups.get(category).length, Math.min(activeCount, NEW_ARRIVALS_PER_CATEGORY));
    assert.deepEqual(items.map(item => item.node.id), [`${productType}-0`, `${productType}-1`]);
  }
  assert.equal(grouped.has('Service Add-On'), false);

  const freshLehenga = {node: {
    ...products[0].node, id: 'fresh-lehenga', createdAt: new Date(now - 1000).toISOString(),
  }};
  const replaced = selectLatestArrivalsByCategory([...products, freshLehenga], now, 2).get('Lehenga Choli');
  assert.deepEqual(replaced.map(item => item.node.id), ['fresh-lehenga', 'Lehenga-0']);

  const all = selectLatestArrivalsAcrossCategories(products, now, 120, 2);
  const represented = new Set(all.map(item => getNewArrivalCategory(item)));
  assert.equal(all.length, 18);
  assert.equal(selectLatestArrivals(products, now).length, 12);
  for (const productType of types) assert.ok(represented.has(getNewArrivalCategory({ node: { productType } })));
  for (let index = 1; index < all.length; index += 1) {
    assert.ok(new Date(all[index - 1].node.createdAt) >= new Date(all[index].node.createdAt));
  }
  assert.equal(filterByCategory(products, 'suits').length, 8, 'regular category browsing remains uncapped');
  assert.equal(selectLatestArrivals([{node: {...products[0].node, createdAt: '2026-01-01T00:00:00Z'}}], now).length, 0);
});
test('homepage, New Arrivals page and prerender use the category-balanced selector', () => {
  const read = filename => require('node:fs').readFileSync(path.join(root, filename), 'utf8');
  assert.match(read('src/pages/NewArrivals.tsx'), /selectLatestArrivalsByCategory\(products/);
  assert.match(read('src/pages/NewArrivals.tsx'), /selectLatestArrivalsAcrossCategories/);
  assert.match(read('src/components/home/NewArrivals.tsx'), /selectLatestArrivalsAcrossCategories/);
  assert.match(read('scripts/prerender.js'), /if \(newestFirst\) return selectLatestArrivalsAcrossCategories/);
});
test('active sold-out products stay categorized and native types survive display enrichment', () => {
  const node = {...product('Three-Piece Set', 'Salwar Kameez'), _originalProductType: 'Sharara Suit', availableForSale: false};
  assert.equal(filterByCategory([{node}], 'suits').length, 1);
  assert.equal(matchSubcategory(node, {slug: 'sharara', label: 'Sharara', group: 'style', matchTags: [], matchProductType: ['Sharara Suit']}), true);
});


const { loadCatalogPages } = await loadSource('src/lib/catalogPagination.ts');
test('catalog displays its first batch while later pages are still pending, then retains every item', async () => {
  let release;
  const laterPage = new Promise(resolve => { release = resolve; });
  const requests = [];
  const snapshots = [];
  const complete = loadCatalogPages(async (first, after) => {
    requests.push([first, after]);
    return after ? laterPage : { products: [1, 2], hasNextPage: true, endCursor: 'next' };
  }, page => snapshots.push(page));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(snapshots, [[1, 2]]);
  assert.deepEqual(requests, [[24, undefined], [250, 'next']]);
  release({ products: [3, 4], hasNextPage: false });
  assert.deepEqual(await complete, [1, 2, 3, 4]);
  assert.deepEqual(snapshots[0], [1, 2]);
});
test('a failed later catalog page cannot be cached as a complete catalog', async () => {
  await assert.rejects(loadCatalogPages(async (_, after) => {
    if (after) throw new Error('network failed');
    return { products: [1], hasNextPage: true, endCursor: 'next' };
  }), /network failed/);
});
test('catalog rejects incomplete metadata and repeated or cyclic cursors', async () => {
  for (const page of [
    { products: [] },
    { products: [], hasNextPage: 'false' },
    { products: [], hasNextPage: false, endCursor: 42 },
  ]) {
    await assert.rejects(loadCatalogPages(async () => page), /incomplete catalog pagination metadata/);
  }
  await assert.rejects(loadCatalogPages(async () => ({ products: [], hasNextPage: true, endCursor: null })), /did not advance/);

  const cursors = ['next', 'other', 'next'];
  let request = 0;
  await assert.rejects(loadCatalogPages(async () => ({
    products: [], hasNextPage: true, endCursor: cursors[request++],
  })), /did not advance to a new cursor/);
});

test('catalog enforces its page cap and validates the configured cap', async () => {
  let request = 0;
  await assert.rejects(loadCatalogPages(async () => ({
    products: [], hasNextPage: true, endCursor: `cursor-${++request}`,
  }), undefined, { maxPages: 2 }), /exceeded 2 catalog pages/);
  await assert.rejects(loadCatalogPages(async () => ({ products: [], hasNextPage: false }), undefined, { maxPages: 0 }), /Invalid catalog page limit/);
});

const { useShopifyProducts } = await loadSource('src/hooks/useShopifyProducts.ts');
const React = require('react');
const { renderToString } = require('react-dom/server');
function HookSnapshot({ category, query }) {
  const result = useShopifyProducts(category, false, query);
  return React.createElement('div', null, `${result.products.length}:${result.isLoading}`);
}
test('New Arrivals renders its route snapshot on the first React render before a Shopify request', () => {
  global.window = { location: { pathname: '/new-arrivals' }, __INITIAL_DATA__: {
    path: '/new-arrivals', category: 'all', products: [{ node: {
      ...product('Red Lehenga', 'Lehenga'), handle: 'red-lehenga', tags: [], createdAt: new Date().toISOString(),
    } }],
  } };
  try {
    assert.equal(renderToString(React.createElement(HookSnapshot, { query: "created_at:>='2026-09-08'" })), '<div>1:false</div>');
    window.location.pathname = '/sarees';
    assert.equal(renderToString(React.createElement(HookSnapshot, { category: 'sarees' })), '<div>0:true</div>');
    window.location.pathname = '/new-arrivals';
    assert.equal(renderToString(React.createElement(HookSnapshot, { query: 'tag:unrelated' })), '<div>0:true</div>');
  } finally { delete global.window; }
});


test('visible prerendered products remain while a page chunk is loading', () => {
  const source = require('node:fs').readFileSync(path.join(root, 'scripts/prerender.js'), 'utf8');
  const script = source.slice(source.indexOf('const hydrationCleanupScript')).match(/<script>([\s\S]*?)<\/script>/)[1];
  let loading = true;
  let removed = false;
  let observeOptions;
  let callback;
  const rootElement = { childElementCount: 3, querySelector: () => loading ? {} : null };
  const seo = { remove: () => { removed = true; } };
  require('node:vm').runInNewContext(script, {
    document: { getElementById: id => id === 'root' ? rootElement : null, querySelector: selector => selector === 'main[data-prerender-fallback]' ? seo : null },
    MutationObserver: class {
      constructor(handler) { callback = handler; }
      disconnect() {}
      observe(_, options) { observeOptions = options; }
    },
  });
  callback();
  assert.equal(removed, false);
  assert.equal(observeOptions.subtree, true);
  loading = false;
  callback();
  assert.equal(removed, true);
});


test('size filters do not confuse S/XS or L/XL and do not infer sizes from prose', () => {
  const sections = [{ name: 'Size', tagPrefix: 'size' }];
  const make = (size) => ({ node: { ...product("Women's dress", 'Dress', [], 'Small and large styles'),
    variants: { edges: [{ node: { selectedOptions: [{ name: 'Size', value: size }] } }] } } });
  const items = ['XS', 'S', 'S (36)', 'XL', 'L', 'XXL'].map(make);
  assert.deepEqual(applyProductFiltersV2(items, { Size: ['s'] }, [0, Infinity], sections), [items[1], items[2]]);
  assert.deepEqual(applyProductFiltersV2(items, { Size: ['l'] }, [0, Infinity], sections), [items[4]]);
});

test('price ceiling marked plus remains open-ended when minimum is raised', () => {
  assert.deepEqual(listingPriceBounds([100, 2000], [0, 2000]), [100, Infinity]);
  assert.deepEqual(listingPriceBounds([100, 500], [0, 2000]), [100, 500]);
  const items = ['50', '500', '2500'].map(amount => ({ node: { ...product('Lehenga', 'Lehenga'),
    priceRange: { minVariantPrice: { amount, currencyCode: 'USD' } } } }));
  assert.deepEqual(applyProductFiltersV2(items, {}, listingPriceBounds([100, 2000], [0, 2000]), []), items.slice(1));
});


test('All Collections applies selected filters instead of silently ignoring them', () => {
  const red = { node: product('Red silk saree', 'Saree', ['color:red', 'fabric:silk']) };
  const blue = { node: product('Blue cotton saree', 'Saree', ['color:blue', 'fabric:cotton']) };
  assert.deepEqual(filterAndSortProducts([red, blue], { Color: ['Red'] }, [0, 1000], 'price-asc'), [red]);
  assert.deepEqual(filterAndSortProducts([red, blue], { Color: ['Red'], Fabric: ['Cotton'] }, [0, 1000], 'price-asc'), []);
});

// Shopify read-only verification, 2026-10-21: reviewed menswear titles omit
// "wedding" and their occasion tags are unprefixed. The product descriptions
// explicitly state Indian Weddings / Wedding ceremonies instead.
const menswearWedding = getCategoryConfig('menswear').subcategories.find(sub => sub.slug === 'wedding');

test('menswear Wedding includes reviewed groom and guest products without a wedding title or prefixed tag', () => {
  const fixtures = [
    product('Beige Fancy Work Art Silk Groom Sherwani with Stole', 'Sherwani',
      ['menswear', 'groom wear', 'indian weddings'],
      'Beige Fancy Work Art Silk Groom Sherwani with Stole. Wear it for Indian Weddings.'),
    product('Beige Jacquard Sherwani with Dhoti-Style Bottoms', 'Sherwani',
      ['menswear', 'Festive Wear', 'indian weddings and festive celebrations'],
      'Beige Jacquard Sherwani with Dhoti-Style Bottoms (Style 403980). Wear it for Indian Weddings and Festive Celebrations.'),
    product('Black Silk Embroidered Kurta Pajama Set, Men’s Indian Festive Wear', 'Mens Kurta Pajama Set',
      ['men', 'wedding-guest', 'indian weddings and festive celebrations'],
      'Black Silk Embroidered Kurta Pajama Set. Wear it for Indian Weddings and Festive Celebrations.'),
  ];
  for (const node of fixtures) {
    assert.equal(matchSubcategory(node, { ...menswearWedding, descriptionKeywords: undefined }), false);
    assert.equal(matchSubcategory(node, menswearWedding), true);
  }
  assert.deepEqual(applySubcategory(fixtures.map(node => ({ node })), menswearWedding).map(p => p.node), fixtures);
});

test('menswear Wedding keeps explicit wedding signals and excludes generic festive or casual copy', () => {
  for (const node of [
    product('Wedding Sherwani', 'Sherwani'),
    product('Cream Kurta Set', 'Mens Kurta Pajama Set', ['occasion:wedding']),
    product('Cream Kurta Set', 'Mens Kurta Pajama Set', [], 'Wedding ceremonies, sangeet nights and festive receptions.'),
  ]) assert.equal(matchSubcategory(node, menswearWedding), true);

  for (const node of [
    product('Casual Cotton Kurta', 'Mens Kurta Pajama Set', [], 'Comfortable for everyday wear.'),
    product('Party Sherwani', 'Sherwani', ['festive'], 'Wear it for festive celebrations and parties.'),
    product('Cotton Kurta', 'Mens Kurta Pajama Set', ['wedding', 'indian weddings'], 'Everyday casual wear.'),
  ]) assert.equal(matchSubcategory(node, menswearWedding), false);
});

test('Wedding mapping is confined to menswear and retains category, color and price filtering', () => {
  const groom = { node: product('Beige Groom Sherwani', 'Sherwani', ['color:beige'], 'Wear it for Indian Weddings.') };
  const saree = { node: product('Beige Saree', 'Saree', ['color:beige'], 'Wear it for Indian Weddings.') };
  const boys = { node: product('Boys Kurta Pajama', 'Kids Boy Set', ['menswear'], 'Wear it for Indian Weddings.') };
  const selected = applySubcategory(filterByCategory([groom, saree, boys], 'menswear'), menswearWedding);
  assert.deepEqual(selected, [groom]);
  const { filters } = getCategoryConfig('menswear');
  assert.deepEqual(applyProductFiltersV2(selected, { Color: ['beige'] }, [0, 100], filters), [groom]);
  assert.deepEqual(applyProductFiltersV2(selected, { Color: ['blue'] }, [0, 100], filters), []);
  assert.deepEqual(applyProductFiltersV2(selected, {}, [100, 200], filters), []);
  assert.equal(getCategoryConfig('suits').subcategories.find(sub => sub.slug === 'wedding').descriptionKeywords, undefined);
  assert.equal(getCategoryConfig('kids').subcategories.find(sub => sub.slug === 'wedding').descriptionKeywords, undefined);
});
