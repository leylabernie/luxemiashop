'use strict';

// Keep this module plain JavaScript so the same fail-closed policy can be used
// by edge/browser TypeScript and by the CommonJS build/feed scripts.
const DEFAULT_MAX_VARIANT_PAGES = 100;

function collectionItems(page) {
  if (Array.isArray(page?.edges)) return { key: 'edges', items: page.edges };
  if (Array.isArray(page?.nodes)) return { key: 'nodes', items: page.nodes };
  throw new Error('Shopify returned a malformed variant page');
}

function validatePage(page) {
  const collection = collectionItems(page);
  const info = page?.pageInfo;
  if (!info || typeof info.hasNextPage !== 'boolean'
    || (info.endCursor !== undefined && info.endCursor !== null && typeof info.endCursor !== 'string')
    || (info.hasNextPage && (typeof info.endCursor !== 'string' || !info.endCursor))) {
    throw new Error('Shopify returned incomplete variant pagination metadata');
  }
  return { ...collection, info };
}

function assertUniqueVariantIds(pages) {
  const ids = new Set();
  for (const page of pages) {
    const { key, items } = collectionItems(page);
    for (const item of items) {
      const variant = key === 'edges' ? item?.node : item;
      const id = variant?.id;
      if (typeof id !== 'string' || !id) throw new Error('Shopify returned a variant without a stable ID');
      if (ids.has(id)) throw new Error('Shopify returned a duplicate variant across pages');
      ids.add(id);
    }
  }
}

/**
 * Follow every nested variant cursor before returning a connection.
 * Missing pageInfo, malformed pages, repeated cursors/IDs, and the page cap
 * all reject the whole operation. No partial connection is returned.
 */
async function collectRemainingVariantPages(initial, fetchPage, options = {}) {
  const initialPage = validatePage(initial);
  const maxPages = options.maxPages ?? DEFAULT_MAX_VARIANT_PAGES;
  if (!Number.isInteger(maxPages) || maxPages < 1) throw new Error('Invalid variant page limit');
  if (!initialPage.info.hasNextPage) {
    assertUniqueVariantIds([initial]);
    return {
      ...initial,
      pageInfo: {
        ...initialPage.info,
        hasNextPage: false,
        endCursor: initialPage.info.endCursor ?? null,
      },
    };
  }
  if (typeof fetchPage !== 'function') throw new Error('Variant pagination requires a page fetcher');

  const pages = [initial];
  const visitedCursors = new Set();
  let cursor = initialPage.info.endCursor;
  let pageCount = 0;

  while (true) {
    if (!cursor || visitedCursors.has(cursor)) {
      throw new Error('Shopify returned an invalid or repeated variant pagination cursor');
    }
    if (pageCount >= maxPages) throw new Error(`Shopify exceeded ${maxPages} variant pages`);
    visitedCursors.add(cursor);
    pageCount += 1;

    const page = await fetchPage(cursor);
    const nextPage = validatePage(page);
    if (nextPage.key !== initialPage.key) throw new Error('Shopify changed the variant connection shape between pages');
    pages.push(page);

    if (!nextPage.info.hasNextPage) {
      assertUniqueVariantIds(pages);
      const items = [...collectionItems(initial).items];
      for (const completed of pages.slice(1)) items.push(...collectionItems(completed).items);
      return {
        ...initial,
        [initialPage.key]: items,
        pageInfo: {
          ...initialPage.info,
          ...nextPage.info,
          hasNextPage: false,
          endCursor: nextPage.info.endCursor ?? null,
        },
      };
    }
    cursor = nextPage.info.endCursor;
  }
}

async function collectRemainingNodePages(initial, fetchPage, options = {}) {
  if (!Array.isArray(initial?.nodes)) throw new Error('Shopify returned a malformed variant node page');
  return collectRemainingVariantPages(initial, fetchPage, options);
}

async function completeProductVariants(product, fetchPage, options = {}) {
  if (!product || typeof product.handle !== 'string' || !product.handle) {
    throw new Error('Cannot complete variants without a verified product handle');
  }
  const variants = await collectRemainingVariantPages(product.variants, fetchPage, options);
  return { ...product, variants };
}

module.exports = {
  DEFAULT_MAX_VARIANT_PAGES,
  collectRemainingVariantPages,
  collectRemainingNodePages,
  completeProductVariants,
};
