import { canPromoteCollection } from '@/lib/collectionPromotion';
import { fetchAllProducts } from "@/lib/shopify";
// Product URLs come only from the live Shopify catalog. This keeps the sitemap
// aligned with middleware, which validates /product/{handle} through Shopify,
// and excludes local or database-only records that would resolve to 404.

interface SitemapProduct {
  handle: string;
  title: string;
  category: string;
  images: string[];
  lastmod?: string;
}


// Static pages configuration — only real, indexable pages (no noIndex, no redirects)
export const staticPages = [
  // Core navigation
  { loc: '/', changefreq: 'daily', priority: '1.0', title: 'Home' },
  { loc: '/collections', changefreq: 'daily', priority: '0.9', title: 'All Collections' },
  // Main category pages
  { loc: '/lehengas', changefreq: 'daily', priority: '0.9', title: 'Lehengas' },
  { loc: '/sarees', changefreq: 'daily', priority: '0.9', title: 'Sarees' },
  { loc: '/jewelry', changefreq: 'daily', priority: '0.9', title: 'Jewelry' },
  { loc: '/collections/bridal-lehengas', changefreq: 'daily', priority: '0.9', title: 'Bridal Lehengas' },
  { loc: '/collections/party-wear-lehengas', changefreq: 'daily', priority: '0.9', title: 'Party-Wear Lehengas' },
  { loc: '/collections/organza-lehengas', changefreq: 'weekly', priority: '0.8', title: 'Organza Lehengas' },
  { loc: '/collections/banarasi-sarees', changefreq: 'weekly', priority: '0.9', title: 'Banarasi Sarees' },
  { loc: '/collections/wedding-sarees', changefreq: 'daily', priority: '0.9', title: 'Wedding Guest & Reception Sarees' },
  { loc: '/collections/designer-sarees', changefreq: 'daily', priority: '0.9', title: 'Designer Sarees' },
  { loc: '/collections/silk-sarees', changefreq: 'daily', priority: '0.9', title: 'Silk Sarees' },
  { loc: '/collections/kanchipuram-sarees', changefreq: 'daily', priority: '0.9', title: 'Kanchipuram Sarees' },
  { loc: '/collections/anarkali-suits', changefreq: 'daily', priority: '0.9', title: 'Anarkali Suits' },
  { loc: '/collections/sharara-suits', changefreq: 'daily', priority: '0.9', title: 'Sharara Suits' },
  { loc: '/collections/ready-to-wear-palazzo-suits', changefreq: 'weekly', priority: '0.8', title: 'Ready-to-Wear Palazzo Suits' },
  { loc: '/collections/blouses', changefreq: 'daily', priority: '0.8', title: 'Saree & Lehenga Blouses' },
  { loc: '/collections/couple-outfits', changefreq: 'daily', priority: '0.8', title: 'Indian Couple Outfits' },
  { loc: '/collections/bridal-party-outfits', changefreq: 'daily', priority: '0.9', title: 'Bridesmaid & Maid of Honor Outfits' },
  { loc: '/collections/bollywood-inspired-indian-outfits', changefreq: 'daily', priority: '0.9', title: 'Bollywood-Inspired Indian Outfits' },
  { loc: '/collections/customizable-indian-outfits', changefreq: 'weekly', priority: '0.9', title: 'Customizable Indian Outfits' },
  { loc: '/suits', changefreq: 'daily', priority: '0.9', title: 'Salwar Kameez & Suits' },
  { loc: '/menswear', changefreq: 'daily', priority: '0.9', title: 'Menswear' },
  { loc: '/indowestern', changefreq: 'daily', priority: '0.8', title: 'Indo-Western' },
  { loc: '/kids', changefreq: 'daily', priority: '0.8', title: 'Kids Indian Ethnic Wear' },
  { loc: '/ready-to-ship', changefreq: 'daily', priority: '0.9', title: 'Ready-to-Ship Styles' },
  { loc: '/new-arrivals', changefreq: 'daily', priority: '0.8', title: 'New Arrivals' },
  { loc: '/videos', changefreq: 'daily', priority: '0.8', title: 'Shop by Video' },
  // Occasion landing pages — high buyer-intent SEO
  { loc: '/collections/diwali-outfits', changefreq: 'weekly', priority: '0.9', title: 'Diwali Outfits 2026' },
  { loc: '/collections/wedding-guest-outfits', changefreq: 'weekly', priority: '0.9', title: 'Indian Wedding Guest Outfits' },
  { loc: '/collections/mehendi-outfits', changefreq: 'weekly', priority: '0.9', title: 'Mehendi Ceremony Outfits' },
  { loc: '/collections/eid-outfits', changefreq: 'weekly', priority: '0.9', title: 'Eid Outfits 2026' },
  { loc: '/collections/navratri-outfits', changefreq: 'weekly', priority: '0.9', title: 'Navratri Outfits — Chaniya Choli & Garba' },
  { loc: '/collections/haldi-outfits', changefreq: 'weekly', priority: '0.9', title: 'Haldi Ceremony Outfits' },
  // Brand & editorial
  { loc: '/about', changefreq: 'monthly', priority: '0.6', title: 'About LuxeMia' },
  { loc: '/blog', changefreq: 'weekly', priority: '0.7', title: 'Blog' },
  { loc: '/authors/luxemia-editorial-team', changefreq: 'monthly', priority: '0.4', title: 'LuxeMia Editorial Team' },
  // NRI landing pages
  { loc: '/nri', changefreq: 'monthly', priority: '0.7', title: 'Indian Ethnic Wear for NRIs' },
  { loc: '/indian-ethnic-wear-usa', changefreq: 'weekly', priority: '0.8', title: 'Indian Ethnic Wear USA' },
  // Customer service
  { loc: '/contact', changefreq: 'monthly', priority: '0.5', title: 'Contact' },
  { loc: '/faq', changefreq: 'monthly', priority: '0.5', title: 'FAQ' },
  { loc: '/shipping', changefreq: 'monthly', priority: '0.5', title: 'Shipping Policy' },
  { loc: '/returns', changefreq: 'monthly', priority: '0.4', title: 'Returns Policy' },
  { loc: '/size-guide', changefreq: 'monthly', priority: '0.5', title: 'Size Guide' },
  { loc: '/sizing-measurements-guide', changefreq: 'monthly', priority: '0.5', title: 'Measurement Worksheet' },
  { loc: '/care-guide', changefreq: 'monthly', priority: '0.5', title: 'Care Guide' },
  // Legal
  { loc: '/privacy', changefreq: 'yearly', priority: '0.3', title: 'Privacy Policy' },
  { loc: '/terms', changefreq: 'yearly', priority: '0.3', title: 'Terms & Conditions' },
].filter(page => canPromoteCollection(page.loc));

