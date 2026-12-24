const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('esbuild');
const plan = require('../scripts/product-age-archive-20261026.json');
const ownerArchive = require('../scripts/product-owner-archive-20261028.json');
const ownerArchive2 = require('../scripts/product-owner-archive-20261118.json');
const latestArchive = require('../scripts/product-age-archive-20261109.json');
const latestIds = new Set(latestArchive.archived.map(p => p.id));
const ownerIds = new Set(ownerArchive.archived.map(p => p.id));
const ownerIds2 = new Set(ownerArchive2.archived.map(p => p.id));
const archived = require('../src/data/reversiblyArchivedProductHandles.json');
const { isReversiblyArchivedProduct } = require('../src/lib/reversibleProductArchive.cjs');
const baseline = require('../scripts/product-retirement-20260908.json');
const root = path.resolve(__dirname, '..');
test('fixed authorized age batch is exact, reversible, and preserves current merchandise and service', () => {
  assert.equal(plan.archived.length, 147);
  assert.equal(new Set(plan.archived.map(p => p.id)).size, 147);
  assert.equal(plan.retainedProductIds.length, 332);
  const inventory=require('../scripts/approved-sitemap-inventory.json');
  assert.ok(inventory.urlCount >= baseline.retained.length);
  for(const p of baseline.retained) assert.ok(inventory.paths.includes(`/product/${p.handle}`));
  for (const id of plan.retainedProductIds.filter(id => !ownerIds.has(id) && !latestIds.has(id) && !ownerIds2.has(id))) assert.ok(baseline.retained.some(p => p.id === id));
  assert.equal(plan.ageRule.strictlyBefore, '2026-09-21T14:34:56Z');
  for (const p of plan.archived) {
    assert.ok(p.createdAt < plan.ageRule.strictlyBefore);
    assert.notEqual(p.id, plan.preservedServiceId);
    assert.ok(isReversiblyArchivedProduct(p.handle));
  }
  assert.deepEqual(new Set(archived), new Set(baseline.reversiblyArchived.map(p => p.handle)));
  for (const p of latestArchive.archived) assert.ok(archived.includes(p.handle) || latestArchive.existingPermanentHandlesPreserved.includes(p.handle));
  assert.equal(isReversiblyArchivedProduct('luxemia-tailoring-saree-finishing-add-ons'), false);
  assert.equal(isReversiblyArchivedProduct('unrelated-new-product'), false);
  assert.equal(baseline.retired.length, 1300);
  assert.equal(baseline.reversiblyArchived.length, 342);
});
test('real middleware confirms archive absence against live lookup (never stale prerender) then 301s to a live collection and retains unrelated response paths', async () => {
  let lookups = 0;
  const output = await build({entryPoints:[path.join(root,'middleware.ts')],bundle:true,write:false,format:'cjs',platform:'node',packages:'external',plugins:[{
    name:'archive-fixtures', setup(b) {
      b.onResolve({filter:/^(?:@vercel\/functions|\.\/src\/lib\/(?:prerenderManifest|autoRoutes|goneRoutes)\.js|\.\/src\/middleware\/(?:shopifyProxy|htmlGenerator)\.js)$/}, a => ({path:a.path,namespace:'fixture'}));
      b.onLoad({filter:/.*/,namespace:'fixture'}, ({path:p}) => ({loader:'js',contents:
        p==='@vercel/functions' ? 'export const rewrite = u => new Response(null,{headers:{"x-rewrite":u.toString()}});export const next=()=>new Response(null);' :
        p.endsWith('prerenderManifest.js') ? `export const PRERENDERED_PRODUCT_HANDLES=new Set(${JSON.stringify([...archived,'retained-fixture'])});` :
        p.endsWith('autoRoutes.js') ? 'export const PRERENDERED_ROUTES=new Set();' :
        p.endsWith('goneRoutes.js') ? 'export const GONE_PRODUCT_HANDLES=new Set(["permanently-retired-fixture"]);' :
        p.endsWith('htmlGenerator.js') ? 'export const return404=()=>new Response("Not found",{status:404,headers:{"X-Robots-Tag":"noindex, follow"}});export const generateProductHtml=()=>"unexpected";' :
        'export const fetchProductByHandle=async()=>{archiveLookup();return {status:"not_found"};};'
      }));
    }
  }]});
  const m={exports:{}};new Function('require','module','exports','archiveLookup',output.outputFiles[0].text)(require,m,m.exports,()=>lookups++);
  const evergreenTargets = new Set(['/collections/anarkali-suits','/collections/bridal-lehengas','/collections/sharara-suits','/indowestern','/jewelry','/kids','/lehengas','/menswear','/new-arrivals','/sarees','/suits']);
  for(const handle of archived) for(const suffix of ['', '?variant=123&utm_source=dot_qa']) {
    const r=await m.exports.default(new Request(`https://luxemia.shop/product/${handle}${suffix}`));
    assert.equal(r.status,301,handle);
    const location=new URL(r.headers.get('location'));
    assert.ok(evergreenTargets.has(location.pathname),`${handle} -> ${location.pathname}`);
    assert.doesNotMatch(await r.text(),/ProductGroup|InStock|Add to cart/);
  }
  assert.equal(lookups,archived.length*2);
  const originalFetch = globalThis.fetch;
  let retained;
  try {
    globalThis.fetch = async () => new Response('<html><head><link rel="canonical" href="https://luxemia.shop/product/retained-fixture"><script data-prerender-schema></script></head><body><main>Retained</main></body></html>');
    retained = await m.exports.default(new Request('https://luxemia.shop/product/retained-fixture'));
  } finally { globalThis.fetch = originalFetch; }
  assert.equal(retained.status, 200);
  assert.match(await retained.text(), /Retained/);
  const permanent=await m.exports.default(new Request('https://luxemia.shop/product/permanently-retired-fixture'));
  assert.equal(permanent.status,301);
  assert.equal(new URL(permanent.headers.get('location')).pathname,'/new-arrivals');
  assert.equal(lookups,archived.length*2+1);
});
test('checked-in shopping links and public exports contain no exact archived paths', () => {
  for (const file of ['src/data/blogPosts.ts','src/data/seoGrowthBlogPosts.ts','public/feeds/meta-catalog.csv','public/LUXEMIA-115-PRODUCTS-COLOR-VARIANTS-SEP19.txt','public/LUXEMIA-CATALOG-FIXED.txt','public/LUXEMIA-CATALOG-v2-FIXED.csv']) {
    const text=fs.readFileSync(path.join(root,file),'utf8');
    for (const p of plan.archived) assert.ok(!text.includes(p.handle),`${file}: ${p.handle}`);
  }
});

