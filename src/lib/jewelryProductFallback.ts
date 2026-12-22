import { jewelryProducts, type JewelryProduct } from '@/data/jewelryProducts';
import type { ShopifyProduct } from '@/lib/shopify';

/**
 * Client-side adapter for locally catalogued jewelry.
 *
 * These pieces are not synced to Shopify (see src/middleware/jewelryFallback.ts),
 * so the edge middleware serves them (200) from local data while a Storefront
 * lookup returns `product: null`. The React product page needs the same local
 * resolution before it may classify a handle as dead — otherwise a live
 * jewelry page would redirect to /jewelry as soon as React mounts.
 *
 * The adapter mirrors the handle derivation in src/middleware/jewelryFallback.ts
 * exactly, and uses the luxemia-preview GID prefix so ProductInfo treats the
 * listing as preview-only (WhatsApp order summary) rather than sending a fake
 * variant ID to Shopify checkout.
 */
const PREVIEW_PRODUCT_GID_PREFIX = 'gid://luxemia-preview/Product/';
const PREVIEW_VARIANT_GID_PREFIX = 'gid://luxemia-preview/ProductVariant/';

export function jewelryHandleFromName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function toShopifyProductNode(item: JewelryProduct, handle: string): ShopifyProduct['node'] {
  const price = String(item.price);
  const compareAt = item.originalPrice ? String(item.originalPrice) : price;
  return {
    id: `${PREVIEW_PRODUCT_GID_PREFIX}${item.id}`,
    title: item.name,
    createdAt: '',
    publishedAt: '',
    description: item.description,
    descriptionHtml: `<p>${escapeHtml(item.description)}</p>`,
    handle,
    vendor: 'LuxeMia',
    // ProductDetail/ProductTabs classify jewelry from productType; the
    // finer source category (Necklaces, Bangles, ...) is kept in tags.
    productType: 'Jewelry',
    _originalProductType: 'Jewelry',
    tags: ['jewelry', `jewelry-category:${item.category}`],
    availableForSale: true,
    materialMetafield: { value: item.material },
    colorMetafield: { value: null },
    seo: { title: item.name, description: item.description },
    metadata: { material: item.material },
    priceRange: { minVariantPrice: { amount: price, currencyCode: 'USD' } },
    compareAtPriceRange: {
      minVariantPrice: { amount: compareAt, currencyCode: 'USD' },
      maxVariantPrice: { amount: compareAt, currencyCode: 'USD' },
    },
    images: { edges: [{ node: { url: item.image, altText: item.name } }] },
    variants: {
      edges: [{
        node: {
          id: `${PREVIEW_VARIANT_GID_PREFIX}${item.id}`,
          title: 'Default Title',
          sku: item.id,
          barcode: null,
          price: { amount: price, currencyCode: 'USD' },
          compareAtPrice: item.originalPrice
            ? { amount: compareAt, currencyCode: 'USD' }
            : null,
          availableForSale: true,
          selectedOptions: [{ name: 'Title', value: 'Default Title' }],
        },
      }],
    },
    options: [{ name: 'Title', values: ['Default Title'] }],
  };
}

const JEWELRY_BY_HANDLE = new Map<string, ShopifyProduct['node']>(
  jewelryProducts.map((item) => {
    const handle = jewelryHandleFromName(item.name);
    return [handle, toShopifyProductNode(item, handle)];
  }),
);

/** Local jewelry product in Shopify shape, or null when the handle is not catalogued locally. */
export function getLocalJewelryProductByHandle(handle: string): ShopifyProduct['node'] | null {
  return JEWELRY_BY_HANDLE.get(handle) ?? null;
}
