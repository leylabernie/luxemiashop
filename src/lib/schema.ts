import { getMerchantGoogleProductCategory } from './merchantTaxonomy.js';
import {
  USPS_STANDARD_TRANSIT_MIN_DAYS,
  USPS_STANDARD_TRANSIT_MAX_DAYS,
} from '../config/shippingTiming.cjs';

/**
 * Shared Schema.org Module — Single source of truth for structured data generation.
 *
 * Used by:
 * - SEOHead.tsx (client-side React Helmet)
 * - middleware.ts (Edge SSR for bots and all visitors)
 * - scripts/prerender.js (Static site generation at build time)
 *
 * This ensures consistency across all rendering paths.
 * Critical for AI search engines to accurately understand product, business, and content details.
 */

export const SITE_URL = 'https://luxemia.shop';
export const BRAND_NAME = 'LuxeMia';
export const LEGAL_BUSINESS_NAME = 'LuxeMia';
export const SHIPPING_COUNTRIES = ['US', 'CA', 'GB', 'AU', 'NZ', 'ZA', 'MU'];
export const INTERNATIONAL_SHIPPING_COUNTRIES = ['CA', 'GB', 'AU', 'NZ', 'ZA', 'MU'];
export const BRAND_LOGO_URL = `${SITE_URL}/og-image.jpg`;

/**
 * Owner-verified social profiles used for schema.org `sameAs`.
 *
 * Source of truth: these must match the profile links rendered in
 * `src/components/layout/Footer.tsx`. A `sameAs` entry pointing at a dead or
 * unowned profile weakens the entity signal instead of strengthening it, so
 * only confirmed-live, owner-controlled URLs belong here.
 */
export const BRAND_SOCIAL_PROFILES = [
  'https://www.instagram.com/luxemiausa',
  'https://www.facebook.com/LuxeMia',
  'https://www.pinterest.com/luxemiashop',
  'https://www.tiktok.com/@shopluxemia',
] as const;

export function normalizeBrandName(value?: string | null): string {
  const raw = (value || '').trim();
  if (!raw) return BRAND_NAME;
  return /^luxemi(?:a|ashop)$/i.test(raw.replace(/[^a-z0-9]/gi, '')) ? BRAND_NAME : raw;
}

// ─── Price Handling ─────────────────────────────────────────────────────────

interface PriceData {
  price: string;
  compareAtPrice?: string | null;
  currency: string;
}

export function getSchemaPrices(priceData: PriceData) {
  const priceNum = parseFloat(priceData.price);
  const compareNum = priceData.compareAtPrice ? parseFloat(priceData.compareAtPrice) : 0;
  const hasDiscount = Number.isFinite(priceNum) && compareNum > priceNum;

  return {
    // Merchant listings require the active price. A compare-at price is an
    // internal merchandising reference, not the current purchasable price.
    schemaPrice: priceData.price,
    compareAtPrice: hasDiscount ? priceData.compareAtPrice! : undefined,
    hasDiscount,
    discountPercent: hasDiscount ? Math.round((1 - priceNum / compareNum) * 100) : 0,
  };
}

// ─── Return Policy Schema ──────────────────────────────────────────────────

// Published once on the Organization rather than per Offer: the fee is
// method-dependent (0% for exchanges/store credit, 10% for preference cash
// refunds), so a single numeric `restockingFee` would misstate one path; the
// exclusions and both fee rates are stated in the description instead.
export function generateReturnPolicySchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'US',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 14,
    returnMethod: 'https://schema.org/ReturnByMail',
    returnFees: 'https://schema.org/ReturnShippingFeesCustomerResponsibility',
    description: 'U.S. orders only. Eligible non-custom items: request written authorization within 7 calendar days after delivery and dispatch the return within 14 calendar days after delivery. Preference cash refunds have a 10% restocking fee; size or style exchanges and store credit have a 0% fee. Custom Fit, custom blouse-stitched and altered items, jewelry, cut-to-specification fabric, bulk purchases and items marked final sale are excluded from preference returns; verified defects and LuxeMia errors remain covered. See the return policy for full terms.',
    merchantReturnLink: `${SITE_URL}/returns`,
  };
}

