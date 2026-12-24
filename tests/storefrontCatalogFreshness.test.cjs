const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { fetchCompleteStorefrontCatalog, retainLiveProductRoutes } = require('../scripts/storefront-catalog.cjs');
const { collectRemainingVariantPages, collectRemainingNodePages } = require('../src/lib/shopifyVariantPagination.cjs');

const archivedHandles = require('../src/data/reversiblyArchivedProductHandles.json');
const response = (products, hasNextPage = false, endCursor = null) => ({
  ok: true,
  json: async () => ({ data: { products: { edges: products.map(node => ({ node })), pageInfo: { hasNextPage, endCursor } } } }),
});
const live = { handle: 'live-product', availableForSale: true };
const soldOut = { handle: 'active-sold-out-product', availableForSale: false };
function fetchPages(pages, extra = {}) {
  const requests = [];
  return {
    requests,
    promise: fetchCompleteStorefrontCatalog({
      url: 'https://fixture.invalid/graphql', token: 'fixture-token', query: 'fixture-query',
      fetchImpl: async (_url, request) => { requests.push(JSON.parse(request.body)); return pages[requests.length - 1]; },
      ...extra,
    }),
  };
}

test('only the complete current catalog authorizes product routes, retaining active sold-out products', async () => {
  const fixture = fetchPages([response([live], true, 'page-2'), response([soldOut])]);
  const products = await fixture.promise;
  assert.deepEqual(products, [live, soldOut]);
  assert.equal(fixture.requests[1].variables.after, 'page-2');
  const routes = ['/', '/sitemap', ...archivedHandles.map(handle => `/product/${handle}`), `/product/${live.handle}`, `/product/${soldOut.handle}`].map(path => ({ path }));
  assert.deepEqual(retainLiveProductRoutes(routes, new Map(products.map(p => [p.handle, p]))).map(r => r.path),
    ['/', '/sitemap', `/product/${live.handle}`, `/product/${soldOut.handle}`]);
});

test('page failure, GraphQL errors, and malformed responses never return a partial catalog', async () => {
  for (const badPage of [
    { ok: false, status: 503 },
    { ok: true, json: async () => ({ errors: [{ message: 'throttled' }], data: { products: { edges: [], pageInfo: { hasNextPage: false } } } }) },
    { ok: true, json: async () => ({ data: {} }) },
    { ok: true, json: async () => ({ data: { products: { edges: [], pageInfo: {} } } }) },
  ]) {
    await assert.rejects(fetchPages([response([live], true, 'next'), badPage]).promise, /failed|errors|incomplete/);
  }
});

test('non-advancing pagination, page limit, empty catalog, and duplicate handles fail closed', async () => {
  await assert.rejects(fetchPages([response([live], true, null)]).promise, /did not advance/);
  await assert.rejects(fetchPages([response([live], true, 'same'), response([soldOut], true, 'same')]).promise, /did not advance/);
  await assert.rejects(fetchPages([response([live], true, 'next')], { maxPages: 1 }).promise, /refusing partial/);
  await assert.rejects(fetchPages([response([])]).promise, /empty catalog/);
  await assert.rejects(fetchPages([response([live, live])]).promise, /duplicate/);
  await assert.rejects(fetchPages([response([{ title: 'missing handle' }])]).promise, /missing/);
  await assert.rejects(fetchPages([], { token: '' }).promise, /required/);
});