test('inventory-dependent MTO floor follows the exact archive without changing classification', () => {
  assert.equal(plan.fulfillmentBaseline.minimumProductLevelMadeToOrderProducts, 0);
  assert.deepEqual(plan.fulfillmentBaseline.archivedProductLevelMadeToOrderIds, ['gid://shopify/Product/8959758434475']);
  assert.ok(plan.archived.some(p => p.id === plan.fulfillmentBaseline.archivedProductLevelMadeToOrderIds[0]));
  const source=fs.readFileSync(path.join(root,'scripts/validate-shopify-catalog-hygiene.cjs'),'utf8');
  const vm=require('node:vm');
  const declarations=source.slice(source.indexOf('const MADE_TO_ORDER_TAGS'),source.indexOf('function hasReadyToShipTag'));
  const context=vm.createContext({});vm.runInContext(declarations,context);
  assert.equal(vm.runInContext("isMadeToOrder({tags:['availability:Made to Order']})",context),true);
  assert.equal(vm.runInContext("isMadeToOrder({tags:['custom-made']})",context),true);
  assert.equal(vm.runInContext("isMadeToOrder({tags:['ready to ship'],options:[{name:'Size',values:['Custom']}]})",context),false);
  assert.ok(source.includes('onlyCustomSize && !madeToOrder'));
  assert.ok(source.includes('madeToOrder && hasReadyToShipTag(product)'));
  assert.ok(source.includes('readyToShipProducts + madeToOrderProducts !== purchasableProducts'));
});

