import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { ShopifyProduct, createStorefrontCheckout, fetchProductLookupByHandle, fetchVariantLookupById } from '@/lib/shopify';
import { removeConfirmedStaleCartLines } from '@/lib/cartStaleLines';
import { CheckoutCartChangedError, CheckoutUrlError } from '@/lib/checkoutCartIntegrity';
import { hasUnconfirmedTargetTailoring, isEnquiryOnlyVariant, requiresTailoringEnquiry, TAILORING_ENQUIRY_NOTICE } from '@/lib/tailoringEnquiry';
import { normalizeFulfillmentAttributes } from '@/lib/fulfillmentAttributes';
import { redactMeasurementAttributes, hasPendingMeasurementAttributes } from '@/lib/measurementRequest';
import {
  AnalyticsItem,
  trackAddToCart,
  trackBeginCheckout,
  trackCheckoutHandoffSuccess,
  trackRemoveFromCart,
  trackViewCart,
} from '@/hooks/useAnalytics';
import { trackMarketingAddToCart, trackMarketingInitiateCheckout } from '@/lib/marketingPixels';
import { toast } from 'sonner';
import { isHiddenBillingProductHandle, type ServiceAddOnCode } from '@/lib/serviceAddOns';
import { appendGaLinkerParams } from '../lib/gaLinker';

export interface CartAttribute {
  key: string;
  value: string;
}

export interface CartItem {
  product: ShopifyProduct;
  // Display identity only: do not change Shopify attributes or cart-line equality.
  serviceAddOnCode?: ServiceAddOnCode;
  variantId: string;
  variantTitle: string;
  price: {
    amount: string;
    currencyCode: string;
  };
  quantity: number;
  selectedOptions: Array<{
    name: string;
    value: string;
  }>;
  customAttributes?: CartAttribute[];
}

interface CartStore {
  items: CartItem[];
  cartId: string | null;
  checkoutUrl: string | null;
  isLoading: boolean;
  isCartOpen: boolean;
  checkoutError: string | null;
  /**
   * True after stale-bag recovery pruned lines during checkout preparation.
   * The drawer must not auto-retry with the changed bag: the shopper first
   * reviews the removal message and explicitly retries (or edits the bag).
   */
  checkoutReviewRequired: boolean;

  addItem: (item: CartItem) => void;
  updateQuantity: (variantId: string, quantity: number, customAttributes?: CartAttribute[]) => void;
  removeItem: (variantId: string, customAttributes?: CartAttribute[]) => void;
  clearCart: () => void;
  setCartId: (cartId: string) => void;
  setCheckoutUrl: (url: string) => void;
  setLoading: (loading: boolean) => void;
  openCart: () => void;
  closeCart: () => void;
  trackCartView: () => void;
  createCheckout: (options?: { trackEvents?: boolean }) => Promise<string | null>;
  trackCheckoutClick: (event?: { currentTarget?: { href?: string } | null }) => void;
}

const sameAttributes = (left?: CartAttribute[], right?: CartAttribute[]) => (
  JSON.stringify(normalizeFulfillmentAttributes(left) || []) === JSON.stringify(normalizeFulfillmentAttributes(right) || [])
);

// Multiple tabs can leave old and current automatic-copy versions in storage.
// Collapse only lines with the existing variant/attribute identity, summing all
// quantities once and retaining the first line's product, options and price.
const normalizeCartItems = (items: CartItem[]): CartItem[] => {
  const normalized: CartItem[] = [];
  for (const item of items) {
    const candidate = { ...item, customAttributes: normalizeFulfillmentAttributes(item.customAttributes) };
    const existing = normalized.find(current => current.variantId === candidate.variantId
      && sameAttributes(current.customAttributes, candidate.customAttributes));
    if (existing) existing.quantity += candidate.quantity;
    else normalized.push(candidate);
  }
  return normalized;
};

