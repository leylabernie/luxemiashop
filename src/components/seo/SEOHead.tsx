import { serializeJsonLd } from '@/lib/serializeJsonLd.cjs';
import emptyCatalogRoutes from '@/config/emptyCatalogRoutes.json';
import { Helmet } from 'react-helmet-async';
import {
  generateProductSchema,
  generateBreadcrumbSchema,
  generateFaqSchema,
  generateWebPageSchema,
  generateSiteNavigationSchema,
  forceJpegForGmc,
  SITE_URL,
} from '@/lib/schema';
import type { FAQItem as SchemaFAQItem } from '@/lib/schema';
import { clampDescription, clampTitle } from '@/lib/meta/clamp';
import { getCanonicalUrl } from '@/lib/canonicalUrl';

// Re-export FAQItem for consumers that import it from this module
export type FAQItem = SchemaFAQItem;

interface CollectionItem {
  id: string;
  name: string;
  url: string;
  image: string;
  price: string;
  currency: string;
}

interface HreflangAlternate {
  lang: string;
  href: string;
}

interface SEOHeadProps {
  title?: string;
  titleMaxLength?: number;
  description?: string;
  canonical?: string;
  image?: string;
  type?: 'website' | 'product' | 'article' | 'collection';
  product?: {
    name: string;
    price: string;
    currency: string;
    image: string;
    imageAlt?: string;
    description: string;
    availability?: 'InStock' | 'OutOfStock' | 'PreOrder';
    sku?: string;
    gtin?: string;
    mpn?: string;
    originalPrice?: string;
    category?: string;
    brand?: string;
    color?: string;
    material?: string;
    sizes?: string[];
    additionalProperties?: Array<{ name: string; value: string }>;
    googleProductCategory?: string;
    omitShippingTiming?: boolean;
  };
  /** A ProductGroup schema for multi-variant listings, replacing the single Product schema. */
  structuredProduct?: Record<string, unknown>;
  collection?: {
    name: string;
    description: string;
    items: CollectionItem[];
  };
  breadcrumbs?: Array<{ name: string; url: string }>;
  faqs?: FAQItem[];
  noIndex?: boolean;
  noIndexFollow?: boolean;
  localBusiness?: Record<string, unknown>;
  /**
   * Additional JSON-LD schemas to inject (each rendered as its own
   * <script type="application/ld+json"> block). Use for page-specific schemas
   * that don't fit the localBusiness/product/breadcrumb/faq pattern, e.g.
   * OnlineStore, ItemList, etc.
   */
  additionalSchemas?: Record<string, unknown>[];
  hreflang?: HreflangAlternate[];
}

