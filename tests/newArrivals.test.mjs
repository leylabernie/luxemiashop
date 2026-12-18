import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NEW_ARRIVALS_PER_CATEGORY,
  getNewArrivalCategory,
  isActiveArrival,
  selectLatestArrivalsAcrossCategories,
  selectLatestArrivalsByCategory,
} from '../src/lib/catalogCategories.mjs';

const product = (id, productType, createdAt, extra = {}) => ({
  node: { id, productType, createdAt, ...extra },
});

const categoryProducts = (category, count, startDay = 1) => Array.from(
  { length: count },
  (_, index) => product(
    `${category}-${index}`,
    category,
    new Date(Date.UTC(2024, 0, startDay + index)).toISOString(),
  ),
);

test('New Arrivals caps every normalized category at the shared N', () => {
  const categories = ['Sarees', 'Salwar Kameez', 'Lehenga Choli', 'Accessories'];
  const products = categories.flatMap((category, categoryIndex) => (
    categoryProducts(category, NEW_ARRIVALS_PER_CATEGORY + 2, categoryIndex + 1)
  ));

  const groups = selectLatestArrivalsByCategory(products, Date.now(), NEW_ARRIVALS_PER_CATEGORY);
  assert.deepEqual([...groups.keys()].sort(), [...categories].sort());
  for (const category of categories) {
    const items = groups.get(category);
    assert.equal(items.length, NEW_ARRIVALS_PER_CATEGORY, category);
    assert.equal(getNewArrivalCategory(items[0]), category);
    for (let index = 1; index < items.length; index += 1) {
      assert.ok(new Date(items[index - 1].node.createdAt) >= new Date(items[index].node.createdAt));
    }
  }
});

test('a newer product replaces only the oldest product in its own category', () => {
  const sarees = categoryProducts('Sarees', NEW_ARRIVALS_PER_CATEGORY + 1);
  const suits = categoryProducts('Salwar Kameez', NEW_ARRIVALS_PER_CATEGORY + 1, 20);
  const products = [...sarees, ...suits];
  const before = selectLatestArrivalsByCategory(products, Date.now(), NEW_ARRIVALS_PER_CATEGORY);
  const suitIdsBefore = before.get('Salwar Kameez').map(item => item.node.id);

  const newestSaree = product(
    'newest-saree',
    'Sarees',
    new Date(Date.UTC(2024, 1, 1)).toISOString(),
  );
  const after = selectLatestArrivalsByCategory(
    [...products, newestSaree],
    Date.now(),
    NEW_ARRIVALS_PER_CATEGORY,
  );

  const sareeIds = after.get('Sarees').map(item => item.node.id);
  assert.equal(sareeIds.length, NEW_ARRIVALS_PER_CATEGORY);
  assert.equal(sareeIds[0], 'newest-saree');
  assert.deepEqual(sareeIds, ['newest-saree', ...before.get('Sarees').slice(0, -1).map(item => item.node.id)]);
  assert.deepEqual(
    after.get('Salwar Kameez').map(item => item.node.id),
    suitIdsBefore,
    'another category must not change',
  );
  assert.equal(isActiveArrival(sarees[0]), true, 'the dropped arrival stays active in its source catalog');
  assert.equal(products.length, NEW_ARRIVALS_PER_CATEGORY * 2 + 2, 'selection must not mutate the catalog');
});

test('the combined grid is newest-first and falls back to publishedAt', () => {
  const products = [
    product('created-at-wins', 'Sarees', '2024-02-01T00:00:00Z', {
      publishedAt: '2024-05-01T00:00:00Z',
    }),
    product('published-at-fallback', 'Salwar Kameez', null, {
      publishedAt: '2024-03-01T00:00:00Z',
    }),
    product('older-lehenga', 'Lehenga Choli', '2024-01-01T00:00:00Z'),
    product('archived', 'Accessories', '2024-06-01T00:00:00Z', { status: 'archived' }),
  ];

  const combined = selectLatestArrivalsAcrossCategories(
    products,
    Date.now(),
    undefined,
    NEW_ARRIVALS_PER_CATEGORY,
  );
  assert.deepEqual(
    combined.map(item => item.node.id),
    ['published-at-fallback', 'created-at-wins', 'older-lehenga'],
  );
});

test('initial arrivals HTML and hydration retain all 60 products in newest-first order', async () => {
  const fs = await import('node:fs');
  const { pathToFileURL } = await import('node:url');
  const filename = new URL(`../scripts/.arrivals-test-${process.pid}.mjs`, import.meta.url);
  const original = fs.readFileSync(new URL('../scripts/prerender.js', import.meta.url), 'utf8');
  fs.writeFileSync(filename, original.replace(/main\(\)\.catch\(err => \{[\s\S]*$/, `
    rankCommercialProducts = products => [...products].reverse();
    export { routes, generateHtml };
  `));
  try {
    const { routes, generateHtml } = await import(pathToFileURL(filename.pathname).href);
    const products = ['Sarees', 'Salwar Kameez', 'Lehenga Choli', 'Menswear', 'Jewelry']
      .flatMap((category, categoryIndex) => categoryProducts(category, 12, categoryIndex * 15 + 1))
      .map(({ node }, index) => ({ ...node, handle: `arrival-${index}`, title: `Arrival ${index}`, tags: [], availableForSale: true }));
    const expected = selectLatestArrivalsAcrossCategories(products, Date.now(), Infinity).map(item => item.id);
    assert.equal(expected.length, 60);
    const html = generateHtml('<html><head><title>Fixture</title></head><body><div id="root"></div></body></html>',
      routes.find(route => route.path === '/new-arrivals'), new Map(products.map(item => [item.handle, item])));
    const payload = JSON.parse(html.match(/window\.__INITIAL_DATA__\s*=\s*([\s\S]*?);<\/script>/)[1]);
    assert.deepEqual(payload.products.map(({ node }) => node.id), expected);
    const cards = [...html.matchAll(/<a href="\/product\/([^"?#]+)" style="text-decoration:none;color:inherit"/g)].map(match => match[1]);
    assert.deepEqual(cards, expected.map(id => products.find(item => item.id === id).handle));
  } finally {
    fs.unlinkSync(filename);
  }
});