test('owner removal batch is exactly nine reversible archives and keeps a 379-product active floor', () => {
  assert.deepEqual(ownerArchive.archived.map(p=>p.handle), [
    'kids-onam-set-maroon','kids-onam-set-orange','kids-onam-set-purple',
    'magenta-velvet-floral-embroidered-suit','pink-silk-botanical-embroidered-palazzo-suit',
    'crepe-paisley-embroidered-suit','maroon-crepe-embroidered-suit-with-floral-trousers',
    'wine-silk-floral-embroidered-sharara-suit','purple-silk-bird-embroidered-sharara-suit',
  ]);
  assert.equal(ownerIds.size,9);
  assert.equal(ownerArchive.minimumExpectedActiveProducts,379);
  assert.equal(baseline.retained.length,220);
  for(const p of ownerArchive.archived) {
    assert.ok(baseline.reversiblyArchived.some(a=>a.id===p.id&&a.handle===p.handle));
    assert.ok(!baseline.retained.some(a=>a.id===p.id));
    assert.ok(!baseline.retired.some(a=>a.id===p.id));
    assert.ok(isReversiblyArchivedProduct(p.handle));
  }
  const source=fs.readFileSync(path.join(root,'scripts/validate-shopify-catalog-hygiene.cjs'),'utf8');
  assert.match(source,/Math\.max\(retirement\.retained\.length,[\s\S]*?minimumExpectedActiveProducts\)/);
  assert.match(source,/if \(missing\.length\) \{/);
  assert.match(source,/Warning: missing retirement\.retained handles=/);
  assert.match(source,/if \(resurfaced\.length\) \{\s*throw new Error\('Retirement catalog mismatch: resurfaced='/);
});

 test('November 9 archive is exact and cannot retire the billing service or reactivate permanent retirements', () => {
  assert.equal(latestArchive.archived.length, 327);
  assert.equal(new Set(latestArchive.archived.map(p => p.id)).size,327);
  assert.equal(latestArchive.minimumExpectedActiveProducts,238);
  assert.equal(latestArchive.merchandiseCount,237);
  for(const p of latestArchive.archived) {
    assert.ok(p.createdAt < latestArchive.ageRule.strictlyBefore);
    assert.notEqual(p.id,latestArchive.preservedServiceId);
    assert.ok(!baseline.retained.some(x=>x.id===p.id));
  }
  const permanent = new Set(baseline.retired.map(p=>p.handle));
  for (const h of latestArchive.existingPermanentHandlesPreserved) assert.ok(permanent.has(h));
 });


test('November 18 owner archive is exact, reversible, absent from retained merchandise, and preserves the service', () => {
  assert.equal(ownerArchive2.userInstructionAt, '2026-11-18T00:00:00Z');
  assert.equal(ownerArchive2.minimumExpectedActiveProducts, 221);
  assert.equal(ownerArchive2.archived.length, 17);
  assert.equal(ownerIds2.size, 17);
  for (const p of ownerArchive2.archived) {
    assert.notEqual(p.id, latestArchive.preservedServiceId);
    assert.ok(baseline.reversiblyArchived.some(a => a.id === p.id && a.handle === p.handle && a.archivedOn === '2026-11-18'));
    assert.ok(!baseline.retained.some(a => a.id === p.id || a.handle === p.handle));
    assert.ok(!baseline.retired.some(a => a.id === p.id || a.handle === p.handle));
    assert.ok(isReversiblyArchivedProduct(p.handle));
  }
});