// Shipping terms are defined once at the Organization level.
// Offers reference these policies rather than copying rates or delivery estimates.
//
// U.S. Standard transit is 5–14 business days after dispatch. Handling is 0–3
// business days, with requested custom services adding handling as disclosed
// on-page. Other destinations have no verified delivery window here.
export const PUBLISHED_TRANSIT_COUNTRIES = ['US'];

export function hasPublishedTransitWindow(countries: string | string[]) {
  return (Array.isArray(countries) ? countries : [countries])
    .every(country => PUBLISHED_TRANSIT_COUNTRIES.includes(country));
}

export function generatePublishedTransitTime() {
  return {
    '@type': 'ServicePeriod',
    businessDays: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['https://schema.org/Monday', 'https://schema.org/Tuesday', 'https://schema.org/Wednesday', 'https://schema.org/Thursday', 'https://schema.org/Friday'],
    },
    duration: {
      '@type': 'QuantitativeValue',
      minValue: USPS_STANDARD_TRANSIT_MIN_DAYS,
      maxValue: USPS_STANDARD_TRANSIT_MAX_DAYS,
      unitCode: 'DAY',
    },
  };
}

export function generateUsShippingServiceSchema() {
  const createService = (id: string, name: string, countries: string | string[], rate: number, freeThreshold?: number) => {
    const transitCondition = hasPublishedTransitWindow(countries)
      ? { transitTime: generatePublishedTransitTime() }
      : {};
    return {
      '@type': 'ShippingService',
      '@id': `${SITE_URL}/#${id}`,
      name,
      shippingConditions: [
        {
          '@type': 'ShippingConditions',
          shippingDestination: { '@type': 'DefinedRegion', addressCountry: countries },
          ...(freeThreshold ? { orderValue: { '@type': 'MonetaryAmount', minValue: 0, maxValue: freeThreshold - 0.01, currency: 'USD' } } : {}),
          shippingRate: { '@type': 'MonetaryAmount', value: rate, currency: 'USD' },
          ...transitCondition,
        },
        ...(freeThreshold ? [{
          '@type': 'ShippingConditions',
          shippingDestination: { '@type': 'DefinedRegion', addressCountry: countries },
          orderValue: { '@type': 'MonetaryAmount', minValue: freeThreshold, currency: 'USD' },
          shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'USD' },
          ...transitCondition,
        }] : []),
      ],
    };
  };

  return [
    createService('us-standard-shipping', 'LuxeMia U.S. Standard Shipping', 'US', 14.99, 150),
    createService('canada-uk-standard-shipping', 'LuxeMia Canada and UK Standard Shipping', ['CA', 'GB'], 24.99, 299),
    createService('australia-nz-standard-shipping', 'LuxeMia Australia and New Zealand Standard Shipping', ['AU', 'NZ'], 29.99, 349),
    createService('south-africa-standard-shipping', 'LuxeMia South Africa Standard Shipping', 'ZA', 49.99),
    createService('mauritius-standard-shipping', 'LuxeMia Mauritius Standard Shipping', 'MU', 59.99),
  ];
}

// Offers link to Organization-level shipping policies. Publish only the U.S.
// USPS transit window here: Ready-to-Ship dispatch has no fixed numeric promise,
// while custom handling depends on the selected option and confirmed details.
// Keep order-value rates on ShippingService: a direct OfferShippingDetails rate
// would misstate the post-discount $150 threshold. Checkout controls any other
// shipping methods and rates that may be offered.
export function generateOfferShippingReferences() {
  return generateUsShippingServiceSchema().map(service => ({
    '@type': 'OfferShippingDetails',
    hasShippingService: { '@id': service['@id'] },
  }));
}

// ─── Product Schema ────────────────────────────────────────────────────────

/**
 * Real review data only. No review-quantity source is wired into the storefront
 * yet, so callers must leave this undefined unless they can pass genuine
 * aggregates from a review provider (e.g. Judge.me / Shopify review metafields).
 * Emitting invented ratings would violate Google's structured data policies.
 */
