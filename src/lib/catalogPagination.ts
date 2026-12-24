const DEFAULT_MAX_CATALOG_PAGES = 100;

interface CatalogPage<T> {
  products: T[];
  hasNextPage: boolean;
  endCursor?: string | null;
}

function validateCatalogPage<T>(page: CatalogPage<T>): void {
  if (!page || !Array.isArray(page.products) || typeof page.hasNextPage !== 'boolean'
    || (page.endCursor !== undefined && page.endCursor !== null && typeof page.endCursor !== 'string')) {
    throw new Error('Shopify returned incomplete catalog pagination metadata');
  }
}

// Publish the small first page before waiting for the rest of a catalog.
// Only the resolved return value is complete enough to persist in a cache.
export async function loadCatalogPages<T>(
  requestPage: (first: number, after?: string) => Promise<CatalogPage<T>>,
  onPage?: (products: T[]) => void,
  options?: { maxPages?: number },
): Promise<T[]> {
  const products: T[] = [];
  const maxPages = options?.maxPages ?? DEFAULT_MAX_CATALOG_PAGES;
  if (!Number.isInteger(maxPages) || maxPages < 1) throw new Error('Invalid catalog page limit');

  const visitedCursors = new Set<string>();
  let cursor: string | undefined;
  let pageCount = 0;
  while (true) {
    if (pageCount >= maxPages) throw new Error(`Shopify exceeded ${maxPages} catalog pages`);
    pageCount += 1;

    const page = await requestPage(onPage && !cursor ? 24 : 250, cursor);
    validateCatalogPage(page);
    products.push(...page.products);
    onPage?.([...products]);
    if (!page.hasNextPage) return products;

    const nextCursor = page.endCursor;
    if (!nextCursor || nextCursor === cursor || visitedCursors.has(nextCursor)) {
      throw new Error('Shopify pagination did not advance to a new cursor');
    }
    visitedCursors.add(nextCursor);
    cursor = nextCursor;
  }
}