// Bound stale-bag preflight lookups: expiry reports `unavailable`, which
// preserves the bag instead of blocking checkout indefinitely.
const CHECKOUT_PREFLIGHT_TIMEOUT_MS = 8000;

function checkoutRequestSignature(items: CartItem[]): string {
  return JSON.stringify(items.map(item => ({
    variantId: item.variantId,
    quantity: item.quantity,
    handle: item.product.node.handle,
    price: item.price,
    customAttributes: normalizeFulfillmentAttributes(
      item.customAttributes,
    ) || [],
  })));
}

// Cart attributes also contain free-text fit/color requests and measurements.
// Keep those for fulfillment only; never infer an analytics value from a key
// substring. Both key and value must match a fixed storefront choice, and only
// its fixed label is emitted (including for older locally persisted carts).
const ANALYTICS_TAILORING_CHOICES = [
  { key: 'Stitching Type', value: 'Semi Stitched', label: 'Semi Stitched' },
  { key: 'Stitching Type', value: 'Ready to Wear', label: 'Ready to Wear' },
  { key: 'Stitching Type', value: 'Made to Measure (UDesign)', label: 'Made to Measure (UDesign)' },
  { key: 'Tailoring', value: 'Tailored to order', label: 'Tailored to order' },
  { key: 'Custom Size', value: 'Measurements must be confirmed before production', label: 'Custom Size' },
  { key: 'Made to Order', value: 'Yes — confirmation required', label: 'Made to Order' },
  // Preserve fixed analytics dimensions across automatic-copy migrations.
  { key: 'Tailoring', value: 'Alterations / finishing requested', label: 'Tailored to order' },
  { key: 'Custom Size', value: 'Measurements must be confirmed before alterations', label: 'Custom Size' },
  { key: 'Fit Request', value: 'Confirmation required', label: 'Made to Order' },
] as const;

const getTailoringOption = (item: CartItem) => ANALYTICS_TAILORING_CHOICES
  .find((choice) => item.customAttributes?.some((attribute) => (
    attribute.key === choice.key && attribute.value === choice.value
  )))?.label;

const appliesToProductTitle = (item: CartItem) => item.customAttributes
  ?.find((attribute) => attribute.key === 'Applies To')
  ?.value;

const isServiceLine = (item: CartItem) => isHiddenBillingProductHandle(item.product.node.handle);

// New measurement submissions carry a per-add reference on the garment and
// each paid service. A title alone must not associate two configurations of
// the same garment. Only legacy pairs without a reference retain title linkage.
const isDependentServiceFor = (service: CartItem, garment: CartItem): boolean => {
  if (!isServiceLine(service) || appliesToProductTitle(service) !== garment.product.node.title) return false;
  const serviceReference = service.customAttributes?.find(attribute => attribute.key === 'Configuration reference');
  const garmentReference = garment.customAttributes?.find(attribute => attribute.key === 'Configuration reference');
  if (serviceReference || garmentReference) {
    return Boolean(serviceReference?.value.trim())
      && Boolean(garmentReference?.value.trim())
      && serviceReference?.value === garmentReference?.value;
  }
  return true;
};

