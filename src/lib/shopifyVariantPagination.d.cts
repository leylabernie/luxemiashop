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

export declare const DEFAULT_MAX_VARIANT_PAGES: number;

export declare function collectRemainingVariantPages<Edge>(
  initial: ShopifyVariantPage<Edge>,
  fetchPage: (after: string) => Promise<ShopifyVariantPage<Edge>>,
  options?: { maxPages?: number },
): Promise<CompleteShopifyVariantPage<Edge>>;

export declare function collectRemainingNodePages<Edge>(
  initial: ShopifyVariantNodePage<Edge>,
  fetchPage: (after: string) => Promise<ShopifyVariantNodePage<Edge>>,
  options?: { maxPages?: number },
): Promise<CompleteShopifyVariantNodePage<Edge>>;

export declare function completeProductVariants<Product extends { handle: string; variants: ShopifyVariantPage<unknown> }>(
  product: Product,
  fetchPage: (after: string) => Promise<ShopifyVariantPage<unknown>>,
  options?: { maxPages?: number },
): Promise<Product & { variants: CompleteShopifyVariantPage<unknown> }>;
