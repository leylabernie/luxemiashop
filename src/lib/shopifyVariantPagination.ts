import {
  collectRemainingVariantPages as collectEdges,
  collectRemainingNodePages as collectNodes,
} from './shopifyVariantPagination.cjs';

export interface ShopifyVariantPageInfo {
  hasNextPage: boolean;
  endCursor?: string | null;
}

export interface ShopifyVariantPage<Edge> {
  edges: Edge[];
  pageInfo?: ShopifyVariantPageInfo;
}

export interface ShopifyVariantNodePage<Edge> {
  nodes: Edge[];
  pageInfo?: ShopifyVariantPageInfo;
}

export interface CompletedShopifyVariantPageInfo {
  hasNextPage: false;
  endCursor: string | null;
}

export type CompleteShopifyVariantPage<Edge> = ShopifyVariantPage<Edge> & {
  pageInfo: CompletedShopifyVariantPageInfo;
};

export type CompleteShopifyVariantNodePage<Edge> = ShopifyVariantNodePage<Edge> & {
  pageInfo: CompletedShopifyVariantPageInfo;
};

/**
 * Follow every variant cursor before a product can be treated as complete.
 * The implementation is shared with the CommonJS build scripts. Missing
 * initial pageInfo is rejected too: a first page is not proof of completeness.
 */
export async function collectRemainingVariantPages<Edge>(
  initial: ShopifyVariantPage<Edge>,
  fetchPage: (after: string) => Promise<ShopifyVariantPage<Edge>>,
  options?: { maxPages?: number },
): Promise<CompleteShopifyVariantPage<Edge>> {
  return collectEdges(initial, fetchPage, options) as Promise<CompleteShopifyVariantPage<Edge>>;
}

/** Node-based Storefront connections use the same strict cursor policy. */
export async function collectRemainingNodePages<Edge>(
  initial: ShopifyVariantNodePage<Edge>,
  fetchPage: (after: string) => Promise<ShopifyVariantNodePage<Edge>>,
  options?: { maxPages?: number },
): Promise<CompleteShopifyVariantNodePage<Edge>> {
  return collectNodes(initial, fetchPage, options) as Promise<CompleteShopifyVariantNodePage<Edge>>;
}
