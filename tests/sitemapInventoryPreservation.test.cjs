const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const generatorPath = path.resolve(__dirname, '../scripts/generate-sitemap.cjs');
const source = fs.readFileSync(generatorPath, 'utf8');
const fixtureRoot = path.resolve('/fixture-sitemap-project');
const scriptsDir = path.join(fixtureRoot, 'scripts');
const inventoryPath = path.join(scriptsDir, 'approved-sitemap-inventory.json');
const prerenderDir = path.join(fixtureRoot, 'dist/_prerender');
const staticSource = source.slice(source.indexOf('const staticPages = ['), source.indexOf('].filter(page =>'));
const staticPaths = [...staticSource.matchAll(/^\s*\{ loc: '([^']+)'/gm)].map(match => match[1]);
assert.ok(staticPaths.length > 40, 'Review fixtures if static-page syntax changes');
const baselineHandles = Array.from({ length: 150 }, (_, index) => `approved-product-${index}`);
const productPath = handle => `/product/${handle}`;
const htmlPath = route => route === '/' ? path.join(prerenderDir, 'index.html') : path.join(prerenderDir, `${route.slice(1)}.html`);
const reviewedCollections = require('../src/config/reviewedLehengaCollections.json');
const validHtml = route => `<link rel="canonical" href="https://luxemia.shop${route}"><meta name="robots" content="index,follow">` +
  (reviewedCollections[route.split('/').pop()] ? `<script>window.__INITIAL_DATA__ = ${JSON.stringify({ category: 'collection:' + route.split('/').pop(), products: [{ node: { handle: 'fixture' } }] })};</script><a href="/product/fixture">Fixture product</a>` : '');

// Run the unchanged CLI entrypoint and all its real validation/generation logic.
// Only dependencies are fixtures. Neither real fetch nor writable real fs is
// exposed inside the VM; every output is captured in memory.
async function runGenerator(options = {}) {
  const approvedHandles = options.approvedHandles || baselineHandles;
  const responseHandles = options.responseHandles || approvedHandles;
  const approvedPaths = [...(options.approvedStaticPaths || staticPaths), ...approvedHandles.map(productPath)];
  const inventory = { source: 'reviewed fixture', capturedOn: '2026-10-01', urlCount: approvedPaths.length, paths: approvedPaths };
  const inventoryBytes = `${JSON.stringify(inventory, null, 2)}\n`;
  const manifestPaths = [...new Set([...staticPaths, ...responseHandles.map(productPath)])]
    .filter(route => !(options.missingPrerenders || []).includes(route));
  const files = new Map([
    [inventoryPath, inventoryBytes],
    [path.join(fixtureRoot, 'vercel.json'), JSON.stringify({ redirects: options.redirects || [] })],
    [path.join(prerenderDir, 'manifest.json'), JSON.stringify({ routes: manifestPaths })],
  ]);
  for (const route of manifestPaths) files.set(htmlPath(route), validHtml(route));
  for (const [route, html] of Object.entries(options.htmlOverrides || {})) files.set(htmlPath(route), html);
  const directories = new Set([path.join(fixtureRoot, 'dist'), path.join(fixtureRoot, 'public'), prerenderDir]);
  const writes = [];
  const logs = { log: [], warn: [], error: [] };
  let exitCode = 0;
  let fetchCalls = 0;
  const fixtureFs = {
    existsSync(file) { return files.has(file) || directories.has(file); },
    readFileSync(file, encoding) {
      assert.equal(encoding, 'utf8');
      assert.ok(files.has(file), `Unexpected fixture read: ${file}`);
      return files.get(file);
    },
    mkdirSync(directory) { directories.add(directory); },
    writeFileSync(file, contents) {
      writes.push({ file, contents });
      files.set(file, contents);
    },
  };
  const context = vm.createContext({
    __dirname: scriptsDir,
    console: Object.fromEntries(Object.keys(logs).map(level => [level, (...args) => logs[level].push(args.map(String).join(' '))])),
    process: { env: { SHOPIFY_STOREFRONT_TOKEN: 'fixture-token-not-a-credential' }, exit(code) { exitCode = code; } },
    require(name) {
      if (name === 'fs') return fixtureFs;
      if (name === 'path') return path;
      if (name === './storefront-catalog.cjs') return require('../scripts/storefront-catalog.cjs');
      if (name === './product-retirement-20260908.json') {
        return { retained: baselineHandles.slice(0, 149).map(handle => ({ handle })), retired: (options.retiredHandles || []).map(handle => ({ handle })) };
      }
      if (name === '../src/config/emptyCatalogRoutes.json') return options.emptyCatalogRoutes || [];
      if (name === '../src/lib/manualGoneRoutes.cjs') return { GONE_ROUTES: new Set(options.manualGoneRoutes || []) };
      if (name === '../src/data/reversiblyArchivedProductHandles.json') return options.reversibleArchives || [];
      if (name === '../src/data/legacyGoneProductHandles.json') return options.legacyGoneHandles || [];
      throw new Error(`Unexpected module dependency: ${name}`);
    },
    async fetch(url, request) {
      fetchCalls += 1;
      assert.equal(url, 'https://lovable-project-zlh0w.myshopify.com/api/2025-10/graphql.json');
      assert.equal(request.method, 'POST');
      return {
        ok: true,
        async json() {
          return { data: { products: {
            pageInfo: { hasNextPage: false, endCursor: null },
            edges: responseHandles.map(handle => ({ node: { handle, title: handle, updatedAt: '2026-10-01T00:00:00Z', productType: 'Fixture', images: { edges: [] } } })),
          } } };
        },
      };
    },
  });
  await vm.runInContext(source, context, { filename: generatorPath, timeout: 2000 });
  return {
    exitCode, fetchCalls, logs, writes, inventoryBytes,
    inventoryAfter: files.get(inventoryPath),
    productSitemap: files.get(path.join(fixtureRoot, 'dist/sitemap-products.xml')),
    collectionSitemap: files.get(path.join(fixtureRoot, 'dist/sitemap-collections.xml')),
    publicCollectionSitemap: files.get(path.join(fixtureRoot, 'public/sitemap-collections.xml')),
    inventoryWrites: writes.filter(write => write.file === inventoryPath),
  };
}

test('missing approved products plus enough growth preserve baseline bytes without restoring products', async () => {
  const missing = baselineHandles[0];
  const result = await runGenerator({ responseHandles: [...baselineHandles.slice(1), 'new-product-a', 'new-product-b'] });
  assert.equal(result.exitCode, 0);
  assert.equal(result.fetchCalls, 1);
  assert.equal(result.inventoryWrites.length, 0, 'Missing approved products must prevent automatic baseline refresh');
  assert.equal(result.inventoryAfter, result.inventoryBytes);
  assert.ok(!result.productSitemap.includes(`/${missing}</loc>`));
  assert.ok(result.productSitemap.includes('/new-product-a</loc>'));
  assert.ok(result.logs.warn.some(message => message.includes('approved inventory refresh deferred')));
  assert.ok(result.logs.warn.every(message => !message.includes('likely Storefront')));
});

test('healthy validated growth refreshes the complete approved inventory', async () => {
  const result = await runGenerator({ responseHandles: [...baselineHandles, 'new-product-a'] });
  assert.equal(result.exitCode, 0);
  assert.equal(result.inventoryWrites.length, 1);
  const refreshed = JSON.parse(result.inventoryAfter);
  assert.equal(refreshed.urlCount, staticPaths.length + baselineHandles.length + 1);
  for (const route of JSON.parse(result.inventoryBytes).paths) assert.ok(refreshed.paths.includes(route));
  assert.ok(refreshed.paths.includes('/product/new-product-a'));
});

test('no-growth generation leaves the approved inventory unchanged', async () => {
  const result = await runGenerator();
  assert.equal(result.exitCode, 0);
  assert.equal(result.inventoryWrites.length, 0);
  assert.equal(result.inventoryAfter, result.inventoryBytes);
  assert.ok(result.productSitemap.includes('/approved-product-0</loc>'));
});

test('an approved-route validation failure performs no writes', async () => {
  const route = productPath(baselineHandles[0]);
  const result = await runGenerator({
    responseHandles: [...baselineHandles, 'new-product-a'],
    htmlOverrides: { [route]: `<link rel="canonical" href="https://luxemia.shop${route}"><meta name="robots" content="noindex,follow">` },
  });
  assert.equal(result.exitCode, 1);
  assert.deepEqual(result.writes, []);
  assert.equal(result.inventoryAfter, result.inventoryBytes);
  assert.ok(result.logs.error.some(message => message.includes('indexable robots directive')));
});

test('intentional retirement already reconciled out of the baseline does not block healthy growth', async () => {
  const retired = baselineHandles[0];
  const active = baselineHandles.slice(1);
  const result = await runGenerator({ approvedHandles: active, responseHandles: [...active, 'new-product-a'], retiredHandles: [retired] });
  assert.equal(result.exitCode, 0);
  assert.equal(result.inventoryWrites.length, 1);
  assert.ok(!JSON.parse(result.inventoryAfter).paths.includes(productPath(retired)));
  assert.ok(!result.productSitemap.includes(`/${retired}</loc>`));
  assert.equal(result.logs.warn.length, 0);
});

test('new product without a prerender is safely deferred without blocking the build', async () => {
  const result = await runGenerator({ responseHandles: [...baselineHandles, 'pending-new-product'], missingPrerenders: ['/product/pending-new-product'] });
  assert.equal(result.exitCode, 0);
  assert.equal(result.inventoryAfter, result.inventoryBytes);
  assert.equal(result.inventoryWrites.length, 0);
  assert.ok(!result.productSitemap.includes('/pending-new-product</loc>'));
  assert.ok(result.logs.log.some(message => message.includes('not yet safe to index')));
});

test('missing non-product path also preserves baseline during product growth', async () => {
  const result = await runGenerator({ responseHandles: [...baselineHandles, 'new-product-a'], emptyCatalogRoutes: ['/about'] });
  assert.equal(result.exitCode, 0);
  assert.equal(result.inventoryWrites.length, 0, 'Missing approved non-product paths must prevent automatic baseline refresh');
  assert.equal(result.inventoryAfter, result.inventoryBytes);
  assert.ok(result.logs.warn.some(message => message.includes('/about') && message.includes('cause requires review')));
});

test('existing total-count floor warns and preserves the approved inventory without refreshing it', async () => {
  const result = await runGenerator({ responseHandles: baselineHandles.slice(1) });
  assert.equal(result.exitCode, 0);
  assert.equal(result.inventoryWrites.length, 0);
  assert.equal(result.inventoryAfter, result.inventoryBytes);
  assert.ok(result.logs.warn.some(message => message.includes('shrank below the approved inventory floor')));
  assert.ok(result.logs.warn.some(message => message.includes('approved inventory refresh deferred')));
});

const restoredCollectionRoutes = [
  '/collections/wedding-sarees',
  '/collections/designer-sarees',
  '/collections/mehendi-outfits',
  '/collections/eid-outfits',
  '/collections/haldi-outfits',
  '/collections/silk-sarees',
];

test('restored active collections appear once in sitemaps while intentional exclusions stay out', async () => {
  const emptyCatalogRoutes = require('../src/config/emptyCatalogRoutes.json');
  const redirects = require('../vercel.json').redirects;
  for (const route of restoredCollectionRoutes) {
    assert.ok(!emptyCatalogRoutes.includes(route), route);
    assert.ok(!redirects.some(entry => entry.source === route), route);
  }
  assert.ok(emptyCatalogRoutes.includes('/collections/mirror-work-lehengas'), 'Mirror work remains intentionally excluded');
  assert.ok(emptyCatalogRoutes.includes('/collections/customizable-indian-outfits'), 'Customizable outfits remains intentionally excluded');
  const approvedStaticPaths = staticPaths.filter(path => !emptyCatalogRoutes.includes(path));
  const result = await runGenerator({ emptyCatalogRoutes, redirects, approvedStaticPaths });
  assert.equal(result.exitCode, 0);
  for (const route of restoredCollectionRoutes) {
    const loc = `<loc>https://luxemia.shop${route}</loc>`;
    assert.equal(result.collectionSitemap.split(loc).length - 1, 1, route);
    assert.ok(!result.productSitemap.includes(loc), route);
  }
  assert.equal(result.publicCollectionSitemap, result.collectionSitemap);
  for (const excluded of emptyCatalogRoutes) {
    assert.ok(!result.collectionSitemap.includes(`<loc>https://luxemia.shop${excluded}</loc>`), excluded);
  }
  const collectionUrls = [...result.collectionSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(collectionUrls.length, new Set(collectionUrls).size);
  assert.equal(result.inventoryAfter, result.inventoryBytes, 'Collection inclusion must not rewrite the product inventory');
});

test('every restored collection must pass built-route validation before any sitemap is written', async () => {
  for (const route of restoredCollectionRoutes) {
    const cases = [
      [{ missingPrerenders: [route] }, /prerender manifest/],
      [{ redirects: [{ source: route, destination: '/sarees', statusCode: 301 }] }, /redirected URL/],
      [{ htmlOverrides: { [route]: validHtml('/sarees') } }, /self-canonical/],
      
    ];
    for (const [options, expectedError] of cases) {
      const result = await runGenerator(options);
      assert.equal(result.exitCode, 1, JSON.stringify(options));
      assert.deepEqual(result.writes, []);
      assert.ok(result.logs.error.some(message => expectedError.test(message)), result.logs.error.join('\n'));
    }
const noindexResult = await runGenerator({ htmlOverrides: { [route]: validHtml(route).replace('index,follow', 'noindex,follow') } });
assert.equal(noindexResult.exitCode, 0, route);
assert.ok(!noindexResult.collectionSitemap.includes(`<loc>https://luxemia.shop${route}</loc>`), route);
assert.ok(noindexResult.logs.warn.some(message => message === `[sitemap] WARNING: Excluding noindex route: Sitemap route must have one indexable robots directive: ${route} (found noindex,follow)`), noindexResult.logs.warn.join('\n'));
  }
});

test('declared collection route inventory is either in the sitemap or explicitly excluded', async () => {
  const ts = require('typescript');
  function staticArray(relativePath, name) {
    const file = path.resolve(__dirname, '..', relativePath);
    const ast = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const declaration = ast.statements.filter(ts.isVariableStatement)
      .flatMap(statement => Array.from(statement.declarationList.declarations))
      .find(entry => entry.name.getText(ast) === name);
    assert.ok(declaration && ts.isArrayLiteralExpression(declaration.initializer), `Review route inventory parser: ${name}`);
    return declaration.initializer.elements;
  }
  const declarations = staticArray('scripts/prerender.js', 'routes')
    .filter(ts.isObjectLiteralExpression).map(route => {
      const value = name => route.properties.find(property => ts.isPropertyAssignment(property)
        && property.name.getText() === name)?.initializer;
      const routePath = value('path');
      assert.ok(routePath && ts.isStringLiteral(routePath), 'Every literal prerender route must have a literal path');
      return { path: routePath.text, noindex: [value('noIndex'), value('noIndexFollow')].some(value => value?.kind === ts.SyntaxKind.TrueKeyword) };
    }).filter(route => route.path.startsWith('/collections/'));
  declarations.push(...Object.values(reviewedCollections).map(config => ({ path: `/collections/${config.handle}`, noindex: false })));
  const byPath = new Map(declarations.map(route => [route.path, route]));
  const generatedRoutes = staticArray('scripts/generate-routes.cjs', 'STATIC_ROUTES')
    .filter(ts.isStringLiteral).map(route => route.text).filter(route => route.startsWith('/collections/'));
  assert.ok(generatedRoutes.length >= 20, 'Review the complete declared collection inventory');
  const redirects = require('../vercel.json').redirects;
  const redirectSources = new Set(redirects.map(entry => entry.source));
  const emptyCatalogRoutes = require('../src/config/emptyCatalogRoutes.json');
  for (const route of generatedRoutes) assert.ok(byPath.has(route) || redirectSources.has(route), `Missing collection prerender: ${route}`);
  const allDeclaredRoutes = [...new Set([...generatedRoutes, ...byPath.keys()])];
  const expected = allDeclaredRoutes.filter(route => !redirectSources.has(route)
    && !emptyCatalogRoutes.includes(route) && !byPath.get(route)?.noindex).sort();
  for (const route of expected) assert.ok(generatedRoutes.includes(route), `Active collection missing from generated route manifest: ${route}`);
  const result = await runGenerator({ emptyCatalogRoutes, redirects,
    approvedStaticPaths: staticPaths.filter(route => !emptyCatalogRoutes.includes(route)) });
  assert.equal(result.exitCode, 0);
  const actual = [...result.collectionSitemap.matchAll(/<loc>https:\/\/luxemia\.shop(\/collections\/[^<]+)<\/loc>/g)]
    .map(match => match[1]).sort();
  assert.deepEqual(actual, expected, 'Active canonical collections need sitemap coverage; exclusions need explicit route intent');
});

test('collection indexing regression checks gate every build before sitemap publication', () => {
  const scripts = require('../package.json').scripts;
  assert.equal(scripts['test:collection-indexing'], 'node --test tests/emptyCollectionNavigation.test.mjs tests/sitemapInventoryPreservation.test.cjs');
  const steps = scripts.build.split(' && ');
  const gate = steps.indexOf('npm run test:collection-indexing');
  assert.ok(gate > steps.indexOf('node scripts/finalize-built-approved-seo.cjs'));
  assert.ok(gate < steps.indexOf('node scripts/generate-sitemap.cjs'));
  assert.ok(gate < steps.indexOf('node scripts/submit-indexnow.cjs'));
  assert.equal(steps.filter(step => step === 'npm run test:collection-indexing').length, 1);
});

test('reviewed collection becoming empty leaves sitemap without lowering product preservation', async () => {
  const route = '/collections/organza-lehengas';
  const emptyHtml = `<link rel="canonical" href="https://luxemia.shop${route}"><meta name="robots" content="noindex,follow"><script>window.__INITIAL_DATA__ = {"category":"collection:organza-lehengas","products":[]};</script>`;
  const result = await runGenerator({ htmlOverrides: { [route]: emptyHtml } });
  assert.equal(result.exitCode, 0, result.logs.error.join('\n'));
  assert.ok(!result.collectionSitemap.includes(`https://luxemia.shop${route}</loc>`));
  assert.equal(result.inventoryAfter, result.inventoryBytes, 'Keep approved product baseline and collection history intact');
  const missingProduct = await runGenerator({ htmlOverrides: { [route]: emptyHtml }, responseHandles: baselineHandles.slice(1) });
  assert.equal(missingProduct.exitCode, 0, missingProduct.logs.error.join(''));
  assert.equal(missingProduct.inventoryWrites.length, 0); assert.equal(missingProduct.inventoryAfter, missingProduct.inventoryBytes); assert.ok(missingProduct.logs.warn.some(message => message.includes('/product/' + baselineHandles[0]) && message.includes('approved inventory refresh deferred'))); const belowFloor = await runGenerator({ htmlOverrides: { [route]: emptyHtml }, responseHandles: baselineHandles.slice(0, 10) }); assert.equal(belowFloor.exitCode, 1, 'Dropping below 140 sanity floor must exit 1'); assert.equal(belowFloor.writes.length, 0); assert.ok(belowFloor.logs.error.some(message => /^\[sitemap\] Fatal error: Error: Generated sitemap fell below live sanity floor of 140 URLs \(generated=\d+\)\.$/.test(message)));
});

test('new reviewed routes cannot silently disappear with invalid or missing prerender payloads', async () => {
  for (const route of Object.keys(reviewedCollections).map(handle => `/collections/${handle}`)) {
    const result = await runGenerator({ htmlOverrides: { [route]: '<p>broken build</p>' }, responseHandles: [...baselineHandles, 'extra-a', 'extra-b'] });
    assert.equal(result.exitCode, 1);
    assert.equal(result.writes.length, 0);
    assert.ok(result.logs.error.some(message => message.includes(`Invalid reviewed collection prerender: ${route}`)));
  }
});

test('empty reviewed sitemap exception requires its actual self-canonical, not a navigation link', async () => {
  const route = '/collections/organza-lehengas';
  const html = `<link href="https://luxemia.shop/lehengas" rel="canonical"><meta name="robots" content="noindex,follow"><a href="https://luxemia.shop${route}">Collection</a><script>window.__INITIAL_DATA__ = {"category":"collection:organza-lehengas","products":[]};</script>`;
  const result = await runGenerator({ htmlOverrides: { [route]: html }, responseHandles: [...baselineHandles, 'extra-a'] });
  assert.equal(result.exitCode, 1);
  assert.equal(result.writes.length, 0);
  assert.ok(result.logs.error.some(message => message.includes(`Invalid reviewed collection prerender: ${route}`)));
});

test('new trailing-hyphen handles are not enrolled even with self-canonical prerender files', async () => {
  const result = await runGenerator({ responseHandles: [...baselineHandles, 'new-product-'] });
  assert.equal(result.exitCode, 0);
  assert.ok(!result.productSitemap.includes('/new-product-</loc>'));
  assert.ok(result.logs.log.some(message => message.includes('Noncanonical product path')));
});

test('middleware-retired and reversible products cannot enter a sitemap even if Shopify and prerender still list them', async () => {
  const retired = 'retired-example';
  const archived = 'archived-example';
  const result = await runGenerator({ responseHandles: [...baselineHandles, retired, archived], manualGoneRoutes: [`/product/${retired}`], reversibleArchives: [archived] });
  assert.equal(result.exitCode, 0);
  assert.ok(!result.productSitemap.includes(`/product/${retired}</loc>`));
  assert.ok(!result.productSitemap.includes(`/product/${archived}</loc>`));
  assert.ok(result.logs.log.some(message => message.includes('exact redirect source')));
});


test('new query-string, fragment and slash product handles never enter generated page sitemaps', async () => {
  for (const suffix of ['?variant=100', '#size', '/']) {
    const polluted = `new-sitemap-fixture${suffix}`;
    const result = await runGenerator({ responseHandles: [...baselineHandles, polluted] });
    assert.equal(result.exitCode, 0, suffix);
    assert.ok(!result.productSitemap.includes(`/product/${polluted}</loc>`));
    assert.ok(result.logs.log.some(message => message.includes('Noncanonical product path')));
    for (const [, loc] of result.productSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      assert.doesNotMatch(loc, /[?#]/);
      assert.ok(!loc.endsWith('/'));
    }
  }
});
