import { normalizeMensCheckoutLines } from './mensSharedStock';
import { hasUnconfirmedTargetTailoring, TAILORING_ENQUIRY_NOTICE } from './tailoringEnquiry';
import { toast } from 'sonner';
import { loadCatalogPages } from './catalogPagination';
import { assertCheckoutCartMatches, assertCheckoutCartPrices, CheckoutCartChangedError, CheckoutUrlError, isCacheableStorefrontOperation } from './checkoutCartIntegrity';

import { isHiddenBillingProductHandle } from './serviceAddOns';
import { appendGaLinkerParams } from './gaLinker';
import { normalizeLegacyReturnCopy } from './returnPolicyCopy';
import { compareArrivalsNewestFirst } from './catalogCategories.mjs';
import { collectRemainingVariantPages } from './shopifyVariantPagination';

// Shopify API Configuration
const SHOPIFY_API_VERSION = '2025-10';
const SHOPIFY_STORE_PERMANENT_DOMAIN = 'lovable-project-zlh0w.myshopify.com';
const SHOPIFY_LEGACY_MYSHOPIFY_DOMAIN = 'luxemiashop.myshopify.com';
const SHOPIFY_BRANDED_CHECKOUT_DOMAIN = 'checkout.luxemia.shop';
const SHOPIFY_CHECKOUT_RETURN_URL = 'https://luxemia.shop/order-confirmation';
const SHOPIFY_CHECKOUT_CHANNEL = 'online_store';
const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;
const SHOPIFY_STOREFRONT_TOKEN = import.meta.env.VITE_SHOPIFY_STOREFRONT_TOKEN || '';

// Only these exact domains are verified Shopify checkout destinations.
const VERIFIED_CHECKOUT_HOSTS = new Set([SHOPIFY_STORE_PERMANENT_DOMAIN, SHOPIFY_BRANDED_CHECKOUT_DOMAIN]);
const LEGACY_CHECKOUT_HOSTS = new Set([
  SHOPIFY_LEGACY_MYSHOPIFY_DOMAIN, 'luxemia.shop', 'www.luxemia.shop', 'luxemiashop.lovable.app',
]);

export type CheckoutUrlValidationCode = 'empty_url' | 'invalid_url' | 'non_https' | 'disallowed_authority' | 'unallowed_host' | 'invalid_path';
export type CheckoutUrlValidationResult = { ok: true; url: string } | { ok: false; code: CheckoutUrlValidationCode };

/** The optional override applies only to legacy or permanent-host fallback links. */
export function resolveShopifyCheckoutHost(configuredHost?: string | null): string {
  return configuredHost?.trim().toLowerCase() === SHOPIFY_BRANDED_CHECKOUT_DOMAIN
    ? SHOPIFY_BRANDED_CHECKOUT_DOMAIN : SHOPIFY_STORE_PERMANENT_DOMAIN;
}

function safeCheckoutPath(pathname: string): boolean {
  if (!pathname.startsWith('/') || pathname.startsWith('//') || pathname.includes('\\')) return false;
  const normalized = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const segments = normalized.slice(1).split('/');
  for (const segment of segments) {
    try {
      const decoded = decodeURIComponent(segment);
      // Reject percent as well, so a second decode cannot introduce traversal or slashes.
      if (!decoded || decoded === '.' || decoded === '..' || /[\\/%]/.test(decoded) || [...decoded].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return false;
    } catch {
      return false;
    }
  }
  const localeOffset = segments.length > 3 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0]) ? 1 : 0;
  const route = segments.slice(localeOffset);
  return (route.length === 3 && route[0] === 'cart' && route[1] === 'c')
    || (route.length >= 3 && route.length <= 5 && route[0] === 'checkouts' && ['c', 'cn', 'co', 'do'].includes(route[1]))
    || (localeOffset === 0 && segments.length === 3 && /^\d+$/.test(segments[0]) && segments[1] === 'checkouts');
}