export interface AggregateRatingInput {
  ratingValue: number | string;
  reviewCount: number | string;
  bestRating?: number | string;
  worstRating?: number | string;
}

export function buildAggregateRating(rating?: AggregateRatingInput | null) {
  if (!rating) return undefined;
  const ratingValue = Number(rating.ratingValue);
  const reviewCount = Number(rating.reviewCount);
  if (!Number.isFinite(ratingValue) || ratingValue <= 0) return undefined;
  if (!Number.isFinite(reviewCount) || reviewCount <= 0) return undefined;
  return {
    '@type': 'AggregateRating',
    ratingValue: String(ratingValue),
    reviewCount: String(reviewCount),
    ...(rating.bestRating != null && Number.isFinite(Number(rating.bestRating)) && { bestRating: String(rating.bestRating) }),
    ...(rating.worstRating != null && Number.isFinite(Number(rating.worstRating)) && { worstRating: String(rating.worstRating) }),
  };
}

export interface ProductSchemaInput {
  name: string;
  description: string;
  url: string;
  image: string[];
  sku: string;
  gtin?: string | null;
  mpn?: string | null;
  brand?: string;
  category?: string;
  googleProductCategory?: string;
  color?: string;
  material?: string;
  sizes?: string[];
  additionalProperties?: Array<{ name: string; value: string }>;
  price: string;
  compareAtPrice?: string | null;
  currency: string;
  availability: 'InStock' | 'OutOfStock';
  /** Retained for caller compatibility; offers reference only global shipping policies. */
  omitShippingTiming?: boolean;
  aggregateRating?: AggregateRatingInput | null;
}

export interface ProductVariantSchemaInput {
  id: string;
  name: string;
  description: string;
  url: string;
  image: string[];
  sku?: string;
  gtin?: string | null;
  mpn?: string | null;
  color?: string;
  size?: string;
  additionalProperties?: Array<{ name: string; value: string }>;
  price: string;
  currency: string;
  availability: 'InStock' | 'OutOfStock';
  aggregateRating?: AggregateRatingInput | null;
}

function getGtinSchemaProperty(value?: string | null): Record<string, string> {
  const digits = (value || '').replace(/[\s-]/g, '');
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(digits)) return {};

  const body = digits.slice(0, -1);
  let sum = 0;
  let weight = 3;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  if ((10 - (sum % 10)) % 10 !== Number(digits.at(-1))) return {};

  return { [`gtin${digits.length}`]: digits };
}

function generateOfferSchema(
  input: Pick<ProductVariantSchemaInput, 'url' | 'price' | 'currency' | 'availability'> & {
    omitShippingTiming?: boolean;
  },
) {
  return {
    '@type': 'Offer',
    '@id': `${input.url}#offer`,
    url: input.url,
    price: input.price,
    priceCurrency: input.currency,
    availability: `https://schema.org/${input.availability}`,
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': `${SITE_URL}/#organization` },
    shippingDetails: generateOfferShippingReferences(),
  };
}

const toAbsoluteUrl = (value: string) =>
  value.startsWith('/') && !value.startsWith('//') ? `${SITE_URL}${value}` : value;