const SEOHead = ({
  title = 'Indian Wedding Lehengas & Sarees Online USA | LuxeMia.shop',
  titleMaxLength,
  description = 'Shop ready-to-ship Indian wedding outfits, bridal lehengas, sarees, suits & sherwanis in the USA. Fast 5–7 day delivery, sizes XS–XXL & Custom Fit.',
  canonical,
  image = 'https://luxemia.shop/images/social/luxemia-brand-preview-2026.jpg',
  type = 'website',
  product,
  structuredProduct,
  // `collection` prop is intentionally not destructured here. It remains in the
  // SEOHeadProps interface for backwards compatibility (callers still pass it),
  // but the ItemList schema is now generated server-side by scripts/prerender.js
  // to avoid a duplicate-ItemList critical error in Google Rich Results.
  breadcrumbs,
  faqs,
  noIndex = false,
  noIndexFollow = false,
  localBusiness,
  additionalSchemas,
  hreflang,
}: SEOHeadProps) => {
  const siteUrl = SITE_URL;
  const seoTitle = clampTitle(title, undefined, type === 'product' ? Infinity : titleMaxLength);
  const seoDescription = clampDescription(description);
  // Canonicals must always resolve to the production apex domain. Using only
  // the pathname prevents Vercel/Lovable preview hosts, query parameters, and
  // legacy domains from becoming canonical. Explicit page canonicals remain
  // preferred; the normalized browser path is a safe fallback for any future
  // route whose component accidentally omits the prop.
  const canonicalSource = canonical
    || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const canonicalUrl = getCanonicalUrl(canonicalSource);
  const canonicalPath = new URL(canonicalUrl).pathname;
  const followWithoutIndex = noIndexFollow || emptyCatalogRoutes.includes(canonicalPath);

  // The current default locale and shipping market remain en-US.
  const hreflangAlternates = hreflang || [
    { lang: 'en-US', href: canonicalUrl },
    { lang: 'x-default', href: canonicalUrl },
  ];
  
  // Convert relative image paths to absolute URLs
  const absoluteImage = image.startsWith('http') ? image : `${siteUrl}${image}`;

  // Use shared forceJpegForGmc from schema.ts for GMC-safe image URLs
  const gmcSafeImage = forceJpegForGmc(absoluteImage);

  // Product Schema — uses shared generateProductSchema from schema.ts
  // Fallbacks ensure required Merchant Listings fields (image, description,
  // offers.price) are always present even when Shopify data is incomplete.
  const productSchema = structuredProduct || (product
    ? generateProductSchema({
        name: product.name,
        image: [forceJpegForGmc(product.image || absoluteImage)],
        description:
          (product.description && product.description.trim().length > 0)
            ? product.description
            : `Shop the ${product.name} at LuxeMia — Indian ethnic wear online with tracked shipping to seven supported countries.`,
        sku: product.sku || '',
        gtin: product.gtin,
        mpn: product.mpn,
        url: canonicalUrl,
        brand: product.brand,
        category: product.category,
        googleProductCategory: product.googleProductCategory,
        color: product.color,
        material: product.material,
        sizes: product.sizes,
        additionalProperties: product.additionalProperties,
        price: product.price,
        compareAtPrice: product.originalPrice || null,
        currency: product.currency || 'USD',
        availability: product.availability === 'InStock' ? 'InStock' : 'OutOfStock',
        omitShippingTiming: product.omitShippingTiming,
      })
    : null);

  // Breadcrumb Schema — uses shared generateBreadcrumbSchema from schema.ts
  const breadcrumbSchema = breadcrumbs
    ? generateBreadcrumbSchema(breadcrumbs)
    : null;

  // FAQ Schema — uses shared generateFaqSchema from schema.ts
  const faqSchema = faqs && faqs.length > 0
    ? generateFaqSchema(faqs)
    : null;

  // WebPage Schema — helps search engines understand page context
  const webPageSchema = generateWebPageSchema({
    url: canonicalUrl,
    title: seoTitle,
    description: seoDescription,
  });

  // SiteNavigationElement Schema — helps Google understand site structure for sitelinks
  const siteNavSchema = generateSiteNavigationSchema();

  // NOTE: ItemList schema for collection pages is now generated server-side
  // by scripts/prerender.js and injected into the prerendered HTML at build
  // time. This client-side injection was removed because it produced a
  // DUPLICATE ItemList on every collection page (one server-rendered, one
  // client-injected via react-helmet-async), which Google Rich Results flags
  // as a critical error: "Multiple ListItem elements defined on page".

  return (
    <Helmet>
      {/* Primary Meta Tags */}
      <title>{seoTitle}</title>
      <meta name="title" content={seoTitle} />
      <meta name="description" content={seoDescription} />
      {noIndex && <meta name="robots" content="noindex, nofollow" />}
      {!noIndex && followWithoutIndex && <meta name="robots" content="noindex, follow" />}
      {!noIndex && !followWithoutIndex && <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />}

      {/* Canonical URL */}
      <link rel="canonical" href={canonicalUrl} />

      {/* Hreflang tags for international pages */}
      {hreflangAlternates.map((alt) => (
        <link key={alt.lang} rel="alternate" hrefLang={alt.lang} href={alt.href} />
      ))}

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={seoTitle} />
      <meta property="og:description" content={seoDescription} />
      <meta property="og:image" content={product ? gmcSafeImage : absoluteImage} />
      <meta property="og:image:alt" content={product?.imageAlt?.trim() || product?.name || seoTitle} />
      {/* Only the known brand fallback has verified fixed dimensions. Product
          URLs may be resized or retain their original aspect ratio. */}
      {!product && absoluteImage === 'https://luxemia.shop/images/social/luxemia-brand-preview-2026.jpg' && (
        <>
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
        </>
      )}
      <meta property="og:site_name" content="LuxeMia" />
      <meta property="og:locale" content="en_US" />

      {/* Product-specific Open Graph */}
      {product && (
        <>
          <meta property="product:price:amount" content={product.price} />
          <meta property="product:price:currency" content={product.currency} />
          {product.originalPrice && product.originalPrice !== product.price && (
            <meta property="product:sale_price:amount" content={product.price} />
          )}
          {product.originalPrice && product.originalPrice !== product.price && (
            <meta property="product:sale_price:currency" content={product.currency} />
          )}
          <meta property="product:original_price:amount" content={product.originalPrice || product.price} />
          <meta property="product:original_price:currency" content={product.currency} />
          <meta property="product:availability" content={product.availability === 'InStock' ? 'in stock' : 'out of stock'} />
          <meta property="product:brand" content={product.brand || 'LuxeMia'} />
          <meta property="product:condition" content="new" />
          {product.category && <meta property="product:category" content={product.category} />}
          {product.color && <meta property="product:color" content={product.color} />}
          {product.material && <meta property="product:material" content={product.material} />}
        </>
      )}

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:url" content={canonicalUrl} />
      <meta name="twitter:title" content={seoTitle} />
      <meta name="twitter:description" content={seoDescription} />
      <meta name="twitter:image:alt" content={product?.imageAlt?.trim() || product?.name || seoTitle} />
      <meta name="twitter:image" content={product ? gmcSafeImage : absoluteImage} />
      <meta name="twitter:site" content="@LuxeMia" />
      {product && <meta name="twitter:label1" content="Price" />}
      {product && <meta name="twitter:data1" content={`${product.currency} ${product.price}`} />}

      {/* Additional Meta */}
      <meta name="author" content="LuxeMia" />

      {/* Structured Data — only page-specific schemas (Organization & WebSite are in index.html) */}
      {localBusiness && (
        <script type="application/ld+json">
          {serializeJsonLd(localBusiness)}
        </script>
      )}
      {additionalSchemas && additionalSchemas.map((schema, i) => (
        <script key={`additional-schema-${i}`} type="application/ld+json">
          {serializeJsonLd(schema)}
        </script>
      ))}
      {productSchema && (
        <script type="application/ld+json">
          {serializeJsonLd(productSchema)}
        </script>
      )}
      {breadcrumbSchema && (
        <script type="application/ld+json">
          {serializeJsonLd(breadcrumbSchema)}
        </script>
      )}
      {faqSchema && (
        <script type="application/ld+json">
          {serializeJsonLd(faqSchema)}
        </script>
      )}
      {/* WebPage + SiteNavigation schemas — emitted on every page for sitelinks & rich results */}
      <script type="application/ld+json">
        {serializeJsonLd(webPageSchema)}
      </script>
      <script type="application/ld+json">
        {serializeJsonLd(siteNavSchema)}
      </script>
    </Helmet>
  );
};

export default SEOHead;