/** Validate before redirecting; never log the returned URL or cart key. */
export function validateShopifyCheckoutUrl(rawCheckoutUrl: string, configuredHost?: string | null): CheckoutUrlValidationResult {
  if (typeof rawCheckoutUrl !== 'string' || !rawCheckoutUrl.trim()) return { ok: false, code: 'empty_url' };
  const candidate = rawCheckoutUrl.trim();
  const fallbackHost = resolveShopifyCheckoutHost(configuredHost);
  let parsed: URL;
  let targetHost: string;
  let rawPath: string;

  if (candidate.startsWith('/')) {
    if (!/^\/(?![\\/])/.test(candidate)) return { ok: false, code: 'invalid_url' };
    rawPath = candidate.split(/[?#]/, 1)[0];
    // Relative fallback is intentionally limited to the existing cart route.
    if (!/^\/cart\/c\//.test(rawPath)) return { ok: false, code: 'invalid_path' };
    try { parsed = new URL(candidate, `https://${fallbackHost}`); } catch { return { ok: false, code: 'invalid_url' }; }
    targetHost = fallbackHost;
  } else {
    try { parsed = new URL(candidate); } catch { return { ok: false, code: 'invalid_url' }; }
    if (parsed.protocol !== 'https:') return { ok: false, code: 'non_https' };
    // Examine the raw authority and path before URL normalizes dot segments,
    // default ports, backslashes or control characters.
    const match = /^https:\/\/([^/?#]+)(\/[^?#]*)?(?:[?#]|$)/i.exec(candidate);
    if (!match || match[1].includes('\\') || [...match[1]].some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)) return { ok: false, code: 'invalid_url' };
    if (parsed.username || parsed.password || parsed.port || /[@:]/.test(match[1])) return { ok: false, code: 'disallowed_authority' };
    rawPath = match[2] || '/';
    const sourceHost = parsed.hostname.toLowerCase();
    if (sourceHost === SHOPIFY_BRANDED_CHECKOUT_DOMAIN) targetHost = sourceHost;
    else if (sourceHost === SHOPIFY_STORE_PERMANENT_DOMAIN || LEGACY_CHECKOUT_HOSTS.has(sourceHost)) targetHost = fallbackHost;
    else return { ok: false, code: 'unallowed_host' };
  }
  if (!safeCheckoutPath(rawPath) || !safeCheckoutPath(parsed.pathname)) return { ok: false, code: 'invalid_path' };
  parsed.hostname = targetHost;
  parsed.hash = '';
  parsed.searchParams.set('channel', SHOPIFY_CHECKOUT_CHANNEL);
  parsed.searchParams.set('return_url', SHOPIFY_CHECKOUT_RETURN_URL);
  if (parsed.protocol !== 'https:' || !VERIFIED_CHECKOUT_HOSTS.has(parsed.hostname) || parsed.hostname !== targetHost) {
    return { ok: false, code: 'unallowed_host' };
  }
  return { ok: true, url: parsed.toString() };
}

export function normalizeShopifyCheckoutUrl(rawCheckoutUrl: string, configuredHost?: string | null): string | null {
  const result = validateShopifyCheckoutUrl(rawCheckoutUrl, configuredHost);
  return result.ok ? result.url : null;
}

// Product metadata for filtering
export interface ProductMetadata {
  occasion?: string[] | null;
  fabric?: string | null;
  material?: string | null;
  blouseFabric?: string | null;
  color?: string | null;
  includedComponents?: string[] | null;
  careInstructions?: string | null;
  productStyle?: string | null;
  shopifyCategory?: string | null;
  googleProductCategory?: string | null;
  gender?: string | null;
  condition?: string | null;
  searchKeywords?: string[] | null;
  work?: string | null;
  tags?: string[] | null;
  priceInr?: number | null;
}

export interface ShopifyProduct {
  node: {
    id: string;
    title: string;
    createdAt: string;
    publishedAt?: string;
    status?: string;
    description: string;
    descriptionHtml?: string;
    handle: string;
    vendor?: string;
    productType?: string;
    _originalProductType?: string;
    tags?: string[];
    availableForSale?: boolean;
    fabricMetafield?: { value: string | null } | null;
    materialMetafield?: { value: string | null } | null;
    blouseFabricMetafield?: { value: string | null } | null;
    colorMetafield?: { value: string | null } | null;
    occasionMetafield?: { value: string | null } | null;
    includedComponentsMetafield?: { value: string | null } | null;
    careInstructionsMetafield?: { value: string | null } | null;
    productStyleMetafield?: { value: string | null } | null;
    shopifyCategoryMetafield?: { value: string | null } | null;
    googleProductCategoryMetafield?: { value: string | null } | null;
    genderMetafield?: { value: string | null } | null;
    conditionMetafield?: { value: string | null } | null;
    searchKeywordsMetafield?: { value: string | null } | null;
    seo?: { title: string | null; description: string | null };
    metadata?: ProductMetadata;
    priceRange: {
      minVariantPrice: {
        amount: string;
        currencyCode: string;
      };
    };
    compareAtPriceRange: {
      minVariantPrice: {
        amount: string;
        currencyCode: string;
      };
      maxVariantPrice: {
        amount: string;
        currencyCode: string;
      };
    };
    images: {
      edges: Array<{
        node: {
          url: string;
          altText: string | null;
        };
      }>;
    };
    media?: {
      edges: Array<{
        node: {
          id: string;
          mediaContentType: string;
          alt: string | null;
          previewImage: {
            url: string;
            altText: string | null;
          } | null;
          sources?: Array<{
            url: string;
            mimeType: string;
            format: string;
            width: number;
            height: number;
          }>;
        };
      }>;
    };
    variants: {
      edges: Array<{
        node: {
          id: string;
          title: string;
          sku?: string;
          barcode?: string | null;
          price: {
            amount: string;
            currencyCode: string;
          };
          compareAtPrice: {
            amount: string;
            currencyCode: string;
          } | null;
          availableForSale: boolean;
          requiresComponents?: boolean;
          quantityAvailable?: number | null;
          selectedOptions: Array<{
            name: string;
            value: string;
          }>;
          image?: {
            url: string;
            altText: string | null;
          } | null;
        };
      }>;
      // Present on by-handle lookups so a `variants(first: 100)` page that
      // has more variants behind it can be treated as truncated rather
      // than a complete variant list.
      pageInfo?: {
        hasNextPage: boolean;
        endCursor: string | null;
      };
    };
    options: Array<{
      name: string;
      values: string[];
    }>;
  };
}

export interface ShopifyCollection {
  id: string;
  title: string;
  handle: string;
  description: string;
  descriptionHtml: string;
  image: { url: string; altText: string | null } | null;
  products: ShopifyProduct[];
}

const STOREFRONT_LISTING_QUERY = `
  query GetProductsListing($first: Int!, $query: String, $after: String) {
    products(first: $first, query: $query, after: $after, sortKey: CREATED_AT, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          title
          createdAt
          publishedAt
          description
          seo { title description }
          handle
          vendor
          productType
          tags
          availableForSale
          fabricMetafield: metafield(namespace: "custom", key: "fabric") { value }
          materialMetafield: metafield(namespace: "custom", key: "material") { value }
          blouseFabricMetafield: metafield(namespace: "custom", key: "blouse_fabric") { value }
          colorMetafield: metafield(namespace: "custom", key: "color") { value }
          occasionMetafield: metafield(namespace: "custom", key: "occasion") { value }
          includedComponentsMetafield: metafield(namespace: "custom", key: "included_components") { value }
          careInstructionsMetafield: metafield(namespace: "custom", key: "care_instructions") { value }
          productStyleMetafield: metafield(namespace: "custom", key: "product_style") { value }
          shopifyCategoryMetafield: metafield(namespace: "custom", key: "shopify_category") { value }
          googleProductCategoryMetafield: metafield(namespace: "custom", key: "google_product_category") { value }
          genderMetafield: metafield(namespace: "custom", key: "gender") { value }
          conditionMetafield: metafield(namespace: "custom", key: "condition") { value }
          searchKeywordsMetafield: metafield(namespace: "custom", key: "search_keywords") { value }
          priceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          compareAtPriceRange {
            minVariantPrice {
              amount
              currencyCode
            }
            maxVariantPrice {
              amount
              currencyCode
            }
          }
          images(first: 1) {
            edges {
              node {
                url
                altText
              }
            }
          }
          variants(first: 1) {
            edges {
              node {
                id
                title
                sku
                barcode
                price {
                  amount
                  currencyCode
                }
                compareAtPrice {
                  amount
                  currencyCode
                }
                availableForSale
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
          options {
            name
            values
          }
        }
      }
    }
  }
`;

const PRODUCT_VARIANT_FIELDS = `
  id
  title
  sku
  barcode
  price { amount currencyCode }
  compareAtPrice { amount currencyCode }
  availableForSale
  requiresComponents
  quantityAvailable
  image { url altText }
  selectedOptions { name value }
`;

const PRODUCT_BY_HANDLE_QUERY = `
  query GetProductByHandle($handle: String!) {
    product(handle: $handle) {
      id
      title
      createdAt
      publishedAt
      description
      descriptionHtml
      seo { title description }
      handle
      vendor
      productType
      tags
      availableForSale
      fabricMetafield: metafield(namespace: "custom", key: "fabric") { value }
      materialMetafield: metafield(namespace: "custom", key: "material") { value }
      blouseFabricMetafield: metafield(namespace: "custom", key: "blouse_fabric") { value }
      colorMetafield: metafield(namespace: "custom", key: "color") { value }
      occasionMetafield: metafield(namespace: "custom", key: "occasion") { value }
      includedComponentsMetafield: metafield(namespace: "custom", key: "included_components") { value }
      careInstructionsMetafield: metafield(namespace: "custom", key: "care_instructions") { value }
      productStyleMetafield: metafield(namespace: "custom", key: "product_style") { value }
      shopifyCategoryMetafield: metafield(namespace: "custom", key: "shopify_category") { value }
      googleProductCategoryMetafield: metafield(namespace: "custom", key: "google_product_category") { value }
      genderMetafield: metafield(namespace: "custom", key: "gender") { value }
      conditionMetafield: metafield(namespace: "custom", key: "condition") { value }
      searchKeywordsMetafield: metafield(namespace: "custom", key: "search_keywords") { value }
      priceRange {
        minVariantPrice {
          amount
          currencyCode
        }
      }
      compareAtPriceRange {
        minVariantPrice {
          amount
          currencyCode
        }
        maxVariantPrice {
          amount
          currencyCode
        }
      }
      images(first: 100) {
        edges {
          node {
            url
            altText
          }
        }
      }
      media(first: 100) {
        edges {
          node {
            id
            mediaContentType
            alt
            previewImage {
              url
              altText
            }
            ... on Video {
              sources {
                url
                mimeType
                format
                width
                height
              }
            }
          }
        }
      }
      variants(first: 100) {
        edges {
          node {
            id
            title
            sku
            barcode
            price {
              amount
              currencyCode
            }
            compareAtPrice {
              amount
              currencyCode
            }
            availableForSale
            requiresComponents
            quantityAvailable
            image {
              url
              altText
            }
            selectedOptions {
              name
              value
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
      options {
        name
        values
      }
    }
  }
`;

const PRODUCT_VARIANTS_BY_HANDLE_QUERY = `
  query GetProductVariantsByHandle($handle: String!, $first: Int!, $after: String!) {
    product(handle: $handle) {
      id
      handle
      variants(first: $first, after: $after) {
        edges { node { ${PRODUCT_VARIANT_FIELDS} } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`;

type StorefrontVariantPageData = {
  product: {
    id: string;
    handle: string;
    variants: ShopifyProduct['node']['variants'];
  } | null;
};

const COLLECTION_BY_HANDLE_QUERY = `
  query GetCollectionByHandle($handle: String!, $first: Int!, $after: String) {
    collection(handle: $handle) {
      id
      title
      handle
      description
      descriptionHtml
      image { url altText }
      products(first: $first, after: $after, sortKey: CREATED, reverse: true) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            id
            title
            createdAt
            publishedAt
            description
            seo { title description }
            handle
            vendor
            productType
            tags
            availableForSale
            priceRange {
              minVariantPrice { amount currencyCode }
            }
            compareAtPriceRange {
              minVariantPrice { amount currencyCode }
              maxVariantPrice { amount currencyCode }
            }
            images(first: 1) {
              edges { node { url altText } }
            }
            variants(first: 100) {
              edges {
                node {
                  id
                  title
                  sku
                  barcode
                  price { amount currencyCode }
                  compareAtPrice { amount currencyCode }
                  availableForSale
                  selectedOptions { name value }
                }
              }
            }
            options { name values }
          }
        }
      }
    }
  }
`;

function sanitizeShopifyProductCopy(value: string): string {
  return normalizeLegacyReturnCopy(value)
    .replace(/\s*Shipping:\s*5-day express delivery to USA and Canada[\s\S]*$/gi, '')
    .replace(/\s*FAQQ\s*:[\s\S]*$/gi, '')
    .replace(/(?:U\.S\.\s+)?standard shipping is \$12 below \$150 and free at \$150(?: and above|\+)?/gi, 'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/standard shipping is free at \$150(?: and above|\+)? and \$12 below \$150/gi, 'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/free (?:U\.S\.\s+)?(?:standard )?shipping (?:at|over) \$150(?: and above|\+)?/gi, 'Tracked shipping to seven supported countries')
    .replace(/shipping is free at \$150(?: and above|\+)?/gi, 'shipping at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/Ships within 1[–-]2 business days from the USA\.\s*Free shipping on orders over \$99\./gi, 'Tracked shipping to seven supported countries. $14.99 below that. Tracking provided after dispatch.')
    .replace(/Free worldwide shipping to the seven supported destination countries via DHL\/USPS\/UPS \(7-10 business days\)/gi, 'Shipping is available to seven countries. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/Free worldwide shipping to [^.]+?(?:arriving in |delivered in |within )?7-10 business days/gi, 'Shipping is available to seven countries. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/Free worldwide shipping to [^.]+?via DHL\/USPS\/UPS/gi, 'Shipping is available to seven countries. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/Shipping:\s*5-day express delivery to USA and Canada/gi, 'Shipping: tracking provided after dispatch')
    .replace(/ready[- ]to[- ]ship Indian wear USA/gi, 'Indian ethnic wear online')
    .replace(/within two business days/gi, 'with tracked shipping')
    .replace(/within 2 business days/gi, 'with tracked shipping')
    .replace(/from the USA/gi, 'with tracked delivery')
    .replace(/the seven supported destination countries/gi, 'the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius')
    .replace(/free shipping on orders over \$350/gi, 'destination-specific shipping shown at checkout');
}

function parseMetafieldList(value?: string | null): string[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : null;
  } catch {
    return null;
  }
}

function sanitizeProductNode<T extends ShopifyProduct['node']>(node: T): T {
  const metadata: ProductMetadata = {
    ...node.metadata,
    fabric: node.fabricMetafield?.value || node.metadata?.fabric || null,
    material: node.materialMetafield?.value || node.metadata?.material || null,
    blouseFabric: node.blouseFabricMetafield?.value || node.metadata?.blouseFabric || null,
    color: node.colorMetafield?.value || node.metadata?.color || null,
    occasion: parseMetafieldList(node.occasionMetafield?.value) || node.metadata?.occasion || null,
    includedComponents: parseMetafieldList(node.includedComponentsMetafield?.value) || node.metadata?.includedComponents || null,
    careInstructions: node.careInstructionsMetafield?.value || node.metadata?.careInstructions || null,
    productStyle: node.productStyleMetafield?.value || node.metadata?.productStyle || null,
    shopifyCategory: node.shopifyCategoryMetafield?.value || node.metadata?.shopifyCategory || null,
    googleProductCategory: node.googleProductCategoryMetafield?.value || node.metadata?.googleProductCategory || null,
    gender: node.genderMetafield?.value || node.metadata?.gender || null,
    condition: node.conditionMetafield?.value || node.metadata?.condition || null,
    searchKeywords: parseMetafieldList(node.searchKeywordsMetafield?.value) || node.metadata?.searchKeywords || null,
  };

  return {
    ...node,
    metadata,
    description: sanitizeShopifyProductCopy(node.description || ''),
    descriptionHtml: node.descriptionHtml ? sanitizeShopifyProductCopy(node.descriptionHtml) : node.descriptionHtml,
    title: node.title.replace(/\s*\|\s*Ready to Ship/gi, ''),
  };
}

function sanitizeProductEdge(edge: ShopifyProduct): ShopifyProduct {
  return { node: sanitizeProductNode(edge.node) };
}

const CART_CREATE_MUTATION = `
  mutation cartCreate($input: CartInput!) {
    cartCreate(input: $input) {
      cart {
        id
        checkoutUrl
        totalQuantity
        cost {
          totalAmount {
            amount
            currencyCode
          }
        }
        lines(first: 100) {
          pageInfo { hasNextPage }
          edges {
            node {
              id
              quantity
              attributes {
                key
                value
              }
              merchandise {
                ... on ProductVariant {
                  id
                  title
                  price {
                    amount
                    currencyCode
                  }
                  product {
                    title
                    handle
                  }
                }
              }
            }
          }
        }
      }
      userErrors {
        field
        message
      }
    }
  }
`;

type StorefrontResponse<T> = {
  data: T;
  errors?: Array<{ message: string }>;
};

type StorefrontProductsData = {
  products: {
    edges: ShopifyProduct[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  };
};

type StorefrontProductData = {
  product: ShopifyProduct['node'] | null;
};

type StorefrontCollectionData = {
  collection: (Omit<ShopifyCollection, 'products'> & {
    products: { edges: ShopifyProduct[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };
  }) | null;
};

type StorefrontCartData = {
  cartCreate: {
    cart: {
      checkoutUrl: string;
      lines: {
        edges: Array<{ node: Parameters<typeof assertCheckoutCartMatches>[1][number] }>;
        pageInfo: { hasNextPage: boolean };
      };
    } | null;
    userErrors: Array<{ field: string[] | null; message: string }>;
  } | null;
};

const _shopifyCache = new Map<string, { at: number; data: StorefrontResponse<unknown> }>();
const _shopifyInflight = new Map<string, Promise<StorefrontResponse<unknown> | null>>();
const _SHOPIFY_CACHE_TTL = 5 * 60 * 1000;

export async function storefrontApiRequest<T = unknown>(query: string, variables: Record<string, unknown> = {}, signal?: AbortSignal, fresh = false): Promise<StorefrontResponse<T> | null> {
  const isRead = isCacheableStorefrontOperation(query) && !signal;
  const cacheKey = isRead && !fresh ? JSON.stringify([query, variables]) : null;
  if (cacheKey) {
    const hit = _shopifyCache.get(cacheKey);
    if (hit && Date.now() - hit.at < _SHOPIFY_CACHE_TTL) return hit.data as StorefrontResponse<T>;
    const inflight = _shopifyInflight.get(cacheKey);
    if (inflight) return inflight as Promise<StorefrontResponse<T> | null>;
  }
  const exec = async (): Promise<StorefrontResponse<T> | null> => {

  const response = await fetch(SHOPIFY_STOREFRONT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_TOKEN
    },
    body: JSON.stringify({
      query,
      variables,
    }),
    // CRITICAL: never cache Shopify Storefront API responses in the browser.
    // Without this, the browser may serve a stale title from HTTP cache even
    // after the user updated the product in Shopify. cache: 'no-store' forces
    // every request to hit Shopify directly, so users always see the latest
    // product data.
    cache: 'no-store',
    ...(signal ? { signal } : {}),
  });

  if (response.status === 402) {
    toast.error("Shopify: Payment required", {
      description: "Shopify API access requires an active Shopify billing plan."
    });
    return null;
  }

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json() as StorefrontResponse<T>;
  
  if (data.errors) {
    throw new Error(`Error calling Shopify: ${data.errors.map((e: { message: string }) => e.message).join(', ')}`);
  }

    return data;
  };
  const promise = exec().then((data) => {
    if (cacheKey && data) _shopifyCache.set(cacheKey, { at: Date.now(), data });
    return data;
  }).finally(() => { if (cacheKey) _shopifyInflight.delete(cacheKey); });
  if (cacheKey) _shopifyInflight.set(cacheKey, promise);
  return promise;
}

export async function fetchProducts(first: number = 12, query?: string): Promise<ShopifyProduct[]> {
  try {
    const data = await storefrontApiRequest<StorefrontProductsData>(STOREFRONT_LISTING_QUERY, { first, query });
    if (!data) return [];
    return (data.data.products.edges || [])
      .map(sanitizeProductEdge)
      .filter((product: ShopifyProduct) => !isHiddenBillingProductHandle(product.node.handle))
      .sort(compareArrivalsNewestFirst);
  } catch (error) {
    console.error('Error fetching products:', error);
    return [];
  }
}

function assertUniqueCatalogProducts(products: ShopifyProduct[]): void {
  const productIds = new Set<string>();
  const productHandles = new Set<string>();
  for (const product of products) {
    const { id, handle } = product.node;
    if (!id || !handle) throw new Error('Shopify returned a product without a stable ID and handle');
    if (productIds.has(id) || productHandles.has(handle)) {
      throw new Error('Shopify returned a duplicate product across catalog pages');
    }
    productIds.add(id);
    productHandles.add(handle);
  }
}

export async function fetchAllProducts(
  query?: string,
  onPage?: (products: ShopifyProduct[]) => void,
): Promise<ShopifyProduct[]> {
  try {
    const products = await loadCatalogPages(async (first, after) => {
      const data = await storefrontApiRequest<StorefrontProductsData>(STOREFRONT_LISTING_QUERY, { first, query, ...(after ? { after } : {}) });
      if (!data) throw new Error('Shopify catalog is unavailable');
      const connection = data.data?.products;
      if (!connection || !Array.isArray(connection.edges) || !connection.pageInfo) {
        throw new Error('Shopify returned an incomplete catalog page');
      }
      return {
        products: connection.edges.map(sanitizeProductEdge)
          .filter((product: ShopifyProduct) => !isHiddenBillingProductHandle(product.node.handle)),
        hasNextPage: connection.pageInfo.hasNextPage,
        endCursor: connection.pageInfo.endCursor,
      };
    }, onPage);
    assertUniqueCatalogProducts(products);
    // The API orders by createdAt; this also covers records that only have a
    // publishedAt timestamp and keeps every catalog consumer newest-first.
    return products.sort(compareArrivalsNewestFirst);
  } catch (error) {
    // Progressive callers must distinguish a failed refresh from a complete
    // catalog; legacy callers retain their existing empty-result fallback.
    if (onPage) throw error;
    console.error('Error fetching all products:', error);
    return [];
  }
}

/**
 * Client-side equivalent of the edge proxy's lookup result
 * (src/middleware/shopifyProxy.ts). `not_found` means Shopify successfully
 * answered `product: null`; `unavailable` means the request itself failed
 * (HTTP/GraphQL error, thrown fetch, 402 `null` response, or a malformed
 * payload). Callers must never treat `unavailable` as a dead product.
 */
export type ShopifyProductLookupResult =
  | {
    status: 'found';
    product: ShopifyProduct['node'];
    /**
     * True when the by-handle query's first 100 variants may not be the
     * complete set. Callers must not treat a missing variant as deleted
     * from a truncated page alone — verify the variant GID directly.
     */
    variantsTruncated?: boolean;
  }
  | { status: 'not_found' }
  | { status: 'unavailable' };

export type ShopifyVariantLookupResult =
  | { status: 'found'; variantId: string; productId?: string; productHandle?: string }
  | { status: 'not_found' }
  | { status: 'unavailable' };

type StorefrontVariantNodeData = {
  node: {
    __typename?: string;
    id?: string;
    product?: { id?: string; handle?: string } | null;
  } | null;
};

const PRODUCT_VARIANT_BY_ID_QUERY = `
  query GetProductVariantById($id: ID!) {
    node(id: $id) {
      __typename
      ... on ProductVariant {
        id
        availableForSale
        product {
          id
          handle
        }
      }
    }
  }
`;

/**
 * Combine a caller signal with an optional timeout into one fetch signal.
 * Expiry surfaces to callers as an aborted fetch, which the typed lookups
 * below report as `unavailable` (never as a confirmed miss).
 */
function createBoundedLookupSignal(
  externalSignal: AbortSignal | undefined,
  timeoutMs: number | undefined,
): { signal?: AbortSignal; cleanup: () => void } {
  if (timeoutMs === undefined && !externalSignal) return { signal: undefined, cleanup: () => undefined };
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const abortFromExternal = () => controller.abort();
  if (externalSignal?.aborted) controller.abort();
  else externalSignal?.addEventListener?.('abort', abortFromExternal, { once: true });
  if (timeoutMs !== undefined && timeoutMs >= 0) {
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      if (timer !== undefined) clearTimeout(timer);
      externalSignal?.removeEventListener?.('abort', abortFromExternal);
    },
  };
}

export async function fetchProductLookupByHandle(
  handle: string,
  options: {
    allowHiddenBillingProduct?: boolean;
    fresh?: boolean;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<ShopifyProductLookupResult> {
  if (isHiddenBillingProductHandle(handle) && !options.allowHiddenBillingProduct) {
    return { status: 'not_found' };
  }

  const { signal, cleanup } = createBoundedLookupSignal(options.signal, options.timeoutMs);
  try {
    const data = await storefrontApiRequest<StorefrontProductData>(PRODUCT_BY_HANDLE_QUERY, { handle }, signal, options.fresh);
    // A null response (e.g. Shopify 402) is a failed request, not a
    // confirmed absence — it must stay `unavailable`.
    if (!data?.data || data.data.product === undefined) return { status: 'unavailable' };
    // The query now uses `product(handle:)` (replacing the deprecated
    // `productByHandle`) so the response shape is `data.product`, not
    // `data.productByHandle`.
    const product = data.data.product ? sanitizeProductNode(data.data.product) : null;
    if (product && (!isHiddenBillingProductHandle(product.handle) || options.allowHiddenBillingProduct)) {
      const variants = await collectRemainingVariantPages(product.variants, async (after) => {
        const page = await storefrontApiRequest<StorefrontVariantPageData>(
          PRODUCT_VARIANTS_BY_HANDLE_QUERY,
          { handle, first: 100, after },
          signal,
          options.fresh,
        );
        if (!page?.data?.product) throw new Error('Shopify variant continuation is unavailable');
        const nextProduct = page.data.product;
        if (nextProduct.id !== product.id || nextProduct.handle !== product.handle) {
          throw new Error('Shopify changed the parent product during variant pagination');
        }
        return nextProduct.variants;
      });
      return {
        status: 'found',
        product: { ...product, variants },
        variantsTruncated: false,
      };
    }
    // Shopify answered successfully with no (permitted) product: confirmed miss.
    return { status: 'not_found' };
  } catch {
    // No logging here: callers decide whether an unavailable lookup is
    // worth surfacing (checkout pre-flight must stay silent on transients).
    // Timeouts/aborts land here too and stay `unavailable`.
    return { status: 'unavailable' };
  } finally {
    cleanup();
  }
}

/**
 * Verify one saved variant by its stable GID. Product handles can be
 * renamed without changing ProductVariant IDs, and a by-handle variant
 * page can be truncated at 100, so neither a handle miss nor an absent
 * page entry proves deletion. Non-Shopify IDs (e.g. preview fallbacks)
 * cannot be verified and report `unavailable` so the line is preserved.
 */
export async function fetchVariantLookupById(
  variantId: string,
  options: { fresh?: boolean; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<ShopifyVariantLookupResult> {
  const canonicalVariantId = /^gid:\/\/shopify\/ProductVariant\//.test(variantId)
    ? variantId
    : /^\d+$/.test(variantId)
      ? `gid://shopify/ProductVariant/${variantId}`
      : null;
  if (!canonicalVariantId) return { status: 'unavailable' };

  const { signal, cleanup } = createBoundedLookupSignal(options.signal, options.timeoutMs);
  try {
    const data = await storefrontApiRequest<StorefrontVariantNodeData>(
      PRODUCT_VARIANT_BY_ID_QUERY,
      { id: canonicalVariantId },
      signal,
      options.fresh ?? true,
    );
    if (!data?.data || data.data.node === undefined) return { status: 'unavailable' };
    if (data.data.node === null) return { status: 'not_found' };
    if (data.data.node.__typename && data.data.node.__typename !== 'ProductVariant') {
      return { status: 'unavailable' };
    }
    if (!data.data.node.id) return { status: 'unavailable' };
    return {
      status: 'found',
      variantId: data.data.node.id,
      productId: data.data.node.product?.id,
      productHandle: data.data.node.product?.handle,
    };
  } catch {
    return { status: 'unavailable' };
  } finally {
    cleanup();
  }
}

type StorefrontVariantNodesData = {
  nodes: Array<{
    __typename?: string;
    id?: string;
    product?: { id?: string; handle?: string } | null;
  } | null>;
};

const PRODUCT_VARIANTS_BY_ID_QUERY = `
  query GetProductVariantsByIds($ids: [ID!]!) {
    nodes(ids: $ids) {
      __typename
      ... on ProductVariant {
        id
        availableForSale
        product {
          id
          handle
        }
      }
    }
  }
`;

/**
 * Verify many saved variants by stable GID in one lightweight `nodes`
 * request, instead of fetching a full product payload per handle before
 * checkout. Results are keyed by the exact requested variant ID;
 * non-Shopify IDs (e.g. preview fallbacks) and any request failure report
 * `unavailable` so the corresponding bag line is preserved.
 */
export async function fetchVariantLookupByIds(
  variantIds: string[],
  options: { fresh?: boolean; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<Map<string, ShopifyVariantLookupResult>> {
  const results = new Map<string, ShopifyVariantLookupResult>();
  const canonicalByInput = new Map<string, string | null>();
  const uniqueCanonicalIds: string[] = [];
  for (const variantId of variantIds) {
    if (canonicalByInput.has(variantId)) continue;
    const canonical = /^gid:\/\/shopify\/ProductVariant\//.test(variantId)
      ? variantId
      : /^\d+$/.test(variantId)
        ? `gid://shopify/ProductVariant/${variantId}`
        : null;
    canonicalByInput.set(variantId, canonical);
    if (canonical && !uniqueCanonicalIds.includes(canonical)) uniqueCanonicalIds.push(canonical);
  }
  const setUnavailableFor = (predicate: (canonical: string | null) => boolean) => {
    for (const [input, canonical] of canonicalByInput) {
      if (predicate(canonical)) results.set(input, { status: 'unavailable' });
    }
  };
  if (!uniqueCanonicalIds.length) {
    setUnavailableFor(() => true);
    return results;
  }

  const { signal, cleanup } = createBoundedLookupSignal(options.signal, options.timeoutMs);
  try {
    const data = await storefrontApiRequest<StorefrontVariantNodesData>(
      PRODUCT_VARIANTS_BY_ID_QUERY,
      { ids: uniqueCanonicalIds },
      signal,
      options.fresh ?? true,
    );
    if (!data?.data || !Array.isArray(data.data.nodes)) {
      setUnavailableFor(() => true);
      return results;
    }
    const nodeById = new Map<string, NonNullable<StorefrontVariantNodesData['nodes'][number]>>();
    for (const node of data.data.nodes) {
      if (node?.id) nodeById.set(node.id, node);
    }
    const canonicalResults = new Map<string, ShopifyVariantLookupResult>();
    uniqueCanonicalIds.forEach((canonicalId, index) => {
      const node = nodeById.get(canonicalId) ?? data.data.nodes[index] ?? null;
      if (node === null) {
        canonicalResults.set(canonicalId, { status: 'not_found' });
      } else if ((node.__typename && node.__typename !== 'ProductVariant') || !node.id) {
        canonicalResults.set(canonicalId, { status: 'unavailable' });
      } else {
        canonicalResults.set(canonicalId, {
          status: 'found',
          variantId: node.id,
          productId: node.product?.id,
          productHandle: node.product?.handle,
        });
      }
    });
    for (const [input, canonical] of canonicalByInput) {
      results.set(
        input,
        canonical ? canonicalResults.get(canonical) ?? { status: 'unavailable' } : { status: 'unavailable' },
      );
    }
    return results;
  } catch {
    setUnavailableFor(() => true);
    return results;
  } finally {
    cleanup();
  }
}

/**
 * Legacy wrapper kept for prefetch/checkout callers that only need the
 * product or null. It collapses `unavailable` to null, so new code that
 * must distinguish a confirmed miss from a request failure (dead-product
 * redirects, stale-bag recovery) should use fetchProductLookupByHandle.
 */
export async function fetchProductByHandle(
  handle: string,
  options: {
    allowHiddenBillingProduct?: boolean;
    fresh?: boolean;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<ShopifyProduct['node'] | null> {
  const lookup = await fetchProductLookupByHandle(handle, options);
  if (lookup.status === 'unavailable') {
    console.error(`Error fetching product for handle ${handle}: unavailable`);
  }
  return lookup.status === 'found' ? lookup.product : null;
}

export async function fetchCollectionByHandle(
  handle: string,
  signal?: AbortSignal,
): Promise<ShopifyCollection | null> {
  try {
    let collection: ShopifyCollection | null = null;
    const products = await loadCatalogPages(async (first, after) => {
      const data = await storefrontApiRequest<StorefrontCollectionData>(
        COLLECTION_BY_HANDLE_QUERY,
        { handle, first, ...(after ? { after } : {}) },
        signal,
      );
      const nextCollection = data?.data?.collection;
      const connection = nextCollection?.products;
      if (!nextCollection || !connection || !Array.isArray(connection.edges) || !connection.pageInfo) {
        throw new Error('Shopify returned an incomplete collection page');
      }
      if (collection && (collection.id !== nextCollection.id || collection.handle !== nextCollection.handle)) {
        throw new Error('Shopify changed the parent collection during pagination');
      }
      if (!collection) {
        collection = {
          id: nextCollection.id,
          title: nextCollection.title,
          handle: nextCollection.handle,
          description: nextCollection.description || '',
          descriptionHtml: nextCollection.descriptionHtml || '',
          image: nextCollection.image || null,
          products: [],
        };
      }
      return {
        products: connection.edges.map(sanitizeProductEdge)
          .filter((product: ShopifyProduct) => !isHiddenBillingProductHandle(product.node.handle)),
        hasNextPage: connection.pageInfo.hasNextPage,
        endCursor: connection.pageInfo.endCursor,
      };
    });
    if (!collection) throw new Error('Shopify returned no collection');
    assertUniqueCatalogProducts(products);
    return { ...collection, products };
  } catch (error) {
    if ((error as Error).name !== 'AbortError') {
      console.error(`Error fetching collection ${handle}:`, error);
    }
    return null;
  }
}

// Optional explicit code support is retained for callers that have verified an offer.
// The storefront does not guess or automatically apply discounts; Shopify confirms
// eligibility, combinations, and final amounts at checkout.
export async function createStorefrontCheckout(items: Array<{ variantId: string; quantity: number; handle?: string; customAttributes?: Array<{ key: string; value: string }> }>, discountCode?: string | null, expectedPrices?: Record<string, { amount: string; currencyCode: string }>): Promise<string | null> {
  if (hasUnconfirmedTargetTailoring(items)) throw new CheckoutCartChangedError(TAILORING_ENQUIRY_NOTICE);
   // Check if any variant ID is "fake" (doesn't look like a Shopify GID)
  // Shopify GIDs look like: gid://shopify/ProductVariant/123456789
  const hasFakeIds = items.some(item => !item.variantId.startsWith('gid://shopify/ProductVariant/'));

  if (hasFakeIds) {
    console.warn('Detected fake variant IDs — redirecting to store fallback');
    // Instead of throwing, we'll return null to trigger the fallback in the store
    return null;
  }

  const originalItems = items;
  const verifiedVariantPrices = new Map<string, { amount: string; currencyCode: string }>();
  items = await normalizeMensCheckoutLines(items, async handle => {
    const product = await fetchProductByHandle(handle, { allowHiddenBillingProduct: true, fresh: true });
    product?.variants.edges.forEach(({ node }) => verifiedVariantPrices.set(node.id, node.price));
    return product;
  });
  if (expectedPrices) {
    // Existing mens migration may replace a historical garment+alteration ID
    // with its verified base/service IDs. Check the old displayed price first,
    // then use the real resolved prices for only the newly introduced IDs.
    const normalizedIds = new Set(items.map(item => item.variantId));
    for (const original of originalItems.filter(item => !normalizedIds.has(item.variantId))) {
      assertCheckoutCartPrices(expectedPrices, [{ quantity: original.quantity,
        merchandise: { id: original.variantId, price: verifiedVariantPrices.get(original.variantId) } }]);
    }
    expectedPrices = { ...expectedPrices };
    for (const item of items) {
      if (!expectedPrices[item.variantId] && verifiedVariantPrices.has(item.variantId)) {
        expectedPrices[item.variantId] = verifiedVariantPrices.get(item.variantId)!;
      }
    }
  }

  const lines = items.map(item => ({
    quantity: item.quantity,
    merchandiseId: item.variantId,
    ...(item.customAttributes?.length && {
      attributes: item.customAttributes.map(attr => ({ key: attr.key, value: attr.value })),
    }),
  }));

   const cartData = await storefrontApiRequest<StorefrontCartData>(CART_CREATE_MUTATION, {
    input: {
      lines,
      ...(discountCode ? { discountCodes: [discountCode] } : {}),
    },
  });
  if (!cartData || !cartData.data) {
    console.error('Shopify cartCreate: empty_response');
    return null;
  }

  if (cartData.data?.cartCreate?.userErrors && cartData.data.cartCreate.userErrors.length > 0) {
    // Only merchandise/quantity errors establish that a bag line itself is
    // unavailable (variant deleted/unavailable, insufficient inventory).
    // Those get the specific, actionable message instead of a generic
    // "temporarily unavailable" that would loop forever on retry. Errors
    // about line attributes or the optional discount input say nothing
    // about inventory, so they stay neutral and must not prompt the
    // shopper to remove valid items. Never forward Shopify's raw
    // userError text to shoppers/logs either way.
    console.error('Shopify cartCreate: user_errors');
    const hasMerchandiseOrQuantityError = cartData.data.cartCreate.userErrors.some((userError) => (
      (userError.field ?? []).some((field) => /merchandise|quantity/i.test(field))
    ));
    if (hasMerchandiseOrQuantityError) {
      throw new CheckoutCartChangedError(
        'Some items in your bag are no longer available. Your bag is saved — remove the unavailable item or reduce its quantity, then try checkout again. Contact LuxeMia if you need help.',
      );
    }
    throw new Error('Shopify cartCreate rejected the checkout request');
  }

  const cart = cartData.data?.cartCreate?.cart;

  if (!cart || typeof cart.checkoutUrl !== 'string' || !cart.checkoutUrl.trim()) {
    console.error('Shopify cartCreate: missing_checkout_url');
    throw new CheckoutUrlError('missing_checkout_url', 'Checkout link was not returned. Your bag is saved — please try again.');
  }

  // Shopify may silently reduce or omit unavailable cart lines without a
  // userError. Never hand off a different basket or shipping total unnoticed.
  assertCheckoutCartMatches(
    items,
    (cart.lines?.edges ?? []).map((edge) => edge.node),
    cart.lines?.pageInfo?.hasNextPage === true,
  );

  if (expectedPrices) assertCheckoutCartPrices(expectedPrices, cart.lines.edges.map(edge => edge.node));

  const validation = validateShopifyCheckoutUrl(cart.checkoutUrl, import.meta.env.VITE_SHOPIFY_CHECKOUT_HOST);
  if (!validation.ok) {
    console.error(`Shopify cartCreate: invalid_checkout_url (${validation.code})`);
    throw new CheckoutUrlError('invalid_checkout_url', 'Checkout link could not be verified. Your bag is saved — please try again.');
  }
  return appendGaLinkerParams(validation.url);
}