// Fetch all products for sitemap.
// Uses LIVE Shopify data instead of hardcoded local product data files
// (which were stale and causing the sitemap to advertise deleted products).
// If Shopify fails, no database-only or variant URLs are advertised.
export const fetchAllSitemapProducts = async (): Promise<SitemapProduct[]> => {
  const products: SitemapProduct[] = [];

  // 1. Fetch live products from Shopify Storefront API
  try {
    const shopifyProducts = await fetchAllProducts();
    shopifyProducts.forEach(({ node }) => {
      // A sitemap advertises parent products only, never query, hash or slash variants.
      if (typeof node.handle !== 'string' || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(node.handle)) return;
      products.push({
        handle: node.handle,
        title: node.title,
        category: node.productType || 'Ethnic Wear',
        images: node.images.edges.map(e => e.node.url),
      });
    });
  } catch (err) {
    console.error('dynamicSitemap: Failed to fetch from Shopify:', err);
  }

  // Only live Shopify products are included. Database-only scraped records can resolve to 404 in middleware.
  return products;
};

// Escape XML special characters
const escapeXml = (str: string): string => {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

// Format date for sitemap
const formatDate = (date: Date | string): string => {
  const d = new Date(date);
  return d.toISOString().split('T')[0];
};

// Generate image tags for a product
const generateImageTags = (images: string[], title: string, category: string): string => {
  if (!images || images.length === 0) return '';
  
  return images.map(imageUrl => `
      <image:image>
        <image:loc>${escapeXml(imageUrl)}</image:loc>
        <image:title>${escapeXml(title)}</image:title>
        <image:caption>${escapeXml(`${title} - ${category} | LuxeMia`)}</image:caption>
      </image:image>`).join('');
};

// Generate full XML sitemap
export const generateXmlSitemap = async (baseUrl: string = 'https://luxemia.shop'): Promise<string> => {
  const today = formatDate(new Date());
  const products = await fetchAllSitemapProducts();

  // Static pages XML
  const staticPagesXml = staticPages.map(page => `
  <url>
    <loc>${baseUrl}${page.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`).join('');

  // Products XML with images
  const productsXml = products.map(product => {
    const imageTags = generateImageTags(product.images, product.title, product.category);
    const lastmod = product.lastmod ? formatDate(product.lastmod) : today;
    
    return `
  <url>
    <loc>${baseUrl}/product/${escapeXml(product.handle)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>${imageTags}
  </url>`;
  }).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticPagesXml}
${productsXml}
</urlset>`;
};

// Get product count for stats
export const getSitemapStats = async (): Promise<{ totalProducts: number; totalPages: number }> => {
  const products = await fetchAllSitemapProducts();
  return {
    totalProducts: products.length,
    totalPages: staticPages.length + products.length,
  };
};