const toAnalyticsItem = (item: CartItem, quantity = item.quantity): AnalyticsItem => {
  const serviceLine = isServiceLine(item);
  const serviceVariant = item.variantTitle.replace(/\s*\(\+\$[\d.]+\)\s*$/, '');

  return {
    // A Shopify variant is the purchasable inventory unit. Use it as the GA4 item
    // key, with the product ID retained for parent-product rollups. Service names
    // stay customer-facing even when an older local cart retains a legacy product title.
    id: item.variantId || item.product.node.id,
    name: serviceLine ? 'LuxeMia Saree Services' : item.product.node.title,
    price: Number(item.price.amount),
    quantity,
    currency: item.price.currencyCode,
    category: item.product.node.productType,
    variant: serviceLine
      ? serviceVariant
      : (item.variantTitle !== 'Default Title' ? item.variantTitle : undefined),
    productGroupId: item.product.node.id,
    tailoringOption: getTailoringOption(item),
    occasion: item.product.node.metadata?.occasion?.join(', ') || undefined,
  };
};

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      cartId: null,
      checkoutUrl: null,
      isLoading: false,
      isCartOpen: false,
      checkoutError: null,
      checkoutReviewRequired: false,

      addItem: (item) => {
        if (isEnquiryOnlyVariant(item.product.node.handle, item.variantId, item.selectedOptions)) {
          set({ checkoutError: TAILORING_ENQUIRY_NOTICE, checkoutUrl: null, cartId: null });
          toast.error(TAILORING_ENQUIRY_NOTICE);
          return;
        }
        const items = normalizeCartItems(get().items);
        const normalizedItem = { ...item, customAttributes: normalizeFulfillmentAttributes(item.customAttributes) };
        const existingItem = items.find((current) => (
          current.variantId === item.variantId
          && sameAttributes(current.customAttributes, item.customAttributes)
        ));

        // Fire only after a valid cart action. Variant ID, selected variant, and
        // tailoring option are preserved for item-level GA4 analysis.
        trackAddToCart(toAnalyticsItem(item));
        // Consent-gated Meta/Pinterest/TikTok AddToCart alongside GA4.
        trackMarketingAddToCart(item.variantId, Number(item.price.amount), item.price.currencyCode, item.quantity);

        if (existingItem) {
          set({
            checkoutError: null,
            checkoutReviewRequired: false,
            checkoutUrl: null,
            cartId: null,
            isCartOpen: true,
            items: items.map((current) => (
              current.variantId === item.variantId
              && sameAttributes(current.customAttributes, item.customAttributes)
                ? { ...current, quantity: current.quantity + item.quantity, customAttributes: normalizeFulfillmentAttributes(current.customAttributes) }
                : current
            )),
          });
        } else {
          set({ items: [...items, normalizedItem], checkoutError: null, checkoutReviewRequired: false, checkoutUrl: null, cartId: null, isCartOpen: true });
        }
      },

      updateQuantity: (variantId, quantity, customAttributes) => {
        const current = get().items.find((item) => (
          item.variantId === variantId
          && sameAttributes(item.customAttributes, customAttributes)
        ));
        if (!current) return;

        if (quantity <= 0) {
          get().removeItem(variantId, customAttributes);
          return;
        }

        const quantityDelta = quantity - current.quantity;
        if (quantityDelta > 0) {
          trackAddToCart(toAnalyticsItem(current, quantityDelta));
          // Consent-gated Meta/Pinterest/TikTok AddToCart alongside GA4.
          trackMarketingAddToCart(current.variantId, Number(current.price.amount) * quantityDelta, current.price.currencyCode, quantityDelta);
        } else if (quantityDelta < 0) {
          trackRemoveFromCart(toAnalyticsItem(current, Math.abs(quantityDelta)));
        }

        const shouldSyncServiceQuantities = !isServiceLine(current);

        set({
          checkoutError: null,
          checkoutReviewRequired: false,
          checkoutUrl: null,
          cartId: null,
          items: get().items.map((item) => {
            const isCurrentLine = item.variantId === variantId
              && sameAttributes(item.customAttributes, customAttributes);
            const isDependentService = shouldSyncServiceQuantities
              && isDependentServiceFor(item, current);

            return isCurrentLine || isDependentService
              ? { ...item, quantity, customAttributes: normalizeFulfillmentAttributes(item.customAttributes) }
              : item;
          }),
        });
      },

      removeItem: (variantId, customAttributes) => {
        const itemToRemove = get().items.find((item) => (
          item.variantId === variantId
          && sameAttributes(item.customAttributes, customAttributes)
        ));
        if (!itemToRemove) return;

        const removeDependentServices = !isServiceLine(itemToRemove);
        const linesToRemove = get().items.filter((item) => {
          const isCurrentLine = item.variantId === variantId
            && sameAttributes(item.customAttributes, customAttributes);
          const isDependentService = removeDependentServices
            && isDependentServiceFor(item, itemToRemove);
          return isCurrentLine || isDependentService;
        });

        linesToRemove.forEach((item) => trackRemoveFromCart(toAnalyticsItem(item)));
        set({
          checkoutError: null,
          checkoutReviewRequired: false,
          checkoutUrl: null,
          cartId: null,
          items: get().items.filter((item) => !linesToRemove.includes(item)),
        });
      },

      clearCart: () => {
        set({ items: [], cartId: null, checkoutUrl: null, checkoutError: null, checkoutReviewRequired: false });
      },

      setCartId: (cartId) => set({ cartId }),
      setCheckoutUrl: (checkoutUrl) => set({ checkoutUrl }),
      setLoading: (isLoading) => set({ isLoading }),
      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),
      trackCartView: () => {
        const { items } = get();
        if (items.length === 0) return;
        trackViewCart(
          items.map((item) => toAnalyticsItem(item)),
          items[0]?.price.currencyCode,
        );
      },

      trackCheckoutClick: (event) => {
        const { items, checkoutUrl } = get();
        if (!checkoutUrl || items.length === 0) return;
        const decoratedCheckoutUrl = appendGaLinkerParams(checkoutUrl);
        if (decoratedCheckoutUrl !== checkoutUrl) {
          set({ checkoutUrl: decoratedCheckoutUrl });
        }
        if (event?.currentTarget && typeof event.currentTarget.href === 'string' && event.currentTarget.href) {
          event.currentTarget.href = appendGaLinkerParams(event.currentTarget.href);
        }
        const normalizedItems = normalizeCartItems(items);
        const totalValue = normalizedItems.reduce(
          (sum, item) => sum + Number(item.price.amount) * item.quantity,
          0,
        );
        const analyticsItems = normalizedItems.map((item) => toAnalyticsItem(item));
        trackBeginCheckout(analyticsItems, totalValue, normalizedItems[0]?.price.currencyCode);
        trackCheckoutHandoffSuccess(analyticsItems, totalValue, normalizedItems[0]?.price.currencyCode);
        // Consent-gated Meta/Pinterest/TikTok InitiateCheckout alongside GA4.
        trackMarketingInitiateCheckout(
          totalValue,
          normalizedItems[0]?.price.currencyCode,
          normalizedItems.map((item) => item.variantId),
        );
      },

      createCheckout: async (options) => {
        const { setLoading } = get();
        let items = normalizeCartItems(get().items);
        if (items.length === 0) {
          set({ checkoutUrl: null, cartId: null, checkoutError: null });
          return null;
        }
        if (hasUnconfirmedTargetTailoring(items.map(item => ({ ...item, handle: item.product.node.handle, title: item.product.node.title })))) {
          set({ items, checkoutError: TAILORING_ENQUIRY_NOTICE, checkoutUrl: null, cartId: null, isLoading: false });
          toast.error(TAILORING_ENQUIRY_NOTICE);
          return null;
        }
        if (items.some(item => hasPendingMeasurementAttributes(item.customAttributes))) {
          const message = 'Re-enter your measurement details on the product page before checkout. They are not saved on this device.';
          set({ items, checkoutError: message, checkoutUrl: null, cartId: null, isLoading: false });
          toast.error(message);
          return null;
        }
        if (get().isLoading) return null;

        // Hold the loading lock for the whole attempt (preflight recovery
        // included) so repeated clicks or a second preparation call cannot
        // race past the guard and start a concurrent cartCreate. Any
        // invocation that reaches here is an explicit attempt, so it also
        // acknowledges a previous recovery's review gate; the drawer is
        // responsible for not auto-calling while that gate is set.
        set({ items, isLoading: true, checkoutReviewRequired: false });
        try {
        // Defensive stale-bag recovery: a persisted bag may reference a
        // product/variant Shopify no longer has, which would fail every
        // checkout attempt with the same generic error. Confirm staleness
        // with a fresh typed lookup (never on a transient `unavailable`),
        // prune only confirmed-dead lines plus their dependent services,
        // and stop this attempt so the shopper reviews the repaired bag.
        if (typeof fetchProductLookupByHandle === 'function') {
          const signatureBeforeRecovery = checkoutRequestSignature(items);
          let recovery: Awaited<ReturnType<typeof removeConfirmedStaleCartLines<CartItem>>> | null = null;
          try {
            recovery = await removeConfirmedStaleCartLines(
              items,
              async (handle) => {
                const lookup = await fetchProductLookupByHandle(handle, {
                  allowHiddenBillingProduct: isHiddenBillingProductHandle(handle),
                  fresh: true,
                  timeoutMs: CHECKOUT_PREFLIGHT_TIMEOUT_MS,
                });
                return lookup.status === 'found'
                  ? {
                    status: 'found',
                    variantIds: lookup.product.variants.edges.map((edge) => edge.node.id),
                    variantsTruncated: lookup.variantsTruncated,
                  }
                  : { status: lookup.status };
              },
              isDependentServiceFor,
              async (variantId) => {
                if (typeof fetchVariantLookupById !== 'function') return { status: 'unavailable' as const };
                const verification = await fetchVariantLookupById(variantId, {
                  fresh: true,
                  timeoutMs: CHECKOUT_PREFLIGHT_TIMEOUT_MS,
                });
                return verification.status === 'found'
                  ? { status: 'found' as const, productHandle: verification.productHandle }
                  : { status: verification.status };
              },
            );
          } catch {
            // Recovery is best-effort: an unexpected lookup failure falls
            // through to the normal checkout attempt below.
            recovery = null;
          }
          if (checkoutRequestSignature(normalizeCartItems(get().items)) !== signatureBeforeRecovery) {
            return null;
          }
          if (recovery && recovery.removed.length === 0) {
            // Adopt any refreshed handles (renamed products whose variant
            // GIDs verified) so the rest of this attempt and future bag
            // renders use the product's current handle.
            items = recovery.items;
            set({ items: recovery.items, checkoutUrl: null, cartId: null });
          }
          if (recovery && recovery.removed.length > 0) {
            const garmentTitles = [...new Set(
              recovery.removed
                .filter((item) => !isServiceLine(item))
                .map((item) => item.product.node.title)
                .filter(Boolean),
            )];
            const message = garmentTitles.length > 0
              ? `Some items in your bag are no longer available and were removed: ${garmentTitles.join(', ')}. Please review your bag and try checkout again.`
              : 'A service in your bag is no longer available and was removed. Please review your bag and try checkout again.';
            set({ items: recovery.items, checkoutError: message, checkoutReviewRequired: true, checkoutUrl: null, cartId: null, isLoading: false });
            toast.error(message);
            return null;
          }
        }

        const requestSignature = checkoutRequestSignature(items);
        const totalValue = items.reduce(
          (sum, item) => sum + Number(item.price.amount) * item.quantity,
          0,
        );
        if (options?.trackEvents !== false) {
          trackBeginCheckout(
            items.map((item) => toAnalyticsItem(item)),
            totalValue,
            items[0]?.price.currencyCode,
          );
          // Consent-gated Meta/Pinterest/TikTok InitiateCheckout alongside GA4.
          trackMarketingInitiateCheckout(
            totalValue,
            items[0]?.price.currencyCode,
            items.map((item) => item.variantId),
          );
        }

        set({ items, checkoutUrl: null, cartId: null, isLoading: true, checkoutError: null });
        try {
          const expectedPrices: Record<string, CartItem['price']> = {};
          for (const item of items) {
            const previous = expectedPrices[item.variantId];
            if (previous && (Number(previous.amount) !== Number(item.price.amount) || previous.currencyCode !== item.price.currencyCode)) {
              throw new CheckoutCartChangedError('A selected product price changed. Reload the product page to review its current price before checkout.');
            }
            expectedPrices[item.variantId] = item.price;
          }
          const checkoutUrl = await createStorefrontCheckout(
            items.map((item) => ({
              variantId: item.variantId,
              quantity: item.quantity,
              handle: item.product.node.handle,
              customAttributes: normalizeFulfillmentAttributes(item.customAttributes),
            })),
            undefined,
            expectedPrices,
          );

          if (checkoutRequestSignature(normalizeCartItems(get().items)) !== requestSignature) {
            return null;
          }

          if (checkoutUrl) {
            if (options?.trackEvents !== false) {
              trackCheckoutHandoffSuccess(
                items.map((item) => toAnalyticsItem(item)),
                totalValue,
                items[0]?.price.currencyCode,
              );
            }
            set({ checkoutUrl, checkoutError: null });
            return checkoutUrl;
          }

          console.error('Shopify returned no checkout URL; preserving the cart');
          const message = 'Checkout link was not returned. Your bag is saved — please try again.';
          set({ checkoutError: message, checkoutUrl: null, cartId: null });
          toast.error(message);
          return null;
        } catch (error) {
          if (checkoutRequestSignature(normalizeCartItems(get().items)) !== requestSignature) {
            return null;
          }
          if (error instanceof CheckoutUrlError) {
            set({ checkoutError: error.message, checkoutUrl: null, cartId: null });
            toast.error(error.message);
            return null;
          }
          console.error('Failed to create checkout; preserving the cart');
          const message = error instanceof CheckoutCartChangedError
            ? error.message
            : 'Checkout is temporarily unavailable. Your bag is saved — please try again.';
          set({ checkoutError: message, checkoutUrl: null, cartId: null });
          toast.error(message);
          return null;
        } finally {
          setLoading(false);
        }
        } finally {
          setLoading(false);
        }
      },
    }),
    {
      name: 'shopify-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => {
        // Keep submitted measurements in memory for this checkout only. A
        // reloaded cart retains product/configuration identity, never raw details.
        const items = state.items.map(item => ({
          ...item,
          customAttributes: redactMeasurementAttributes(item.customAttributes),
        }));
        const requiresMeasurementReentry = items.some(item => hasPendingMeasurementAttributes(item.customAttributes));
        return {
          items,
          cartId: requiresMeasurementReentry ? null : state.cartId,
          // Checkout links are prepared for one in-memory cart snapshot only.
          // Never persist a hosted URL that could bypass fresh checks after a reload.
          checkoutUrl: null,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          const serialized = JSON.stringify(state.items) + (state.checkoutUrl || '');
          if (serialized.includes('lovable.app')) {
            state.items = [];
            state.cartId = null;
            state.checkoutUrl = null;
            return;
          }

          // A persisted checkout URL may have been prepared for an older cart,
          // even when this local cart appears unchanged. Rebuild on demand through
          // createCheckout so live inventory, price and cart-integrity checks run.
          state.checkoutUrl = null;

          if (state.items.some(item => hasPendingMeasurementAttributes(item.customAttributes))
            || hasUnconfirmedTargetTailoring(state.items.map(item => ({ ...item, handle: item.product.node.handle, title: item.product.node.title })))) {
            state.cartId = null;
          }

          // Remove legacy implementation details from carts created before the
          // customer-facing service experience was refined. Shopify displays
          // cart attributes in checkout, so only shopper-friendly context may
          // be persisted on service lines.
          state.items = normalizeCartItems(state.items.map((item) => ({
            ...item,
            customAttributes: normalizeFulfillmentAttributes(item.customAttributes?.filter((attribute) => {
              // Retain exact-target legacy linkage until the unconfirmed service is removed.
              if (attribute.key === 'Related Product Handle') return requiresTailoringEnquiry(attribute.value);
              if (!isServiceLine(item) && attribute.key === 'Selected Paid Services') return false;
              return true;
            })),
          })));
        }
      },
    },
  ),
);