export function generateProductGroupSchema(input: {
  name: string;
  description: string;
  url: string;
  image: string[];
  brand?: string;
  category?: string;
  googleProductCategory?: string;
  material?: string;
  additionalProperties?: Array<{ name: string; value: string }>;
  productGroupId: string;
  variesBy: string[];
  variants: ProductVariantSchemaInput[];
  /** Retained for caller compatibility; offers reference only global shipping policies. */
  omitShippingTiming?: boolean;
  aggregateRating?: AggregateRatingInput | null;
}) {
  const groupId = `${input.url}#productgroup`;
  const groupAggregateRating = buildAggregateRating(input.aggregateRating);
  // Google requires every variant in a ProductGroup to carry each property named
  // in variesBy. A tailoring request such as "Custom Fit" is not a supplied size,
  // so it has no size value and was reported as a critical Merchant listings
  // error. Keep it purchasable on the page, but leave it out of the structured data.
  // Only explicit tailoring-request variants are dropped; any other variant stays.
  const isTailoringRequest = (variant: ProductVariantSchemaInput) => {
    const sizeValue = variant.size?.trim() || '';
    return sizeValue
      ? /^(?:custom(?:\s|-)?(?:fit|size|tailor\w*)|made(?:\s|-)to(?:\s|-)measure)$/i.test(sizeValue)
      : /(?:^|[\s—–/-])(?:custom(?:\s|-)?(?:fit|size|tailor\w*)|made(?:\s|-)to(?:\s|-)measure)(?:\s*\/|\s*$)/i.test(variant.name.trim());
  };
  const hasSizeVariants = input.variants.some((variant) => Boolean(variant.size?.trim()) && !isTailoringRequest(variant));
  const schemaVariesBy = [...new Set([
    ...input.variesBy,
    ...(hasSizeVariants ? ['https://schema.org/size'] : []),
  ])];
  const variesBySize = schemaVariesBy.includes('https://schema.org/size');
  const keptVariants = variesBySize
    ? input.variants.filter((variant) => !isTailoringRequest(variant))
    : input.variants;
  const schemaVariants = keptVariants.length > 0 ? keptVariants : input.variants;
  return {
    '@context': 'https://schema.org',
    '@type': 'ProductGroup',
    '@id': groupId,
    name: input.name,
    image: input.image.map(toAbsoluteUrl),
    description: input.description,
    url: input.url,
    brand: { '@type': 'Brand', name: normalizeBrandName(input.brand) },
    category: input.category || 'Clothing > Traditional & Ethnic Wear',
    ...(input.googleProductCategory && { googleProductCategory: input.googleProductCategory }),
    ...(input.material && { material: input.material }),
    ...(input.additionalProperties && input.additionalProperties.length > 0 && {
      additionalProperty: input.additionalProperties.map(({ name, value }) => ({
        '@type': 'PropertyValue',
        name,
        value,
      })),
    }),
    productGroupID: input.productGroupId,
    variesBy: schemaVariesBy,
    ...(groupAggregateRating && { aggregateRating: groupAggregateRating }),
    hasVariant: schemaVariants.map((variant) => ({
      '@type': 'Product',
      '@id': `${variant.url}#product`,
      isVariantOf: { '@id': groupId },
      name: variant.name,
      image: variant.image.map(toAbsoluteUrl),
      description: variant.description,
      ...(variant.sku && { sku: variant.sku }),
      ...(variant.mpn && { mpn: variant.mpn }),
      ...getGtinSchemaProperty(variant.gtin),
      url: variant.url,
      brand: { '@type': 'Brand', name: normalizeBrandName(input.brand) },
      category: input.category || 'Clothing > Traditional & Ethnic Wear',
      ...(variant.color && { color: variant.color }),
      ...(input.material && { material: input.material }),
      ...(input.additionalProperties && input.additionalProperties.length > 0 && {
        additionalProperty: input.additionalProperties.map(({ name, value }) => ({
          '@type': 'PropertyValue',
          name,
          value,
        })),
      }),
      ...(variant.size && { size: variant.size }),
      ...(buildAggregateRating(variant.aggregateRating) && { aggregateRating: buildAggregateRating(variant.aggregateRating) }),
      offers: generateOfferSchema({ ...variant, omitShippingTiming: input.omitShippingTiming }),
    })),
  };
}

