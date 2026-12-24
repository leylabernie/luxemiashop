'use strict';

const { collectRemainingVariantPages } = require('../src/lib/shopifyVariantPagination.cjs');

// Build artifacts must be based on a complete current Storefront response.
// An API error is not evidence that a product was archived or unpublished.
const SHOPIFY_VARIANT_FIELDS = `
  id
  title
  sku
  barcode
  price { amount currencyCode }
  compareAtPrice { amount currencyCode }
  availableForSale
  image { url altText }
  selectedOptions { name value }
`;

function productVariantsPageQuery(fields = SHOPIFY_VARIANT_FIELDS) {
  return `
    query GetProductVariantsForCatalog($handle: String!, $first: Int!, $after: String!) {
      product(handle: $handle) {
        id handle
        variants(first: $first, after: $after) {
          edges { node { ${fields} } }
          pageInfo { hasNextPage endCursor }
        }
      }
    }
  `;
}

async function fetchCompleteStorefrontCatalog({
  url,
  token,
  query,
  pageSize = 250,
  maxPages = 50,
  fetchImpl = globalThis.fetch,
  variantQuery,
  completeVariants = false,
  variantPageSize = 100,
  maxVariantPages = 100,
}) {
  if (!token) throw new Error('SHOPIFY_STOREFRONT_TOKEN is required for a fresh catalog; refusing fallback product data');
  const products = [];
  const handles = new Set();
  const cursors = new Set();
  let cursor = null;
  let finished = false;
  for (let page = 0; page < maxPages; page++) {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
      body: JSON.stringify({ query, variables: { first: pageSize, after: cursor } }),
    });
    if (!response.ok) throw new Error(`Shopify catalog page ${page + 1} failed: HTTP ${response.status}`);
    const json = await response.json();
    if (json?.errors?.length) throw new Error(`Shopify catalog GraphQL errors: ${JSON.stringify(json.errors)}`);
    const data = json?.data?.products;
    if (!data || !Array.isArray(data.edges) || typeof data.pageInfo?.hasNextPage !== 'boolean') {
      throw new Error('Shopify returned an incomplete catalog response');
    }
    for (const edge of data.edges) {
      const product = edge?.node;
      if (typeof product?.handle !== 'string' || !product.handle || handles.has(product.handle)) {
        throw new Error('Shopify catalog contains a missing or duplicate product handle');
      }
      handles.add(product.handle);
      products.push(product);
    }
    if (!data.pageInfo.hasNextPage) {
      if (!products.length) throw new Error('Shopify returned an empty catalog; refusing fallback product data');
      finished = true;
      break;
    }
    const next = data.pageInfo.endCursor;
    if (typeof next !== 'string' || !next || cursors.has(next)) {
      throw new Error('Shopify catalog pagination did not advance');
    }
    cursors.add(next);
    cursor = next;
  }
  if (!finished) throw new Error(`Shopify catalog exceeded ${maxPages} pages; refusing partial product data`);

  const shouldCompleteVariants = completeVariants || Boolean(variantQuery);
  if (shouldCompleteVariants) {
    for (const product of products) {
      if (!product.variants) throw new Error(`Shopify product ${product.handle} has no variant connection`);
      if (!product.variants.pageInfo) {
        throw new Error(`Shopify product ${product.handle} has incomplete variant pagination metadata`);
      }
      if (product.variants.pageInfo.hasNextPage && !variantQuery) {
        throw new Error(`Shopify product ${product.handle} has truncated variants and no continuation query`);
      }
      const variants = await collectRemainingVariantPages(product.variants, async (after) => {
        if (!variantQuery) throw new Error(`Shopify product ${product.handle} has no variant continuation query`);
        const response = await fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
          body: JSON.stringify({
            query: variantQuery,
            variables: { handle: product.handle, first: variantPageSize, after },
          }),
        });
        if (!response.ok) throw new Error(`Shopify variant page for ${product.handle} failed: HTTP ${response.status}`);
        const json = await response.json();
        if (json?.errors && (!Array.isArray(json.errors) || json.errors.length)) {
          throw new Error(`Shopify variant GraphQL errors for ${product.handle}: ${JSON.stringify(json.errors)}`);
        }
        const nextProduct = json?.data?.product;
        if (!nextProduct || nextProduct.handle !== product.handle
          || (product.id && nextProduct.id !== product.id) || !nextProduct.variants) {
          throw new Error(`Shopify changed the parent product while reading ${product.handle} variants`);
        }
        return nextProduct.variants;
      }, { maxPages: maxVariantPages });
      product.variants = variants;
    }
  } else {
    // A caller that already requested nested pageInfo must not silently accept
    // a known-truncated connection just because no continuation was supplied.
    for (const product of products) {
      if (product.variants?.pageInfo?.hasNextPage) {
        throw new Error(`Shopify product ${product.handle} has truncated variants; refusing partial product data`);
      }
    }
  }
  return products;
}

function retainLiveProductRoutes(routes, productMap) {
  return routes.filter(route => !route.path.startsWith('/product/') || productMap.has(route.path.slice('/product/'.length)));
}

module.exports = {
  fetchCompleteStorefrontCatalog,
  retainLiveProductRoutes,
  productVariantsPageQuery,
  SHOPIFY_VARIANT_FIELDS,
};
