#!/usr/bin/env node
/*
 * Fail fast when a retired-product lifecycle is unsafe.
 *
 * A deleted product must have one of two deliberate outcomes:
 *   1. A verified one-to-one product 301 in middleware.ts, or
 *   2. Inclusion in legacyGoneProductHandles.json (or the reversible archive
 *      list) for a confirmed-retired 301 to the closest live parent collection
 *      in middleware product routing.
 *
 * The validator also compares the last built product manifest with Shopify's
 * current catalog. A formerly live product that disappears without either
 * disposition stops the release before middleware can ship an unresolved 404.
 */
const fs = require('fs');
const path = require('path');
const { fetchCompleteStorefrontCatalog } = require('./storefront-catalog.cjs');

const root = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const fail = (label, values) => {
  if (values.length === 0) return;
  throw new Error(`${label}: ${values.slice(0, 20).join(', ')}${values.length > 20 ? ` (+${values.length - 20} more)` : ''}`);
};

const SHOPIFY_STOREFRONT_URL = 'https://lovable-project-zlh0w.myshopify.com/api/2025-10/graphql.json';
const SHOPIFY_STOREFRONT_TOKEN = process.env.SHOPIFY_STOREFRONT_TOKEN || '';
const PRODUCT_HANDLES_QUERY = `
  query ProductHandles($first: Int!, $after: String) {
    products(first: $first, after: $after, sortKey: UPDATED_AT, reverse: true) {
      pageInfo { hasNextPage endCursor }
      edges { node { handle availableForSale } }
    }
  }
`;

function parseProductRedirects(source) {
  const block = source.match(/const PRODUCT_301_REDIRECTS:\s*Record<string, string>\s*=\s*\{([\s\S]*?)\n\};/);
  if (!block) throw new Error('PRODUCT_301_REDIRECTS block was not found in middleware.ts.');
  const redirects = {};
  const re = /['"]([^'"]+)['"]\s*:\s*['"]([^'"]+)['"]/g;
  let match;
  while ((match = re.exec(block[1]))) redirects[match[1]] = match[2];
  return redirects;
}

function parsePriorPrerenderProductPaths(source) {
  const block = source.match(/PRERENDERED_PRODUCT_HANDLES:\s*Set<string>\s*=\s*new Set\(\[([\s\S]*?)\]\);/);
  if (!block) throw new Error('PRERENDERED_PRODUCT_HANDLES block was not found in src/lib/prerenderManifest.ts.');
  return new Set([...block[1].matchAll(/['"]([^'"]+)['"]/g)].map((match) => `/product/${match[1]}`));
}

async function fetchCurrentProductPaths() {
  if (!SHOPIFY_STOREFRONT_TOKEN) {
    throw new Error('SHOPIFY_STOREFRONT_TOKEN is required for the product lifecycle release gate');
  }
  const products = await fetchCompleteStorefrontCatalog({
    url: SHOPIFY_STOREFRONT_URL,
    token: SHOPIFY_STOREFRONT_TOKEN,
    query: PRODUCT_HANDLES_QUERY,
    fetchImpl: globalThis.fetch,
  });
  const paths = new Set(products.map(product => `/product/${product.handle}`));
  const sellablePaths = new Set(
    products.filter(product => product.availableForSale === true).map(product => `/product/${product.handle}`),
  );
  return { paths, sellablePaths };
}

async function main() {
  const inventory = JSON.parse(read('scripts/approved-sitemap-inventory.json'));
  const activeProductPaths = new Set((inventory.paths || []).filter((value) => value.startsWith('/product/')));
  const retiredProductPaths = new Set(
    JSON.parse(read('src/data/legacyGoneProductHandles.json')).map((handle) => `/product/${handle}`)
  );
  const archivedProductPaths = new Set(JSON.parse(read('src/data/reversiblyArchivedProductHandles.json')).map(handle => `/product/${handle}`));
  const emptyCatalogRoutes = new Set(JSON.parse(read('src/config/emptyCatalogRoutes.json')));
  const redirects = parseProductRedirects(read('middleware.ts'));
  const redirectSources = Object.keys(redirects);
  const redirectTargets = Object.values(redirects);
  const priorPrerenderProductPaths = parsePriorPrerenderProductPaths(read('src/lib/prerenderManifest.ts'));
  const {
    paths: currentShopifyProductPaths,
    sellablePaths: currentSellableShopifyProductPaths,
  } = await fetchCurrentProductPaths();

  fail('Active sitemap product URL is also marked retired', [...activeProductPaths].filter((value) => retiredProductPaths.has(value)));
  fail('Retired product URL still appears in the approved sitemap inventory', [...retiredProductPaths].filter((value) => activeProductPaths.has(value)));
  fail('Product 301 source still appears in the approved sitemap inventory', redirectSources.filter((value) => activeProductPaths.has(value)));
  fail('Product 301 destination is a retired or archived product', redirectTargets.filter((value) => retiredProductPaths.has(value) || archivedProductPaths.has(value)));
  fail('Product 301 destination is itself a redirect source', redirectTargets.filter((value) => redirectSources.includes(value)));
  fail('Product 301 destination is an empty catalog collection', redirectTargets.filter((value) => emptyCatalogRoutes.has(value)));
  fail('Product 301 contains a non-product source', redirectSources.filter((value) => !value.startsWith('/product/')));
  fail('Product 301 destination is not an active product or a known evergreen route', redirectTargets.filter((value) => value.startsWith('/product/') && !activeProductPaths.has(value)));
  fail(
    'Sellable Storefront product is incorrectly marked retired',
    [...currentSellableShopifyProductPaths].filter((value) => retiredProductPaths.has(value))
  );

  fail('Archived product remains in approved inventory', [...archivedProductPaths].filter(p => activeProductPaths.has(p)));
  fail('Archived product remains published in Storefront', [...archivedProductPaths].filter(p => currentShopifyProductPaths.has(p)));
  fail('Reversible archive is incorrectly permanently retired', [...archivedProductPaths].filter(p => retiredProductPaths.has(p)));

  const missingPriorProducts = [...priorPrerenderProductPaths].filter((pathname) =>
    !currentShopifyProductPaths.has(pathname) &&
    !retiredProductPaths.has(pathname) &&
    !archivedProductPaths.has(pathname) &&
    !redirects[pathname]
  );
  fail('Previously deployed product disappeared from Shopify without a verified one-to-one 301, a confirmed-retired collection redirect disposition, or a reversible archive disposition', missingPriorProducts);

  console.log(
    `[retirement-lifecycle] OK — ${retiredProductPaths.size} retired routes, ` +
    `${redirectSources.length} verified one-to-one redirects, ${activeProductPaths.size} active sitemap products, ` +
    `and ${priorPrerenderProductPaths.size} previously deployed product routes reconciled with ` +
    `${currentShopifyProductPaths.size} current Shopify products (${currentSellableShopifyProductPaths.size} sellable).`
  );
}

main().catch((error) => {
  console.error(`[retirement-lifecycle] ${error.message}`);
  process.exitCode = 1;
});
