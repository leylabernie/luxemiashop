/**
 * Defensive stale-bag recovery.
 *
 * A persisted bag can reference a product/variant that Shopify no longer
 * has (deleted handle, or a variant replaced by a later CSV import). Sending
 * that bag to cartCreate fails permanently, so a naive retry loop can never
 * succeed. This helper identifies only *confirmed* stale lines:
 *
 * - the fresh lookup is `not_found` (Shopify answered, product is gone), or
 * - the product exists but the bag's variant ID is absent from its current
 *   variants.
 *
 * An `unavailable` lookup (request failure) is never treated as stale —
 * nothing is pruned on a transient outage. A variant that is present but
 * currently `availableForSale: false` is also kept: availability may be
 * handled by checkout's own quantity/option checks, and some legacy
 * variants are intentionally present-but-unavailable while a checkout
 * migration maps them to a current variant.
 */

export interface CartStaleLineLike {
  variantId: string;
  product: { node: { handle: string } };
}

export type CartHandleLookupResult =
  | { status: 'found'; variantIds: string[] }
  | { status: 'not_found' }
  | { status: 'unavailable' };

export type CartHandleLookup = (handle: string) => Promise<CartHandleLookupResult>;

const variantStillExists = (variantId: string, variantIds: string[]): boolean => (
  variantIds.includes(variantId)
  // Older persisted lines may hold the bare numeric variant suffix.
  || variantIds.some((current) => current.endsWith(`/${variantId}`))
);

/**
 * Returns the bag with confirmed-stale lines removed (plus any dependent
 * service lines belonging to a removed garment), and the removed lines.
 */
export async function removeConfirmedStaleCartLines<T extends CartStaleLineLike>(
  items: T[],
  lookup: CartHandleLookup,
  isDependentService: (candidate: T, removedGarment: T) => boolean,
): Promise<{ items: T[]; removed: T[] }> {
  const lookups = new Map<string, Promise<CartHandleLookupResult>>();
  const lookupHandle = (handle: string) => {
    if (!lookups.has(handle)) lookups.set(handle, lookup(handle));
    return lookups.get(handle)!;
  };

  const stale = new Set<T>();
  for (const item of items) {
    const handle = item.product.node.handle;
    const result = await lookupHandle(handle);
    if (result.status === 'not_found') {
      stale.add(item);
    } else if (result.status === 'found' && !variantStillExists(item.variantId, result.variantIds)) {
      stale.add(item);
    }
    // 'unavailable' and present-but-unavailable variants are kept.
  }

  if (stale.size === 0) return { items, removed: [] };

  const removedGarments = items.filter((item) => stale.has(item));
  for (const item of items) {
    if (!stale.has(item) && removedGarments.some((garment) => isDependentService(item, garment))) {
      stale.add(item);
    }
  }

  return {
    items: items.filter((item) => !stale.has(item)),
    removed: items.filter((item) => stale.has(item)),
  };
}
