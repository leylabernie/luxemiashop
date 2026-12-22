import { isReversiblyArchivedProduct } from '@/lib/reversibleProductArchive.cjs';
import { useCallback, useEffect, useState } from 'react';
import { fetchProductLookupByHandle, type ShopifyProduct } from '@/lib/shopify';
import { getBridalVol3ProductByHandle } from '@/lib/bridalVol3Products';
import { getLocalJewelryProductByHandle } from '@/lib/jewelryProductFallback';

/**
 * Build-time product pages inject the exact product record as a small, route-
 * scoped payload. It gives direct product visits a usable purchase interface
 * immediately while a live Shopify request refreshes the record in the
 * background. The payload is never reused for a different product route.
 */
declare global {
  interface Window {
    __INITIAL_PRODUCT_DATA__?: {
      handle?: string;
      product?: ShopifyProduct['node'];
    };
  }
}

/**
 * Lookup outcome, distinct from the human-readable `error` string:
 * - `found`: a live Shopify product, a build-time payload, or a local
 *   jewelry/Bridal Vol. 3 fallback is available to render.
 * - `not_found`: Shopify successfully answered `product: null` and no local
 *   fallback exists — the only status a caller may treat as a dead product.
 * - `unavailable`: the Shopify request itself failed; never a dead product.
 * - `reversible_archive`: the handle is an owner-authorized reversible
 *   archive, which keeps its existing 404 behaviour and must not redirect.
 * - `loading`: no outcome yet.
 */
export type ShopifyProductLookupStatus =
  | 'loading'
  | 'found'
  | 'not_found'
  | 'unavailable'
  | 'reversible_archive';

function getInitialProduct(handle: string | undefined): ShopifyProduct['node'] | null {
  if (!handle || isReversiblyArchivedProduct(handle) || typeof window === 'undefined') return null;
  const initial = window.__INITIAL_PRODUCT_DATA__;
  if (!initial?.product || initial.handle !== handle) return null;
  return initial.product;
}

/**
 * Locally catalogued fallbacks, resolved before a handle may be classified
 * as dead. Order mirrors the edge middleware (jewelry, then Bridal Vol. 3);
 * live Shopify still wins when it has the product.
 */
function getLocalFallbackProduct(handle: string): ShopifyProduct['node'] | null {
  return getLocalJewelryProductByHandle(handle) ?? getBridalVol3ProductByHandle(handle);
}

/**
 * useShopifyProduct — renders a route-scoped build-time record immediately
 * when it exists, then refreshes from Shopify. On client-only product visits
 * it retains the normal live-fetch behavior. This avoids a shopper-facing
 * skeleton while a slow Storefront API request is in flight.
 */
export const useShopifyProduct = (
  handle: string | undefined,
  options: { allowHiddenBillingProduct?: boolean } = {},
) => {
  const archived = Boolean(handle && isReversiblyArchivedProduct(handle));
  // Only the route-scoped build-time payload may render before Shopify
  // answers. Local jewelry/Bridal fallbacks are preview data: activating
  // them up front would let shoppers act on stale preview prices for a
  // handle that Shopify later answers with the real product.
  const preloadedProduct = archived ? null : getInitialProduct(handle);
  const [product, setProduct] = useState<ShopifyProduct['node'] | null>(preloadedProduct);
  const [isLoading, setIsLoading] = useState(!preloadedProduct);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<ShopifyProductLookupStatus>(
    archived ? 'reversible_archive' : preloadedProduct ? 'found' : 'loading',
  );
  const [retryNonce, setRetryNonce] = useState(0);
  const retryLookup = useCallback(() => setRetryNonce((nonce) => nonce + 1), []);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let retryCount = 0;
    const MAX_RETRIES = 2;
    const RETRY_DELAYS = [500, 1500];
    const buildInitial = getInitialProduct(handle);
    const localFallback = handle && !archived ? getLocalFallbackProduct(handle) : null;

    const fetchProduct = async () => {
      if (cancelled) return;
      if (!handle) {
        setProduct(null);
        setError('Product not found');
        setStatus('not_found');
        setIsLoading(false);
        return;
      }
      if (archived) {
        setProduct(null);
        setError('Product not found');
        setStatus('reversible_archive');
        setIsLoading(false);
        return;
      }

      // Keep an already-rendered build-time product interactive while the
      // live record refreshes. Local preview fallbacks are deliberately
      // not activated here; they only take over after Shopify answers
      // with a miss or a failure (below).
      if (buildInitial) {
        setProduct(buildInitial);
        setError(null);
        setStatus('found');
        setIsLoading(false);
        if (typeof window !== 'undefined') {
          window.__INITIAL_PRODUCT_DATA__ = undefined;
        }
      } else {
        setProduct(null);
        setIsLoading(true);
        setStatus('loading');
        setError(null);
      }

      let lookupStatus: 'found' | 'not_found' | 'unavailable';
      try {
        const lookup = await fetchProductLookupByHandle(handle, options);
        if (cancelled) return;
        if (lookup.status === 'found') {
          setProduct(lookup.product);
          setError(null);
          setStatus('found');
          setIsLoading(false);
          return;
        }
        lookupStatus = lookup.status;
      } catch (err) {
        if (cancelled) return;
        console.error('Error fetching Shopify product:', err);
        lookupStatus = 'unavailable';
      }

      // A valid build-time Shopify record remains usable through a failed
      // refresh (`unavailable`) and must stay ahead of any local preview
      // fallback: it carries real variant IDs and prices, unlike the
      // preview product. A confirmed miss (`not_found`) is different —
      // the snapshot is stale proof of nothing, so fall through to local
      // fallbacks and then to not-found handling so dead-product
      // redirects can run.
      if (buildInitial && lookupStatus === 'unavailable') {
        setProduct(buildInitial);
        setError(null);
        setStatus('found');
        setIsLoading(false);
        return;
      }

      // Only now — after a confirmed miss or a failed lookup — may a local
      // jewelry/Bridal fallback activate, mirroring the edge middleware
      // during a Shopify outage instead of pre-answering the lookup.
      const fallback = localFallback ?? getLocalFallbackProduct(handle);
      if (fallback) {
        setProduct(fallback);
        setError(null);
        setStatus('found');
        setIsLoading(false);
        return;
      }

      if (lookupStatus === 'not_found') {
        setProduct(null);
        setError('Product not found');
        setStatus('not_found');
        setIsLoading(false);
        return;
      }

      // Transient Shopify failure: retry, then surface a load error. This
      // path must never be reported as `not_found`.
      if (retryCount < MAX_RETRIES) {
        const delay = RETRY_DELAYS[retryCount];
        retryCount++;
        setIsLoading(true);
        retryTimer = setTimeout(() => {
          retryTimer = undefined;
          if (!cancelled) void fetchProduct();
        }, delay);
        return;
      }

      setProduct(null);
      setError('Failed to load product. Please refresh the page.');
      setStatus('unavailable');
      setIsLoading(false);
    };

    void fetchProduct();

    return () => {
      cancelled = true;
      if (retryTimer !== undefined) clearTimeout(retryTimer);
    };
  }, [handle, archived, options.allowHiddenBillingProduct, retryNonce]);

  return { product, isLoading, error, status, retryLookup };
};
