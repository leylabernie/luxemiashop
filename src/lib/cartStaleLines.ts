/**
 * Defensive stale-bag recovery.
 *
 * A persisted bag can reference a product/variant that Shopify no longer
 * has (deleted handle, or a variant replaced by a later CSV import). Sending
 * that bag to cartCreate fails permanently, so a naive retry loop can never
 * succeed. This helper identifies only *confirmed* stale lines:
 *
 * - direct verification by stable variant GID confirms the variant itself
 *   is gone, or
 * - (when no verifier is supplied) the bag's variant ID is absent from a
 *   complete variant list whose product ID matches the saved product ID.
 *
 * A handle miss alone never proves deletion: renaming a Shopify product
 * preserves its ProductVariant IDs, so a saved bag with the old handle can
 * still be purchasable — and the old handle may since have been reused by
 * a different product whose variant list says nothing about the saved
 * variant. Absent variants therefore require GID verification whenever a
 * verifier is available; a verified line is kept and its saved handle
 * refreshed to the product's current handle. An
 * `unavailable` lookup — or an inconclusive verification — is never treated
 * as stale, so nothing is pruned on a transient outage. A variant that is
 * present but currently `availableForSale: false` is also kept: availability
 * may be handled by checkout's own quantity/option checks, and some legacy
 * variants are intentionally present-but-unavailable while a checkout
 * migration maps them to a current variant.
 *
 * Distinct-handle lookups always start together rather than one round trip
 * after another.
 */

export interface CartStaleLineLike {
  variantId: string;
  product: { node: { handle: string; id?: string } };
}

export type CartHandleLookupResult =
  | { status: 'found'; variantIds: string[]; variantsTruncated?: boolean; productId?: string }
  | { status: 'not_found' }
  | { status: 'unavailable' };

export type CartHandleLookup = (handle: string) => Promise<CartHandleLookupResult>;

export type CartVariantLookupResult =
  | { status: 'found'; productHandle?: string; productId?: string }
  | { status: 'not_found' }
  | { status: 'unavailable' };

export type CartVariantLookup = (variantId: string) => Promise<CartVariantLookupResult>;

const variantStillExists = (variantId: string, variantIds: string[]): boolean => (
  variantIds.includes(variantId)
  // Older persisted lines may hold the bare numeric variant suffix.
  || variantIds.some((current) => current.endsWith(`/${variantId}`))
);

const withRefreshedHandle = <T extends CartStaleLineLike>(item: T, handle: string): T => (
  item.product.node.handle === handle
    ? item
    : {
      ...item,
      product: {
        ...item.product,
        node: { ...item.product.node, handle },
      },
    }
);

/**
 * Returns the bag with confirmed-stale lines removed (plus any dependent
 * service lines belonging to a removed garment), and the removed lines.
 * Surviving lines whose product was renamed keep their variant IDs and get
 * the product's current handle in the returned items.
 */
export async function removeConfirmedStaleCartLines<T extends CartStaleLineLike>(
  items: T[],
  lookup: CartHandleLookup,
  isDependentService: (candidate: T, removedGarment: T) => boolean,
  verifyVariant?: CartVariantLookup,
  options?: { verifyVariantsOnly?: boolean },
): Promise<{ items: T[]; removed: T[] }> {
  const lookups = new Map<string, Promise<CartHandleLookupResult>>();
  const lookupHandle = (handle: string) => {
    if (!lookups.has(handle)) {
      let started: Promise<CartHandleLookupResult>;
      try {
        started = lookup(handle);
      } catch {
        started = Promise.resolve({ status: 'unavailable' as const });
      }
      lookups.set(
        handle,
        Promise.resolve(started).catch((): CartHandleLookupResult => ({ status: 'unavailable' })),
      );
    }
    return lookups.get(handle)!;
  };

  // Start every distinct-handle lookup together before awaiting any result.
  // Variant-only mode (used by checkout preflight with one batched nodes
  // request) skips full-product handle lookups entirely.
  const handleResults = new Map<string, CartHandleLookupResult>();
  if (!options?.verifyVariantsOnly) {
    const distinctHandles = [...new Set(items.map((item) => item.product.node.handle))];
    const handleEntries = await Promise.all(
      distinctHandles.map(async (handle) => [handle, await lookupHandle(handle)] as const),
    );
    for (const [handle, result] of handleEntries) handleResults.set(handle, result);
  }

  const verifySavedVariant = async (item: T): Promise<CartVariantLookupResult> => {
    if (!verifyVariant) return { status: 'unavailable' };
    try {
      return await verifyVariant(item.variantId);
    } catch {
      return { status: 'unavailable' };
    }
  };

  const decisions = await Promise.all(items.map(async (item) => {
    if (options?.verifyVariantsOnly) {
      const verification = await verifySavedVariant(item);
      if (verification.status === 'not_found') return { item, stale: true };
      return {
        item: verification.status === 'found' && verification.productHandle
          ? withRefreshedHandle(item, verification.productHandle)
          : item,
        stale: false,
      };
    }

    const result = handleResults.get(item.product.node.handle) ?? { status: 'unavailable' as const };

    if (result.status === 'unavailable') {
      return { item, stale: false };
    }

    if (result.status === 'found') {
      if (variantStillExists(item.variantId, result.variantIds)) {
        return { item, stale: false };
      }
      // The saved variant is absent from this page. That alone is not
      // proof of deletion: the page may be truncated at 100, or the handle
      // may have been reused by a different product after a rename (its
      // complete variant list describes the replacement, not the saved
      // product). Verify the stable variant GID whenever a verifier is
      // available; only a confirmed GID miss prunes. Without a verifier,
      // fall back to the complete-list shortcut solely when the live and
      // saved product IDs match.
      if (verifyVariant) {
        const verification = await verifySavedVariant(item);
        if (verification.status === 'not_found') return { item, stale: true };
        return {
          item: verification.status === 'found' && verification.productHandle
            ? withRefreshedHandle(item, verification.productHandle)
            : item,
          stale: false,
        };
      }
      const productMatches = Boolean(
        result.productId && item.product.node.id && result.productId === item.product.node.id,
      );
      return { item, stale: !result.variantsTruncated && productMatches };
    }

    // Handle miss: the saved handle is gone, but the product may merely
    // have been renamed (variant IDs survive renames). Verify the stable
    // variant GID before allowing any removal.
    const verification = await verifySavedVariant(item);
    if (verification.status === 'not_found') return { item, stale: true };
    return {
      item: verification.status === 'found' && verification.productHandle
        ? withRefreshedHandle(item, verification.productHandle)
        : item,
      stale: false,
    };
  }));

  const refreshedItems = decisions.map((decision) => decision.item);
  const staleIndexes = new Set<number>();
  decisions.forEach((decision, index) => {
    if (decision.stale) staleIndexes.add(index);
  });

  if (staleIndexes.size === 0) return { items: refreshedItems, removed: [] };

  const removedGarments = refreshedItems.filter((item, index) => staleIndexes.has(index));
  refreshedItems.forEach((item, index) => {
    if (!staleIndexes.has(index) && removedGarments.some((garment) => isDependentService(item, garment))) {
      staleIndexes.add(index);
    }
  });

  return {
    items: refreshedItems.filter((item, index) => !staleIndexes.has(index)),
    removed: refreshedItems.filter((item, index) => staleIndexes.has(index)),
  };
}
