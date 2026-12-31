#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const middlewarePath = path.join(root, 'middleware.ts');
const robotsPath = path.join(root, 'public', 'robots.txt');
const productHookPath = path.join(root, 'src', 'hooks', 'useShopifyProducts.ts');
const productSingleHookPath = path.join(root, 'src', 'hooks', 'useShopifyProduct.ts');
const shopifyClientPath = path.join(root, 'src', 'lib', 'shopify.ts');
const productDetailPath = path.join(root, 'src', 'pages', 'ProductDetail.tsx');
const prerenderPath = path.join(root, 'scripts', 'prerender.js');
const shopifyProxyPath = path.join(root, 'src', 'middleware', 'shopifyProxy.ts');

const middleware = fs.readFileSync(middlewarePath, 'utf8');
const robots = fs.readFileSync(robotsPath, 'utf8');
const productHook = fs.readFileSync(productHookPath, 'utf8');
const prerender = fs.readFileSync(prerenderPath, 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const shopifyProxy = fs.readFileSync(shopifyProxyPath, 'utf8');
const productDetail = fs.readFileSync(productDetailPath, 'utf8');
const productSingleHook = fs.readFileSync(productSingleHookPath, 'utf8');
const shopifyClient = fs.readFileSync(shopifyClientPath, 'utf8');

const failures = [];
const requireText = (source, needle, label) => {
  if (!source.includes(needle)) failures.push(`Missing ${label}: ${needle}`);
};

requireText(middleware, 'INDEXATION_NOISE_PARAMS', 'query-noise parameter registry');
requireText(middleware, 'withCanonicalQuerySignals', 'HTTP query canonicalization helper');
requireText(middleware, "headers.set('Link'", 'HTTP Link canonical header');
requireText(middleware, "headers.set('X-Robots-Tag', 'noindex, follow')", 'facet noindex directive');
requireText(middleware, "rel=\"canonical\"", 'clean canonical relation');

requireText(shopifyProxy, "{ status: 'found'; product: ShopifyProduct }", 'found Shopify lookup result');
requireText(shopifyProxy, "{ status: 'not_found' }", 'definitive Shopify not-found result');
requireText(shopifyProxy, "{ status: 'unavailable' }", 'transient Shopify unavailable result');
requireText(shopifyProxy, "{ status: 'unavailable' }\n>", 'unavailable cache exclusion');
requireText(shopifyProxy, 'function isShopifyProduct(value: unknown): value is ShopifyProduct', 'Shopify product shape guard');
requireText(shopifyProxy, 'Array.isArray(value)', 'Shopify product array rejection');
requireText(shopifyProxy, 'Array.isArray(product.images?.edges)', 'Shopify image-edge validation');
requireText(shopifyProxy, 'Array.isArray(product.variants?.edges)', 'Shopify variant-edge validation');
requireText(shopifyProxy, 'Array.isArray(product.options)', 'Shopify options validation');
requireText(shopifyProxy, 'if (!response.ok)', 'Shopify HTTP error handling');
requireText(shopifyProxy, 'payload?.errors !== undefined', 'Shopify GraphQL error handling');
requireText(shopifyProxy, 'if (initialProduct === null)', 'definitive Shopify not-found classification');
requireText(shopifyProxy, "status: 'found'", 'complete Shopify product classification');
requireText(shopifyProxy, 'collectRemainingVariantPages(initialProduct.variants', 'complete nested variant lookup before caching');
requireText(middleware, "productLookup.status === 'found'", 'found-product middleware branch');
requireText(middleware, "productLookup.status === 'unavailable'", 'unavailable-product middleware branch');

if (shopifyProxy.includes('Promise<ShopifyProduct | null>')) {
  failures.push('The Shopify proxy still exposes null as an ambiguous lookup result.');
}

const cacheWrites = shopifyProxy.match(/productCache\.set\(/g)?.length || 0;
if (cacheWrites !== 2) {
  failures.push(`Expected separate not-found and complete-product cache writes, found ${cacheWrites}.`);
}
if (/productCache\.set\([^)]*status:\s*'unavailable'/s.test(shopifyProxy)) {
  failures.push('Transient unavailable lookups must never be cached as authoritative product results.');
}

const unavailableReturns = shopifyProxy.match(/return \{ status: 'unavailable' \};/g)?.length || 0;
if (unavailableReturns < 4) {
  failures.push('HTTP, GraphQL, malformed-payload, and thrown Shopify failures must all return unavailable.');
}

const unavailableHelper = middleware.match(
  /function returnShopifyUnavailable\(\): Response \{([\s\S]*?)\n\}/,
)?.[1] || '';
requireText(unavailableHelper, 'status: 503', 'Shopify unavailable 503 status');
requireText(unavailableHelper, "'Cache-Control': 'no-store'", 'Shopify unavailable no-store directive');
requireText(unavailableHelper, "'Retry-After': '60'", 'Shopify unavailable retry guidance');

// Confirmed-retired products 301 to the closest live parent collection, but
// only after live Shopify + local catalogs confirm absence (product routing
// below). Exact one-to-one PRODUCT_301_REDIRECTS keep precedence and run
// before product routing; unclassified definitive misses keep a real 404.
const product301BranchIndex = middleware.indexOf('if (PRODUCT_301_REDIRECTS[pathname]) {');
const productRouteStart = middleware.indexOf(
  "if (pathname.startsWith('/product/')) {\n    const handle = pathname.replace('/product/', '');",
);
const productRouteEnd = middleware.indexOf('// Preserve SEO equity for legacy size-guide URLs', productRouteStart);
const productRoute = productRouteStart >= 0 && productRouteEnd > productRouteStart
  ? middleware.slice(productRouteStart, productRouteEnd)
  : '';
const classificationIndex = productRoute.indexOf('const isConfirmedRetiredHandle =');
const prerenderGateIndex = productRoute.indexOf('if (!isConfirmedRetiredHandle && PRERENDERED_PRODUCT_HANDLES.has(handle))');
const lookupIndex = productRoute.indexOf('const productLookup = await fetchProductByHandle(handle);');
const foundIndex = productRoute.indexOf("productLookup.status === 'found'", lookupIndex);
const jewelryIndex = productRoute.indexOf('getJewelryProductByHandle(handle)', foundIndex);
const bridalIndex = productRoute.indexOf('getBridalVol3ProductByHandle(handle)', jewelryIndex);
const unavailableIndex = productRoute.indexOf("productLookup.status === 'unavailable'", bridalIndex);
const unavailableResponseIndex = productRoute.indexOf('return returnShopifyUnavailable();', unavailableIndex);
const retiredRedirectIndex = productRoute.indexOf('suggestLiveCollectionForRetiredPath(pathname).href', unavailableResponseIndex);
const retired301Index = productRoute.indexOf('return Response.redirect(retiredTarget.toString(), 301);', retiredRedirectIndex);
const final410Index = productRoute.indexOf('return return410(pathname);', retired301Index);
if (!(product301BranchIndex >= 0 && productRouteStart > product301BranchIndex)) {
  failures.push('Exact PRODUCT_301_REDIRECTS replacements must run before generic product routing.');
}
if (!(
  classificationIndex >= 0
  && classificationIndex < prerenderGateIndex
  && prerenderGateIndex < lookupIndex
)) {
  failures.push('Confirmed-retired classification must run before the prerender shortcut (stale prerenders never serve retired handles) and before the live Shopify lookup.');
}
if (!(
  lookupIndex >= 0
  && lookupIndex < foundIndex
  && foundIndex < jewelryIndex
  && jewelryIndex < bridalIndex
  && bridalIndex < unavailableIndex
  && unavailableIndex < unavailableResponseIndex
  && unavailableResponseIndex < retiredRedirectIndex
  && retiredRedirectIndex < retired301Index
  && retired301Index < final410Index
)) {
  failures.push('Product routing must serve found/local (jewelry/Bridal) products, return 503 for upstream failure, 301 only confirmed-retired definitive misses to a live parent collection, and reserve a real 404 for unclassified definitive misses.');
}
requireText(middleware, "if (!pathname.startsWith('/product/') && GONE_ROUTES.has(pathname))", '410 handling reserved for retired non-product URLs');
if (middleware.includes("isReversiblyArchivedProduct(pathname.slice('/product/'.length)))")) {
  failures.push('Reversible archives must not short-circuit to 404 before live confirmation; classify them inside product routing.');
}
if (productRoute.includes('deadProductRedirectTarget') || productDetail.includes('<Navigate')) {
  failures.push('Blanket keyword redirects are forbidden: only the confirmed-retired classification inside product routing may 301 a definitive miss to a live parent collection; unclassified misses stay real 404s.');
}
// The client retains typed lookup states for the unavailable UI. It must not
// turn a missing variant or an unverified handle into a permanent navigation.
requireText(productDetail, "shopifyLookupStatus === 'unavailable'", 'client unavailable lookup UI');
requireText(productSingleHook, 'fetchProductLookupByHandle', 'client typed product lookup');
requireText(productSingleHook, "setStatus('unavailable')", 'client unavailable lookup status');
requireText(productSingleHook, 'getLocalJewelryProductByHandle', 'client local jewelry fallback resolution');
requireText(productSingleHook, "'reversible_archive'", 'client reversible-archive status');
requireText(shopifyClient, "return { status: 'unavailable' }", 'client fetcher unavailable classification');
requireText(shopifyClient, "return { status: 'not_found' }", 'client fetcher confirmed-not-found classification');

const requiredNoiseParameters = [
  'sort_by',
  'sort',
  'filter',
  'grid',
  'q',
  'sub',
  'color',
  'fabric',
  'size',
  'price_min',
  'price_max',
  'price',
  'work',
  'style',
  'occasion',
  'availability',
  'gender',
];

for (const parameter of requiredNoiseParameters) {
  requireText(middleware, `'${parameter}'`, `indexation-noise parameter ${parameter}`);
}

const registryMatch = middleware.match(
  /const INDEXATION_NOISE_PARAMS[^=]*=\s*new Set(?:<string>)?\(\[([\s\S]*?)\]\);/,
);
if (!registryMatch) {
  failures.push('Could not parse INDEXATION_NOISE_PARAMS.');
} else if (/['"]variant['"]/.test(registryMatch[1])) {
  failures.push('variant must remain canonical-only; do not noindex or robots-block Merchant/product variant landing URLs.');
}

const queryDisallows = robots
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => /^Disallow:/i.test(line) && line.includes('?'));
if (queryDisallows.length > 0) {
  failures.push(
    `robots.txt blocks public query URLs before crawlers can read canonical/noindex signals: ${queryDisallows.join(', ')}`,
  );
}

requireText(robots, '?variant=', 'variant crawl/canonical safeguard comment');
requireText(robots, 'Sitemap: https://luxemia.shop/sitemap.xml', 'authoritative sitemap declaration');

requireText(prerender, 'const MAX_COLLECTION_PRODUCTS = 50;', 'bounded first-paint collection payload');
requireText(prerender, 'getPrerenderProductLimit(route.path, MAX_COLLECTION_PRODUCTS)', 'route-specific compact HTML payload cap');
requireText(prerender, 'getPrerenderOverflowLinkLimit(route.path)', 'bounded duplicate overflow product links');
requireText(packageJson.scripts.build, 'validate-prerender-payload-size.cjs', 'hard 150 KiB prerender budget check');
requireText(prerender, 'generateApprovedProductDirectoryHtml', 'complete product directory generator');
requireText(prerender, 'aria-label="Complete product directory"', 'crawlable complete product directory');

const firstPaintIndex = productHook.indexOf('if (initial) applyProducts(initial);');
const fullCatalogIndex = productHook.indexOf('getAllProducts(storefrontQuery,', firstPaintIndex);
const fullCatalogApplyIndex = productHook.indexOf('.then((complete) => applyProducts(complete))', fullCatalogIndex);
if (firstPaintIndex < 0 || fullCatalogIndex < firstPaintIndex || fullCatalogApplyIndex < fullCatalogIndex) {
  failures.push('Category hydration must paint prerendered products before fetching and applying the complete catalog.');
}
requireText(productHook, 'data.path !== window.location.pathname', 'route-scoped hydration payload guard');
requireText(productHook, 'let cancelled = false;', 'unmounted-request cancellation guard');
requireText(productHook, 'Unable to refresh the Shopify catalog', 'non-blocking background refresh fallback');

if (failures.length > 0) {
  console.error('Indexation recovery validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  'Indexation recovery validation passed: public query duplicates expose clean canonicals, transient Shopify failures stay 503 (never redirect), unclassified misses remain real 404s while explicit replacements/410s/archives keep priority, product variant query URLs remain crawlable with clean canonicals, oversized category prerenders are capped, the first 50 collection products paint immediately, the full catalog refreshes after hydration, and the complete crawlable product directory remains available.',
);
