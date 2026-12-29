import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { fetchProductLookupByHandle, type ShopifyProduct } from '@/lib/shopify';
import { sanitizeProductTitle } from '@/lib/productDescriptionEnrichment';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { BlogFeaturedProduct } from '@/data/blogPosts';

interface BlogEmbeddedProductsProps {
  products: BlogFeaturedProduct[];
  heading?: string;
  subheading?: string;
}

const formatUsd = (amount: number | string, currency = 'USD'): string => {
  const num = typeof amount === 'string' ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return '';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(num);
};

/**
 * Renders live Shopify product cards inside buyer-guide blog posts.
 * Starts with verified catalog snapshot data for instant paint/SSR, then
 * refreshes each product directly from the live Shopify Storefront API.
 */
export const BlogEmbeddedProducts = ({
  products,
  heading = 'Shop These Featured Outfits',
  subheading = 'Pulled directly from our Shopify catalog with live pricing and direct links to each outfit page.',
}: BlogEmbeddedProductsProps) => {
  const [liveProducts, setLiveProducts] = useState<Record<string, ShopifyProduct['node']>>({});

  useEffect(() => {
    let cancelled = false;

    const loadLiveProducts = async () => {
      const results = await Promise.all(
        products.map(async (item) => {
          try {
            const lookup = await fetchProductLookupByHandle(item.handle);
            if (lookup.status === 'found') {
              return [item.handle, lookup.product] as const;
            }
          } catch {
            // Retain verified catalog fallback when live Storefront lookup is unavailable
          }
          return null;
        }),
      );

      if (cancelled) return;
      const next: Record<string, ShopifyProduct['node']> = {};
      for (const entry of results) {
        if (entry) next[entry[0]] = entry[1];
      }
      if (Object.keys(next).length > 0) {
        setLiveProducts(next);
      }
    };

    void loadLiveProducts();
    return () => {
      cancelled = true;
    };
  }, [products]);

  if (!products.length) return null;

  return (
    <section
      aria-label={heading}
      data-testid="blog-embedded-products"
      className="not-prose my-10 rounded-xl border border-border bg-secondary/20 p-5 sm:p-6"
    >
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Live Shopify Catalog Picks
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
          {heading}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{subheading}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {products.map((item) => {
          const live = liveProducts[item.handle];
          const title = live ? sanitizeProductTitle(live.title) : item.title;
          const imageUrl = live?.images?.edges?.[0]?.node?.url || item.image;
          const priceAmount = live?.priceRange?.minVariantPrice?.amount ?? item.price.toFixed(2);
          const currencyCode = live?.priceRange?.minVariantPrice?.currencyCode ?? 'USD';
          const formattedPrice = formatUsd(priceAmount, currencyCode);

          return (
            <article
              key={item.handle}
              className="group flex flex-col overflow-hidden rounded-lg border border-border bg-background shadow-sm transition-shadow hover:shadow-md"
            >
              <Link
                to={`/product/${item.handle}`}
                className="relative block aspect-[3/4] overflow-hidden bg-muted"
              >
                <img
                  src={imageUrl}
                  alt={title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                />
                {item.badge && (
                  <Badge className="absolute left-3 top-3 bg-background/90 text-foreground backdrop-blur-sm">
                    {item.badge}
                  </Badge>
                )}
              </Link>

              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-1.5">
                  <Link
                    to={`/product/${item.handle}`}
                    className="line-clamp-2 text-sm font-semibold leading-snug text-foreground transition-colors hover:text-primary"
                  >
                    {title}
                  </Link>
                  {item.highlight && (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.highlight}
                    </p>
                  )}
                  <p className="text-base font-semibold text-foreground">
                    {formattedPrice}
                  </p>
                </div>

                <Button asChild className="w-full gap-2">
                  <Link to={`/product/${item.handle}`}>
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Shop This Outfit
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};

export default BlogEmbeddedProducts;