test('the lifecycle release gate uses the strict catalog source and requires credentials', () => {
  const source = fs.readFileSync(path.join(__dirname, '../scripts/validate-product-retirement-lifecycle.cjs'), 'utf8');
  assert.match(source, /fetchCompleteStorefrontCatalog\(/);
  assert.match(source, /SHOPIFY_STOREFRONT_TOKEN is required for the product lifecycle release gate/);
  assert.doesNotMatch(source, /pageInfo\?\.hasNextPage \?\? false/);
});

test('all product generators use the complete source and prerender prunes fixed routes before rendering', () => {
  for (const script of ['prerender.js', 'generate-routes.cjs', 'generate-static-feed.cjs', 'generate-sitemap.cjs']) {
    const source = fs.readFileSync(path.join(__dirname, '../scripts', script), 'utf8');
    assert.match(source, /await fetchCompleteStorefrontCatalog\(/);
  }
  const source = fs.readFileSync(path.join(__dirname, '../scripts/prerender.js'), 'utf8');
  assert.ok(source.indexOf('retainLiveProductRoutes(routes, productMap)') < source.indexOf('const html = generateHtml(template, route, productMap)'));
  assert.match(source, /fs\.rmSync\(prerenderDir, \{ recursive: true \}\)/, 'Old product HTML must be removed before fresh output');
});

test('explicit snapshot normalization cannot re-date stale catalog data as fresh', () => {
  const source = fs.readFileSync(path.join(__dirname, '../scripts/generate-static-feed.cjs'), 'utf8');
  const functions = source.slice(source.indexOf('function getFeedSnapshotStats('), source.indexOf('function getStructuredTagValues('));
  let normalized = false;
  let writes = 0;
  const oldDate = new Date(Date.now() - 30 * 86400000).toISOString();
  const oldXml = `<last_build_date>${oldDate}</last_build_date>` + '<item><g:size>M</g:size><g:material>silk</g:material></item>'.repeat(1200);
  const context = vm.createContext({
    MAX_LOCAL_SNAPSHOT_AGE_DAYS: 7, MIN_EXPECTED_OFFER_COUNT: 1200, MIN_SIZED_OFFER_COUNT: 1000, MIN_MATERIAL_COVERAGE_RATIO: 0.82,
    IS_RELEASE_BUILD: false, __dirname, path,
    fs: { existsSync: () => true, readFileSync: () => oldXml, writeFileSync: () => { writes++; } },
    console: { log() {} },
    sanitizeExistingFeedXml() { normalized = true; return oldXml; },
  });
  vm.runInContext(functions, context);
  assert.throws(() => vm.runInContext("refreshFeedFromExplicitSnapshot('/fixture/old.xml')", context), /outside the 7-day/);
  assert.equal(normalized, false, 'Source freshness must be checked before normalization');
  assert.equal(writes, 0);
  const sanitizer = source.slice(source.indexOf('function sanitizeExistingFeedXml('), source.indexOf('function getFeedSnapshotStats('));
  assert.doesNotMatch(sanitizer, /last_build_date.*new Date/, 'Copy cleanup must preserve the original catalog date');
});

test('live feed metadata serializes an actual generation time deterministically', () => {
  const source = fs.readFileSync(path.join(__dirname, '../scripts/generate-static-feed.cjs'), 'utf8');
  const start = source.indexOf('function formatFeedBuildTimestamp(');
  const end = source.indexOf('function getFeedSnapshotStats(');
  assert.ok(start >= 0 && end > start, 'feed timestamp formatter is missing');
  const context = vm.createContext({});
  vm.runInContext(source.slice(start, end), context);
  assert.equal(
    vm.runInContext("formatFeedBuildTimestamp(new Date('2026-12-08T12:34:56.789Z'))", context),
    '2026-12-08T12:34:56.789Z',
  );
  assert.throws(() => vm.runInContext("formatFeedBuildTimestamp('not-a-date')", context), /valid date/);
  assert.match(source, /<last_build_date>\$\{formatFeedBuildTimestamp\(\)\}<\/last_build_date>/,
    'the live feed must stamp its actual generation time');
});

for (const handle of archivedHandles) {
  test(`confirmed archive is absent from checked-in catalog artifacts: ${handle}`, () => {
    for (const filename of ['public/feeds/meta-catalog.csv', 'src/lib/prerenderManifest.ts', 'scripts/approved-sitemap-inventory.json']) {
      assert.ok(!fs.readFileSync(path.join(__dirname, '..', filename), 'utf8').includes(handle), filename);
    }
  });
}

test('approved sitemap inventory count matches the reconciled paths', () => {
  const inventory = JSON.parse(fs.readFileSync(path.join(__dirname, '../scripts/approved-sitemap-inventory.json'), 'utf8'));
  assert.equal(inventory.urlCount, inventory.paths.length);
  assert.equal(new Set(inventory.paths).size, inventory.paths.length);
});

test('authorized archives supersede old retained-product and offer baselines without becoming permanent retirements', () => {
  const retirement = require('../scripts/product-retirement-20260908.json');
  const archives = retirement.reversiblyArchived;
  assert.deepEqual(new Set(archives.map(product => product.handle)), new Set(archivedHandles));
  assert.equal(archives.length, archivedHandles.length);
  const archivedIds = new Set(archives.map(product => product.id.split('/').pop()));
  for (const product of [...retirement.retained, ...retirement.retired]) {
    assert.ok(!archivedIds.has(product.id.split('/').pop()), product.handle);
  }
  for (const [field, offerIds] of Object.entries(retirement.feedBaseline)) {
    for (const offerId of offerIds) {
      assert.ok(!archives.some(p => offerId === p.handle || offerId.startsWith(p.handle + '-')), `${field}: ${offerId}`);
      assert.ok(!archivedIds.has(offerId.match(/^p(\d+)(?:-v|$)/)?.[1]), `${field}: ${offerId}`);
    }
  }
  assert.equal(retirement.retained.length, 220, 'Exact surviving merchandise baseline');
  assert.equal(retirement.feedBaseline.offerIds.length, 1400, 'Every verified surviving current offer remains required');
  assert.equal(retirement.feedBaseline.sizeOfferIds.length, 1332);
  assert.equal(retirement.feedBaseline.materialOfferIds.length, 1330);
  const goneHandles = new Set(require('../src/data/legacyGoneProductHandles.json'));
  for (const handle of archivedHandles) assert.ok(!goneHandles.has(handle), handle);
});

function variantPage(ids, { hasNextPage = false, endCursor = null, key = 'edges', omitCursor = false } = {}) {
  return {
    [key]: ids.map(id => key === 'edges' ? { node: { id } } : { id }),
    pageInfo: {
      hasNextPage,
      ...(omitCursor ? {} : { endCursor }),
    },
  };
}

test('nested variant pagination merges every edge and node page and normalizes the final cursor', async () => {
  const pages = new Map([
    ['cursor-1', variantPage(['variant-2'], { hasNextPage: true, endCursor: 'cursor-2' })],
    ['cursor-2', variantPage(['variant-3'], { omitCursor: true })],
  ]);
  const visited = [];
  const edges = await collectRemainingVariantPages(
    variantPage(['variant-1'], { hasNextPage: true, endCursor: 'cursor-1' }),
    async cursor => { visited.push(cursor); return pages.get(cursor); },
  );
  assert.deepEqual(visited, ['cursor-1', 'cursor-2']);
  assert.deepEqual(edges.edges.map(edge => edge.node.id), ['variant-1', 'variant-2', 'variant-3']);
  assert.deepEqual(edges.pageInfo, { hasNextPage: false, endCursor: null });

  const nodes = await collectRemainingNodePages(
    { nodes: [{ id: 'node-1' }], pageInfo: { hasNextPage: true, endCursor: 'node-cursor' } },
    async () => ({ nodes: [{ id: 'node-2' }], pageInfo: { hasNextPage: false } }),
  );
  assert.deepEqual(nodes.nodes.map(node => node.id), ['node-1', 'node-2']);
  assert.deepEqual(nodes.pageInfo, { hasNextPage: false, endCursor: null });
});

test('nested variant pagination rejects repeated cursors, shape changes, duplicates, and incomplete pages', async () => {
  await assert.rejects(
    collectRemainingVariantPages(
      variantPage(['variant-1'], { hasNextPage: true, endCursor: 'same-cursor' }),
      async () => variantPage(['variant-2'], { hasNextPage: true, endCursor: 'same-cursor' }),
    ),
    /invalid or repeated variant pagination cursor/,
  );
  await assert.rejects(
    collectRemainingVariantPages(
      variantPage(['variant-1'], { hasNextPage: true, endCursor: 'next' }),
      async () => ({ nodes: [{ id: 'variant-2' }], pageInfo: { hasNextPage: false, endCursor: null } }),
    ),
    /changed the variant connection shape/,
  );
  await assert.rejects(
    collectRemainingVariantPages(
      variantPage(['variant-1'], { hasNextPage: true, endCursor: 'next' }),
      async () => variantPage(['variant-1']),
    ),
    /duplicate variant/,
  );
  for (const incomplete of [
    { edges: [] },
    { edges: [], pageInfo: { hasNextPage: true, endCursor: null } },
    { edges: [], pageInfo: { hasNextPage: 'yes', endCursor: 'next' } },
  ]) {
    await assert.rejects(
      collectRemainingVariantPages(incomplete, async () => variantPage(['variant-2'])),
      /incomplete variant pagination metadata|malformed variant page/,
    );
  }
  await assert.rejects(
    collectRemainingVariantPages(
      variantPage(['variant-1'], { hasNextPage: true, endCursor: 'next' }),
      async () => { throw new Error('continuation failed'); },
    ),
    /continuation failed/,
  );
  await assert.rejects(
    collectRemainingVariantPages(
      variantPage(['variant-1'], { hasNextPage: true, endCursor: 'next' }),
      async () => variantPage(['variant-2'], { hasNextPage: true, endCursor: 'next-2' }),
      { maxPages: 1 },
    ),
    /exceeded 1 variant pages/,
  );
});

test('catalog variant continuation rejects changed parents and missing continuation products', async () => {
  const product = {
    id: 'parent-1',
    handle: 'same-handle',
    variants: variantPage(['variant-1'], { hasNextPage: true, endCursor: 'next' }),
  };
  const run = nextProduct => fetchCompleteStorefrontCatalog({
    url: 'https://fixture.invalid/graphql',
    token: 'fixture-token',
    query: 'catalog-query',
    variantQuery: 'variant-query',
    completeVariants: true,
    fetchImpl: async (_url, request) => {
      const body = JSON.parse(request.body);
      if (body.query === 'catalog-query') {
        return {
          ok: true,
          json: async () => ({ data: { products: {
            edges: [{ node: product }],
            pageInfo: { hasNextPage: false, endCursor: null },
          } } }),
        };
      }
      return { ok: true, json: async () => ({ data: { product: nextProduct } }) };
    },
  });

  await assert.rejects(
    run({ id: 'parent-2', handle: 'same-handle', variants: variantPage(['variant-2']) }),
    /changed the parent product/,
  );
  await assert.rejects(
    run({ id: 'parent-1', handle: 'different-handle', variants: variantPage(['variant-2']) }),
    /changed the parent product/,
  );
  await assert.rejects(run(null), /changed the parent product/);
});