export function generateProductSchema(input: ProductSchemaInput) {
  const { schemaPrice } = getSchemaPrices({
    price: input.price,
    compareAtPrice: input.compareAtPrice,
    currency: input.currency,
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${input.url}#product`,
    name: input.name,
    image: input.image,
    description: input.description,
    ...(input.sku && { sku: input.sku }),
    ...(input.mpn && { mpn: input.mpn }),
    ...getGtinSchemaProperty(input.gtin),
    url: input.url,
    brand: { '@type': 'Brand', name: normalizeBrandName(input.brand) },
    category: input.category || 'Clothing > Traditional & Ethnic Wear',
    ...(input.googleProductCategory && { googleProductCategory: input.googleProductCategory }),
    ...(input.color && { color: input.color }),
    ...(input.material && { material: input.material }),
    ...(input.additionalProperties && input.additionalProperties.length > 0 && {
      additionalProperty: input.additionalProperties.map(({ name, value }) => ({
        '@type': 'PropertyValue',
        name,
        value,
      })),
    }),
    ...(input.sizes && input.sizes.length > 0 && { size: input.sizes.length === 1 ? input.sizes[0] : input.sizes.join('/') }),
    ...(buildAggregateRating(input.aggregateRating) && { aggregateRating: buildAggregateRating(input.aggregateRating) }),
    // Always expose the current purchasable price. Do not manufacture sale
    // windows: terms are only valid when backed by a real promotion schedule.
    offers: generateOfferSchema({
      url: input.url,
      price: schemaPrice,
      currency: input.currency,
      availability: input.availability,
      omitShippingTiming: input.omitShippingTiming,
    }),
  };
}

// ─── Breadcrumb Schema ─────────────────────────────────────────────────────

export function generateBreadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

// ─── FAQ Schema ────────────────────────────────────────────────────────────
// Re-enabled per SEO audit Phase 4 (Fix 4.x): FAQPage JSON-LD provides structured
// data for AI engines (Perplexity, ChatGPT) and potential Google rich results.
// Blog posts already emit FAQPage via inline logic — this restores consistency.

export interface FAQItem {
  question: string;
  answer: string;
}

export function generateFaqSchema(faqs: FAQItem[]) {
  if (!faqs || faqs.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(faq => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

// ─── Organization Schema ───────────────────────────────────────────────────

export function generateOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: BRAND_NAME,
    url: SITE_URL,
    logo: BRAND_LOGO_URL,
    description: 'LuxeMia is an online Indian ethnic wear store serving shoppers in seven countries with product details, sizing guidance and tracking after dispatch.',
    address: {
      '@type': 'PostalAddress',
      // Locality is public on-site (Footer: "Philadelphia, PA"). No street
      // address is published on luxemia.shop, so none is declared here.
      addressLocality: 'Philadelphia',
      addressCountry: 'US',
      addressRegion: 'Pennsylvania',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      '@id': `${SITE_URL}/#customer-support`,
      telephone: '+1-215-341-9990',
      contactType: 'customer service',
      email: 'hello@luxemia.shop',
      areaServed: SHIPPING_COUNTRIES,
      // Stated on-site (BrandStory, Returns): phone support in all three.
      availableLanguage: ['English', 'Hindi', 'Gujarati'],
    },
    brand: { '@id': `${SITE_URL}/#brand` },
    // Verified owner-operated profiles. `sameAs` is an entity-identity signal,
    // not a marketing claim: it lets Google and AI engines resolve LuxeMia to a
    // single real business and disambiguates the brand from similarly named
    // entities (e.g. the unrelated "LUXEMIA INC" storefront in Miami, FL).
    // Only add URLs confirmed to resolve to a live, owner-controlled profile.
    sameAs: BRAND_SOCIAL_PROFILES,
    knowsAbout: [
      'Indian Ethnic Wear',
      'Bridal Lehengas',
      'Sarees',
      'Salwar Kameez',
      'Sherwanis',
      'Anarkali Suits',
      'Bridal Wear',
      'Indian Wedding Fashion',
      'NRI Ethnic Wear Shopping',
      'Traditional Indian Textiles',
      'Banarasi Silk',
      'Kanjivaram Sarees',
      'Chikankari Embroidery',
      'Block Printing',
      'Zardozi Work',
      'Indian Wedding Guest Attire',
      'Diwali Outfits',
      'Mehendi Outfits',
      'Custom Tailoring Indian Wear',
    ],
    hasShippingService: generateUsShippingServiceSchema(),
    // No inherited preference-return window: jewelry, Custom Fit and final sale are excluded.
  };
}

// ─── WebPage Schema ────────────────────────────────────────────────────────

/**
 * Generate a WebPage schema for any page.
 * Helps search engines understand the page type, its relationship to the site,
 * and enables rich result features like "Breadcrumbs" in SERP.
 */
export function generateWebPageSchema(options: {
  url: string;
  title: string;
  description: string;
  type?: string;
  breadcrumbs?: Array<{ name: string; url: string }>;
}) {
  const pageType = options.type || 'WebPage';
  const breadcrumbSchema = options.breadcrumbs && options.breadcrumbs.length > 0
    ? generateBreadcrumbSchema(options.breadcrumbs)
    : null;

  return {
    '@context': 'https://schema.org',
    '@type': pageType,
    '@id': options.url,
    url: options.url,
    name: options.title,
    description: options.description,
    isPartOf: { '@id': `${SITE_URL}/#website` },
    ...(breadcrumbSchema && { breadcrumb: breadcrumbSchema }),
  };
}

// ─── SiteNavigationElement Schema ──────────────────────────────────────────

/**
 * Generate a SiteNavigationElement schema for the main site navigation.
 * Helps Google understand site structure for sitelinks and rich results.
 * Emitted once per page (in SEOHead) so crawlers always see the full nav.
 */
export function generateSiteNavigationSchema() {
  const navItems = [
    { name: 'Lehengas', url: '/lehengas' },
    { name: 'Sarees', url: '/sarees' },
    { name: 'Suits', url: '/suits' },
    { name: 'Menswear', url: '/menswear' },
    { name: 'Indo-Western', url: '/indowestern' },
    { name: 'New Arrivals', url: '/new-arrivals' },
    { name: 'Collections', url: '/collections' },
    { name: 'Blog', url: '/blog' },
    { name: 'Our Story', url: '/about' },
  ];

  return {
    '@context': 'https://schema.org',
    '@type': 'SiteNavigationElement',
    name: 'Main Navigation',
    url: SITE_URL,
    hasPart: navItems.map(item => ({
      '@type': 'SiteNavigationElement',
      name: item.name,
      url: `${SITE_URL}${item.url}`,
    })),
  };
}

// ─── Google Product Category Helper ────────────────────────────────────────

export function getGoogleProductCategory(productType?: string, title?: string): string {
  return getMerchantGoogleProductCategory(productType, title);
}

// ─── Image URL Helper ──────────────────────────────────────────────────────

const SHOPIFY_STORE_FILES_WEBP_RE =
  /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0746\/4707\/7035\/files\/([A-Za-z0-9][A-Za-z0-9._-]{0,200})\.webp(?:\?(.*))?$/i;

export function forceJpegForGmc(url: string): string {
  if (!url) return url;
  const shopifyWebp = url.match(SHOPIFY_STORE_FILES_WEBP_RE);
  if (shopifyWebp && !shopifyWebp[1].includes('..')) {
    const versionMatch = (shopifyWebp[2] || '').match(/(?:^|&)v=(\d{1,15})(?:&|$)/);
    const versionSuffix = versionMatch ? `?v=${versionMatch[1]}` : '';
    return `${SITE_URL}/gmc-images/${shopifyWebp[1]}.jpg${versionSuffix}`;
  }
  if (url.includes('cdn.shopify.com') || url.includes('myshopify.com')) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set('format', 'jpg');
      parsed.searchParams.set('width', '1500');
      return parsed.toString();
    } catch {
      const sep = url.includes('?') ? '&' : '?';
      return `${url}${sep}format=jpg&width=1500`;
    }
  }
  if (url.includes('kesimg.b-cdn.net')) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set('format', 'jpg');
      return parsed.toString();
    } catch {
      const sep = url.includes('?') ? '&' : '?';
      return `${url}${sep}format=jpg`;
    }
  }
  if (!url.match(/\.(jpg|jpeg|png|gif)(\?|$)/i) && !url.includes('format=')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}format=jpg`;
  }
  return url;
}
