#!/usr/bin/env node
/**
 * Generate sitemap.xml within the approved live URL inventory.
 *
 * This script fetches all products from the Shopify Storefront API and
 * generates a complete sitemap.xml including:
 * - All static pages (home, category, info, legal, blog)
 * - Approved product pages that are still present in Shopify and this build
 * - All blog post URLs
 *
 * Run: node scripts/generate-sitemap.cjs
 * Automatically run during: npm run build
 */

const fs = require('fs');
const path = require('path');
const { fetchCompleteStorefrontCatalog } = require('./storefront-catalog.cjs');

const SITE_URL = 'https://luxemia.shop';
const SHOPIFY_STOREFRONT_URL = 'https://lovable-project-zlh0w.myshopify.com/api/2025-10/graphql.json';
const SHOPIFY_STOREFRONT_TOKEN = process.env.SHOPIFY_STOREFRONT_TOKEN || '';
const PRERENDER_DIR = path.resolve(__dirname, '../dist/_prerender');
const PRERENDER_MANIFEST_PATH = path.join(PRERENDER_DIR, 'manifest.json');
const APPROVED_INVENTORY_PATH = path.resolve(__dirname, 'approved-sitemap-inventory.json');
const retirement = require('./product-retirement-20260908.json');
const emptyCatalogRoutes = new Set(require('../src/config/emptyCatalogRoutes.json'));
const { GONE_ROUTES } = require('../src/lib/manualGoneRoutes.cjs');
const reversibleArchives = require('../src/data/reversiblyArchivedProductHandles.json');
const legacyGoneHandles = require('../src/data/legacyGoneProductHandles.json');
const MIN_APPROVED_SITEMAP_URL_COUNT = retirement.retained.filter(product => product.handle !== 'luxemia-tailoring-saree-finishing-add-ons').length;
const HIDDEN_BILLING_PRODUCT_HANDLES = new Set([
  'luxemia-tailoring-saree-finishing-add-ons',
]);
if (!SHOPIFY_STOREFRONT_TOKEN) {
  console.warn('[sitemap] WARNING: SHOPIFY_STOREFRONT_TOKEN is not set; safe sitemap generation will fail.');
}

// Minimal query — we only need handle, title, image, and updatedAt for sitemap
const ALL_PRODUCTS_QUERY = `
  query GetAllProducts($first: Int!, $after: String) {
    products(first: $first, after: $after, sortKey: UPDATED_AT, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          handle
          title
          updatedAt
          productType
          images(first: 1) {
            edges {
              node {
                url
                altText
              }
            }
          }
        }
      }
    }
  }
`;

// ─── Static Pages ──────────────────────────────────────────────────────────

const staticPages = [
  { loc: '/', changefreq: 'daily', priority: '1.0' },
  { loc: '/collections', changefreq: 'daily', priority: '0.9' },
  { loc: '/collections/organza-lehengas', changefreq: 'weekly', priority: '0.8', reviewedAssortment: true },
  { loc: '/collections/mirror-work-lehengas', changefreq: 'weekly', priority: '0.8', reviewedAssortment: true },
  { loc: '/collections/banarasi-sarees', changefreq: 'weekly', priority: '0.8' },
  { loc: '/collections/ready-to-wear-palazzo-suits', changefreq: 'weekly', priority: '0.8' },
  { loc: '/collections/blouses', changefreq: 'daily', priority: '0.8' },
  { loc: '/collections/couple-outfits', changefreq: 'daily', priority: '0.8' },
  // NOTE: '/products' removed — it 301-redirects to /collections.
  // Including redirected URLs in the sitemap is a GSC error ("Page with redirect").
  { loc: '/about', changefreq: 'monthly', priority: '0.6' },
  { loc: '/sitemap', changefreq: 'weekly', priority: '0.4' },
  { loc: '/lookbook', changefreq: 'monthly', priority: '0.7' },
  { loc: '/lehengas', changefreq: 'daily', priority: '0.9' },
  { loc: '/sarees', changefreq: 'daily', priority: '0.9' },
  { loc: '/jewelry', changefreq: 'daily', priority: '0.9' },
  { loc: '/kids', changefreq: 'daily', priority: '0.8' },
  { loc: '/videos', changefreq: 'daily', priority: '0.8' },
  { loc: '/collections/customizable-indian-outfits', changefreq: 'weekly', priority: '0.9' },
  // Intentionally empty collections remain excluded by emptyCatalogRoutes.json.
  // Restocked routes must also pass this build's prerender/indexability checks.
  { loc: '/collections/sharara-suits', changefreq: 'daily', priority: '0.9' },
  // Restocked 2026-12-22 (Purple Viscose Jacquard Gharara Suit ACTIVE); prerender validation enforces indexability.
  { loc: '/collections/gharara-suits', changefreq: 'daily', priority: '0.9' },
  // Restocked 2026-10-15; existing prerender validation enforces indexability and self-canonical.
  { loc: '/collections/anarkali-suits', changefreq: 'daily', priority: '0.9' },
  // Active again; existing prerender validation enforces indexability and self-canonical.
  { loc: '/collections/wedding-sarees', changefreq: 'daily', priority: '0.9' },
  { loc: '/collections/designer-sarees', changefreq: 'daily', priority: '0.9' },
  { loc: '/collections/silk-sarees', changefreq: 'daily', priority: '0.9' },
  { loc: '/collections/bridal-lehengas', changefreq: 'daily', priority: '0.9' },
  { loc: '/collections/party-wear-lehengas', changefreq: 'daily', priority: '0.9' },
  { loc: '/suits', changefreq: 'daily', priority: '0.9' },
  { loc: '/menswear', changefreq: 'daily', priority: '0.9' },
  { loc: '/indowestern', changefreq: 'daily', priority: '0.8' },
  { loc: '/new-arrivals', changefreq: 'daily', priority: '0.8' },
  { loc: '/ready-to-ship', changefreq: 'daily', priority: '0.9' },
  { loc: '/nri', changefreq: 'monthly', priority: '0.8' },
  { loc: '/indian-ethnic-wear-usa', changefreq: 'monthly', priority: '0.8' },
  // '/indian-ethnic-wear-canada' is intentionally omitted because it 301s to
  // /nri. Sitemaps must contain final, canonical 200 URLs only.
  { loc: '/wedding-party-orders', changefreq: 'monthly', priority: '0.8' },
  { loc: '/contact', changefreq: 'monthly', priority: '0.5' },
  { loc: '/faq', changefreq: 'monthly', priority: '0.5' },
  { loc: '/shipping', changefreq: 'monthly', priority: '0.4' },
  { loc: '/shipping/united-states', changefreq: 'monthly', priority: '0.6' },
  { loc: '/shipping/canada', changefreq: 'monthly', priority: '0.6' },
  { loc: '/shipping/united-kingdom', changefreq: 'monthly', priority: '0.6' },
  { loc: '/shipping/australia', changefreq: 'monthly', priority: '0.6' },
  { loc: '/pages/shipping-customs', changefreq: 'monthly', priority: '0.4' },
  { loc: '/returns', changefreq: 'monthly', priority: '0.4' },
  { loc: '/alterations', changefreq: 'monthly', priority: '0.5' },
  { loc: '/size-guide', changefreq: 'monthly', priority: '0.5' },
  { loc: '/sizing-measurements-guide', changefreq: 'monthly', priority: '0.8' },
  { loc: '/care-guide', changefreq: 'monthly', priority: '0.5' },
  { loc: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { loc: '/terms', changefreq: 'yearly', priority: '0.3' },
  { loc: '/us-support', changefreq: 'monthly', priority: '0.5' },
  { loc: '/editorial-policy', changefreq: 'yearly', priority: '0.4' },
  { loc: '/review-policy', changefreq: 'yearly', priority: '0.4' },
  { loc: '/festive-wear', changefreq: 'weekly', priority: '0.8' },
  { loc: '/indian-wedding-guest-outfits', changefreq: 'weekly', priority: '0.8' },
  { loc: '/wedding-events', changefreq: 'weekly', priority: '0.8' },
  { loc: '/shop-by-fulfillment', changefreq: 'weekly', priority: '0.7' },
  { loc: '/shop-by-fulfillment/ready-to-ship', changefreq: 'daily', priority: '0.8' },
  { loc: '/shop-by-fulfillment/made-to-order', changefreq: 'weekly', priority: '0.7' },
  { loc: '/shop-by-fulfillment/customizable-outfits', changefreq: 'weekly', priority: '0.8' },
  { loc: '/blog', changefreq: 'weekly', priority: '0.8' },
  { loc: '/blog/indian-wedding-guest-attire', changefreq: 'monthly', priority: '0.7' },
  { loc: '/blog/indian-textiles-and-embroidery', changefreq: 'monthly', priority: '0.7' },
  { loc: '/blog/weddings-festivals', changefreq: 'monthly', priority: '0.7' },
  { loc: '/blog/fit-sizing-and-garment-care', changefreq: 'monthly', priority: '0.7' },
  { loc: '/blog/designer-profiles', changefreq: 'monthly', priority: '0.7' },
  { loc: '/blog/cultural-context', changefreq: 'monthly', priority: '0.7' },
  { loc: '/authors/luxemia-editorial-team', changefreq: 'monthly', priority: '0.4' },
  { loc: '/press', changefreq: 'monthly', priority: '0.5' },
  // Occasion landing pages
  { loc: '/collections/diwali-outfits', changefreq: 'weekly', priority: '0.9' },
  { loc: '/collections/wedding-guest-outfits', changefreq: 'weekly', priority: '0.9' },
  { loc: '/collections/mehendi-outfits', changefreq: 'weekly', priority: '0.9' },
  { loc: '/collections/haldi-outfits', changefreq: 'weekly', priority: '0.9' },
  { loc: '/collections/eid-outfits', changefreq: 'weekly', priority: '0.9' },
].filter(page => !emptyCatalogRoutes.has(page.loc) && (!page.reviewedAssortment || hasIndexableReviewedAssortment(page.loc)));

const reviewedCollectionPaths = ['/collections/organza-lehengas', '/collections/mirror-work-lehengas'];

function reviewedAssortmentState(routePath) {
  const htmlPath = path.join(PRERENDER_DIR, `${routePath}.html`);
  if (!fs.existsSync(htmlPath)) return 'invalid';
  const html = fs.readFileSync(htmlPath, 'utf8');
  const payload = html.match(/window\.__INITIAL_DATA__\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/);
  if (!payload) return 'invalid';
  let data;
  try { data = JSON.parse(payload[1]); } catch { return 'invalid'; }
  if (data.category !== `collection:${routePath.split('/').pop()}` || !Array.isArray(data.products)) return 'invalid';
  const noindex = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(html);
  const canonicals = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map(match => match[0]).filter(tag => /\brel\s*=\s*["']canonical["']/i.test(tag))
    .map(tag => tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1]);
  const selfCanonical = canonicals.length === 1 && canonicals[0] === `${SITE_URL}${routePath}`;
  if (!selfCanonical) return 'invalid';
  if (data.products.length === 0 && noindex) return 'empty';
  return data.products.length > 0 && !noindex && /href=["']\/product\//.test(html) ? 'indexable' : 'invalid';
}

function hasIndexableReviewedAssortment(routePath) {
  return reviewedAssortmentState(routePath) === 'indexable';
}



// Parse the compact published blogPosts.ts source for sitemap inclusion.
function parseBlogSlugs() {
  const blogPostsPath = path.join(__dirname, '..', 'src', 'data', 'blogPosts.ts');
  const recoveredBlogPostsPath = path.join(__dirname, '..', 'src', 'data', 'recoveredBlogPosts.ts');
  const seoGrowthBlogPostsPath = path.join(__dirname, '..', 'src', 'data', 'seoGrowthBlogPosts.ts');
  const semanticCommerceGuidesPath = path.join(__dirname, '..', 'src', 'data', 'semanticCommerceGuides.ts');
  const files = [blogPostsPath, recoveredBlogPostsPath, seoGrowthBlogPostsPath, semanticCommerceGuidesPath];
  const slugs = [];
  const excludedSlugs = new Set();
  const publishedSlugs = new Set();

  if (fs.existsSync(blogPostsPath)) {
    const blogSource = fs.readFileSync(blogPostsPath, 'utf8');
    const excludedBlock = blogSource.match(/UNPUBLISHED_BLOG_SLUGS\s*=\s*\[([\s\S]*?)\]\s*as const/);
    if (excludedBlock) {
      const valueRegex = /['"]([^'"]+)['"]/g;
      let excludedMatch;
      while ((excludedMatch = valueRegex.exec(excludedBlock[1])) !== null) {
        excludedSlugs.add(excludedMatch[1]);
      }
    }
    const publishedBlock = blogSource.match(/PUBLISHED_BLOG_SLUGS\s*=\s*\[([\s\S]*?)\]\s*as const/);
    if (publishedBlock) {
      const valueRegex = /['"]([^'"]+)['"]/g;
      let publishedMatch;
      while ((publishedMatch = valueRegex.exec(publishedBlock[1])) !== null) {
        publishedSlugs.add(publishedMatch[1]);
      }
    }
  }
  for (const filePath of files) {
    if (!fs.existsSync(filePath)) { continue; }
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const slugRegex = /["']?slug["']?\s*:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = slugRegex.exec(fileContent)) !== null) {
      if (publishedSlugs.has(match[1]) && !excludedSlugs.has(match[1])) {
        slugs.push(match[1]);
      }
    }
  }
  console.log(`[sitemap] Parsed ${slugs.length} allowlisted blog slugs`);
  return slugs.map(slug => `/blog/${slug}`);
}

// Blog posts — auto-parsed from src/data/blogPosts.ts
const blogPosts = parseBlogSlugs();

// ─── Helpers ────────────────────────────────────────────────────────────────

function sanitizeProductTitle(value) {
  return (value || '')
    .replace(/^buy\s+/i, '')
    .replace(/\s*(?:[|–—-]\s*)?ready[-\s]?to[-\s]?ship\b/gi, '')
    .replace(/\s*(?:[|–—-]\s*)?handcrafted indian bridal luxury\b/gi, '')
    .replace(/\bhandcrafted\s+/gi, '')
    .replace(/\s*[|–—-]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeXml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function forceJpeg(url) {
  if (!url) return url;
  const shopifyWebp = url.match(
    /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0746\/4707\/7035\/files\/([A-Za-z0-9][A-Za-z0-9._-]{0,200})\.webp(?:\?(.*))?$/i
  );
  if (shopifyWebp && !shopifyWebp[1].includes('..')) {
    const versionMatch = (shopifyWebp[2] || '').match(/(?:^|&)v=(\d{1,15})(?:&|$)/);
    const versionSuffix = versionMatch ? `?v=${versionMatch[1]}` : '';
    return `${SITE_URL}/gmc-images/${shopifyWebp[1]}.jpg${versionSuffix}`;
  }
  if (url.includes('cdn.shopify.com') || url.includes('myshopify.com')) {
    const clean = url.replace(/[&?]format=\w+/g, '');
    const sep = clean.includes('?') ? '&' : '?';
    return `${clean}${sep}format=jpg&width=1200`;
  }
  return url;
}

// ─── Built-output validation ────────────────────────────────────────────────

function prerenderFileForPath(routePath) {
  if (routePath === '/') return path.join(PRERENDER_DIR, 'index.html');
  return path.join(PRERENDER_DIR, `${routePath.slice(1)}.html`);
}

function expectedCanonical(routePath) {
  return routePath === '/' ? `${SITE_URL}/` : `${SITE_URL}${routePath}`;
}

function validatePrerenderedRoute(routePath, manifestRoutes, exactRedirectSources) {
  if (routePath.startsWith('/product/') && !/^\/product\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(routePath)) {
    throw new Error(`Noncanonical product path in sitemap: ${routePath}`);
  }
  if (/[?#]/.test(routePath) || (routePath !== '/' && routePath.endsWith('/'))) {
    throw new Error(`Noncanonical page path in sitemap: ${routePath}`);
  }
  if (exactRedirectSources.has(routePath)) {
    throw new Error(`Sitemap route is an exact redirect source: ${routePath}`);
  }
  if (!manifestRoutes.has(routePath)) {
    throw new Error(`Sitemap route is missing from the newly built prerender manifest: ${routePath}`);
  }

  const htmlPath = prerenderFileForPath(routePath);
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`Sitemap route has no newly built prerender file: ${routePath}`);
  }

  const html = fs.readFileSync(htmlPath, 'utf8');
  const canonicals = [...html.matchAll(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["'][^>]*>/gi)]
    .map((match) => match[1]);
  const robots = [...html.matchAll(/<meta\s+name=["']robots["']\s+content=["']([^"']+)["'][^>]*>/gi)]
    .map((match) => match[1]);

  if (canonicals.length !== 1 || canonicals[0] !== expectedCanonical(routePath)) {
    throw new Error(
      `Sitemap route must have one self-canonical (${expectedCanonical(routePath)}): ${routePath} ` +
      `(found ${canonicals.join(', ') || 'none'})`
    );
  }
  if (robots.length !== 1 || /noindex/i.test(robots[0])) {
    throw new Error(
      `Sitemap route must have one indexable robots directive: ${routePath} ` +
      `(found ${robots.join(', ') || 'none'})`
    );
  }
}

/**
 * Non-throwing form of validatePrerenderedRoute.
 *
 * Approved routes must pass validation or the build fails (unchanged). Newly
 * discovered Shopify products are different: a product added minutes before a
 * build may legitimately have no prerendered output yet, and that must not
 * break the deploy. Those candidates are skipped with a reason instead.
 */
function prerenderRouteFailure(routePath, manifestRoutes, exactRedirectSources) {
  try {
    validatePrerenderedRoute(routePath, manifestRoutes, exactRedirectSources);
    return null;
  } catch (error) {
    return error.message;
  }
}

// ─── Shopify API Fetch ──────────────────────────────────────────────────────

async function fetchAllProducts() {
  const products = await fetchCompleteStorefrontCatalog({
    url: SHOPIFY_STOREFRONT_URL,
    token: SHOPIFY_STOREFRONT_TOKEN,
    query: ALL_PRODUCTS_QUERY,
    fetchImpl: fetch,
  });
  return products.filter(product => !HIDDEN_BILLING_PRODUCT_HANDLES.has(product.handle));
}

// ─── Sitemap XML Generation ─────────────────────────────────────────────────

function generateSitemap(products, pages = staticPages, posts = blogPosts) {
  const urls = [];

  // Static pages
  for (const page of pages) {
    urls.push(`  <url>
    <loc>${SITE_URL}${page.loc}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`);
  }
  // Blog posts — uses the compact published blogPosts source
  for (const blogPath of posts) {
    urls.push(`  <url>
    <loc>${SITE_URL}${blogPath}</loc>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`);
  }

  // Product pages with images
  for (const product of products) {
    if (typeof product.handle !== 'string' || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(product.handle)) {
      throw new Error(`Noncanonical product handle in sitemap: ${product.handle}`);
    }
    const loc = `${SITE_URL}/product/${escapeXml(product.handle)}`;
    const lastmod = product.updatedAt ? new Date(product.updatedAt).toISOString().split('T')[0] : null;
    const imageUrl = product.images?.edges?.[0]?.node?.url;
    const imageTitle = sanitizeProductTitle(product.images?.edges?.[0]?.node?.altText || product.title);

    let imageTag = '';
    if (imageUrl) {
      imageTag = `
    <image:image>
      <image:loc>${escapeXml(forceJpeg(imageUrl))}</image:loc>
      <image:title>${escapeXml(imageTitle)}</image:title>
      <image:caption>${escapeXml(sanitizeProductTitle(product.title))} - ${escapeXml(product.productType || 'Ethnic Wear')} | LuxeMia</image:caption>
    </image:image>`;
    }

    urls.push(`  <url>
    <loc>${loc}</loc>
    ${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>${imageTag}
  </url>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.join('\n')}
</urlset>`;
}

function splitSitemap(combinedXml) {
  const blocks = combinedXml.match(/  <url>[\s\S]*?  <\/url>/g) || [];
  const groups = { products: [], collections: [], guides: [], pages: [], images: [] };
  const commercialRoots = new Set([
    '/lehengas', '/sarees', '/suits', '/menswear', '/jewelry', '/indowestern',
    '/new-arrivals', '/ready-to-ship', '/festive-wear',
    '/indian-wedding-guest-outfits', '/wedding-events', '/shop-by-fulfillment',
  ]);
  for (const block of blocks) {
    const loc = block.match(/<loc>https:\/\/luxemia\.shop([^<]*)<\/loc>/)?.[1] || '/';
    if (loc.startsWith('/product/')) {
      groups.products.push(block);
      if (block.includes('<image:image>')) groups.images.push(block);
    } else if (loc.startsWith('/blog') || loc.startsWith('/authors/')) {
      groups.guides.push(block);
    } else if (loc.startsWith('/collections') || commercialRoots.has(loc) || loc.startsWith('/shop-by-fulfillment/')) {
      groups.collections.push(block);
    } else {
      groups.pages.push(block);
    }
  }
  const urlset = (entries) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>`;
  return Object.fromEntries(Object.entries(groups).map(([name, entries]) => [name, urlset(entries)]));
}

function generateSitemapIndex() {
  const generatedAt = new Date().toISOString().split('T')[0];
  const names = ['products', 'collections', 'guides', 'pages', 'images'];
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${names.map((name) => `  <sitemap><loc>${SITE_URL}/sitemap-${name}.xml</loc><lastmod>${generatedAt}</lastmod></sitemap>`).join('\n')}
</sitemapindex>`;
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  console.log('[sitemap] Generating dynamic sitemap.xml...');

  if (!fs.existsSync(APPROVED_INVENTORY_PATH)) {
    throw new Error(`Approved sitemap inventory is missing: ${APPROVED_INVENTORY_PATH}`);
  }
  const approvedInventory = JSON.parse(fs.readFileSync(APPROVED_INVENTORY_PATH, 'utf8'));
  const approvedPaths = Array.isArray(approvedInventory.paths) ? approvedInventory.paths : [];
  const approvedPathSet = new Set(approvedPaths);
  const expectedSitemapUrlCount = approvedInventory.urlCount;
  if (
    !Number.isInteger(expectedSitemapUrlCount) ||
    expectedSitemapUrlCount < MIN_APPROVED_SITEMAP_URL_COUNT ||
    approvedPaths.length !== expectedSitemapUrlCount ||
    approvedPathSet.size !== expectedSitemapUrlCount
  ) {
    throw new Error(
      `Approved sitemap inventory must declare at least ${MIN_APPROVED_SITEMAP_URL_COUNT} URLs and contain exactly that many unique paths ` +
      `(found declared=${approvedInventory.urlCount}, paths=${approvedPaths.length}, unique=${approvedPathSet.size}).`
    );
  }

  // Fail before publishing a sitemap that lists an exact Vercel redirect
  // source. This catches config drift such as the former
  // /indian-ethnic-wear-canada entry, which returned 301 from the sitemap.
  const vercelConfig = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '../vercel.json'), 'utf8')
  );
  const exactRedirectSources = new Set(
    (vercelConfig.redirects || [])
      .map((redirect) => redirect.source)
      .filter((source) => !source.includes(':') && !source.includes('('))
  );
  // These paths are intercepted by middleware before prerender lookup, even
  // when a stale asset or a Shopify response still happens to contain them.
  for (const route of GONE_ROUTES) exactRedirectSources.add(route);
  for (const handle of [...reversibleArchives, ...legacyGoneHandles]) exactRedirectSources.add(`/product/${handle}`);
  const deadHandlesPath = path.resolve(__dirname, '../dist/dead-product-handles.json');
  if (fs.existsSync(deadHandlesPath)) {
    const deadHandles = JSON.parse(fs.readFileSync(deadHandlesPath, 'utf8'));
    if (!Array.isArray(deadHandles)) throw new Error('Invalid dead-product-handles inventory');
    for (const handle of deadHandles) if (typeof handle === 'string') exactRedirectSources.add(`/product/${handle}`);
  }
  const redirectConflicts = staticPages
    .map((page) => page.loc)
    .filter((loc) => exactRedirectSources.has(loc));
  if (redirectConflicts.length > 0) {
    throw new Error(
      `Sitemap contains redirected URL(s): ${redirectConflicts.join(', ')}`
    );
  }

  if (!fs.existsSync(PRERENDER_MANIFEST_PATH)) {
    throw new Error(
      `Newly built prerender manifest is missing: ${PRERENDER_MANIFEST_PATH}. ` +
      'Run scripts/prerender.js before sitemap generation.'
    );
  }
  const prerenderManifest = JSON.parse(fs.readFileSync(PRERENDER_MANIFEST_PATH, 'utf8'));
  const manifestRoutes = new Set(prerenderManifest.routes || []);
  if (manifestRoutes.size === 0) {
    throw new Error('Newly built prerender manifest contains no routes.');
  }

  const products = await fetchAllProducts();

  // Validate sitemap candidates against this build's own output. Checking the
  // prior production deployment here can approve stale routes or reject newly
  // fixed ones, so production HTTP responses are intentionally not consulted.
  const distDir = path.resolve(__dirname, '../dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

  const productByPath = new Map(
    products.map((product) => [`/product/${product.handle}`, product])
  );
  const approvedProductPaths = approvedPaths.filter((routePath) => routePath.startsWith('/product/'));
  const missingApprovedProducts = approvedProductPaths.filter((routePath) => !productByPath.has(routePath));
  if (missingApprovedProducts.length > 0) {
    // Absence can reflect publication lag, unpublishing, or catalog changes.
    // Skip unavailable products; absence alone does not establish the cause.
    console.warn(
      `[sitemap] WARNING: ${missingApprovedProducts.length} approved product(s) not in current ` +
      `Storefront response; omitted pending reconciliation: ` +
      `${missingApprovedProducts.slice(0, 5).join(', ')}` +
      (missingApprovedProducts.length > 5 ? ` (+${missingApprovedProducts.length - 5} more)` : '')
    );
  }
  const approvedLiveProducts = approvedProductPaths
    .map((routePath) => productByPath.get(routePath))
    .filter(Boolean);

  // ─── Self-healing product enrollment ──────────────────────────────────────
  // The approved inventory used to be a hand-maintained allowlist: the only way
  // a product entered the sitemap was for someone to add its path to
  // approved-sitemap-inventory.json. The merchant feed, by contrast, reads
  // Shopify directly. Any product created after the last manual capture
  // therefore shipped to Google Shopping while remaining absent from the
  // sitemap and invisible to organic search. That silent drift reached 41
  // products (834 in the feed vs 793 in the sitemap).
  //
  // Rather than re-capturing the list by hand after every catalog change, new
  // Shopify products are now enrolled automatically — but only when they pass
  // exactly the same safety checks already required of approved routes:
  // present in this build's prerender manifest, one self-canonical, one
  // indexable robots directive, and not an exact redirect source. A candidate
  // that fails any check is skipped with a logged reason instead of being
  // published or breaking the build.
  //
  // The approved inventory remains a count floor and reconciliation baseline.
  // Missing paths are reported and must never be erased by automatic refresh.
  const candidateProductPaths = products
    .map((product) => `/product/${product.handle}`)
    .filter((routePath) => !approvedPathSet.has(routePath));

  const enrolledProductPaths = [];
  const skippedCandidates = [];
  for (const routePath of candidateProductPaths) {
    const failure = prerenderRouteFailure(routePath, manifestRoutes, exactRedirectSources);
    if (failure) {
      skippedCandidates.push({ routePath, failure });
      continue;
    }
    enrolledProductPaths.push(routePath);
  }

  if (enrolledProductPaths.length > 0) {
    console.log(
      `[sitemap] Auto-enrolled ${enrolledProductPaths.length} new Shopify product(s) that passed ` +
      `prerender, canonical, robots and redirect validation:`
    );
    for (const routePath of enrolledProductPaths.slice(0, 20)) console.log(`[sitemap]   + ${routePath}`);
    if (enrolledProductPaths.length > 20) {
      console.log(`[sitemap]   + (${enrolledProductPaths.length - 20} more)`);
    }
  }
  if (skippedCandidates.length > 0) {
    console.log(
      `[sitemap] Skipped ${skippedCandidates.length} Shopify product(s) that are not yet safe to index:`
    );
    for (const { routePath, failure } of skippedCandidates.slice(0, 10)) {
      console.log(`[sitemap]   - ${routePath}: ${failure}`);
    }
    if (skippedCandidates.length > 10) {
      console.log(`[sitemap]   - (${skippedCandidates.length - 10} more)`);
    }
  }

  const enrolledProducts = enrolledProductPaths.map((routePath) => productByPath.get(routePath));
  const liveProducts = [...approvedLiveProducts, ...enrolledProducts];

  let sitemapPaths = [
    ...staticPages.map((page) => page.loc),
    ...blogPosts,
    ...liveProducts.map((product) => `/product/${product.handle}`),
  ];
  const sitemapPathSet = new Set(sitemapPaths);

  // Report missing approved paths separately from the total-count floor.
  // Catalog growth can offset missing paths, so preserve the baseline below
  // until those omissions have been reconciled.
  const missingApprovedPaths = approvedPaths.filter((routePath) => !sitemapPathSet.has(routePath));
  if (missingApprovedPaths.length > 0) {
    // Do not assume every omission is publication lag or restore absent routes.
    // Preserve the approved inventory while valid sitemap output can proceed.
    console.warn(
      `[sitemap] WARNING: ${missingApprovedPaths.length} approved URL(s) missing from generated sitemap ` +
      `(cause requires review; approved inventory refresh deferred): ` +
      `${missingApprovedPaths.slice(0, 5).join(', ')}` +
      (missingApprovedPaths.length > 5 ? ` (+${missingApprovedPaths.length - 5} more)` : '')
    );
  }
  if (sitemapPaths.length !== sitemapPathSet.size) {
    throw new Error(
      `Generated sitemap contains duplicate URLs. ` +
      `Generated=${sitemapPaths.length}, unique=${sitemapPathSet.size}.`
    );
  }
  // A reviewed collection becoming empty may leave the sitemap; product URLs
  // never receive this exception and the preserved approved inventory is not reset.
  for (const routePath of reviewedCollectionPaths) {
    if (reviewedAssortmentState(routePath) === 'invalid') {
      throw new Error(`Invalid reviewed collection prerender: ${routePath}`);
    }
  }
  const emptyReviewedCount = reviewedCollectionPaths.filter(routePath =>
    approvedPathSet.has(routePath) && reviewedAssortmentState(routePath) === 'empty').length;
  const requiredSitemapUrlCount = expectedSitemapUrlCount - emptyReviewedCount;
  if (sitemapPaths.length < requiredSitemapUrlCount) {
    const floorMessage =
      `Generated sitemap shrank below the approved inventory floor ` +
      `(generated=${sitemapPaths.length}, approved=${expectedSitemapUrlCount}, reviewed-empty=${emptyReviewedCount}).`
    ;
    console.warn('[sitemap] WARNING: ' + floorMessage);
  }
const validatedSitemapPaths = [];
  for (const routePath of sitemapPaths) {
try {
    validatePrerenderedRoute(routePath, manifestRoutes, exactRedirectSources);
validatedSitemapPaths.push(routePath);
} catch (error) {
if (!routePath.startsWith('/product/') && /noindex/i.test(error.message)) {
        console.warn(`[sitemap] WARNING: Excluding noindex route: ${error.message}`);
} else {
throw error;
}
}
    }
  sitemapPaths = validatedSitemapPaths;
  if (sitemapPaths.length < 140) {
    throw new Error(`Generated sitemap fell below live sanity floor of 140 URLs (generated=${sitemapPaths.length}).`);
  }  
console.log(
    `[sitemap] Validated ${sitemapPaths.length} URLs against the newly built prerender manifest: ` +
    'all have a prerendered response, one indexable robots directive, one self-canonical, and no exact redirect conflict.'
  );

  // Active Storefront API products are never automatically converted to 410.
  const deadListPath = path.join(distDir, 'dead-product-handles.json');
  fs.writeFileSync(deadListPath, JSON.stringify([], null, 2));

  // Refresh only when every approved path remains present. Otherwise, replacing
  // the baseline with current output would erase unresolved omissions whenever
  // new products offset them. Intentional removals need explicit reconciliation.
  if (enrolledProductPaths.length > 0 && missingApprovedPaths.length === 0) {
    const refreshedPaths = [
      ...sitemapPaths.filter((routePath) => !routePath.startsWith('/product/')),
      ...sitemapPaths.filter((routePath) => routePath.startsWith('/product/')).sort(),
    ];
    fs.writeFileSync(
      APPROVED_INVENTORY_PATH,
      `${JSON.stringify(
        {
          ...approvedInventory,
          source: 'Generated by scripts/generate-sitemap.cjs after prerender, canonical, robots and redirect validation.',
          capturedOn: new Date().toISOString().split('T')[0],
          urlCount: refreshedPaths.length,
          paths: refreshedPaths,
        },
        null,
        2,
      )}\n`,
      'utf8',
    );
    console.log(
      `[sitemap] Approved inventory refreshed: ${expectedSitemapUrlCount} -> ${refreshedPaths.length} URLs. ` +
      'Commit this file so the regression floor persists.'
    );
  }

  const validatedPathSet = new Set(sitemapPaths);
  const combinedSitemap = generateSitemap(
    liveProducts.filter((product) => validatedPathSet.has(`/product/${product.handle}`)),
    staticPages.filter((page) => validatedPathSet.has(page.loc)),
    blogPosts.filter((routePath) => validatedPathSet.has(routePath)),
  );
  const splitSitemaps = splitSitemap(combinedSitemap);
  const sitemap = generateSitemapIndex();

  // Write to dist/ (Vercel serves static files from dist/)
  const distPath = path.join(distDir, 'sitemap.xml');
  fs.writeFileSync(distPath, sitemap, 'utf8');
  for (const [name, xml] of Object.entries(splitSitemaps)) {
    fs.writeFileSync(path.join(distDir, `sitemap-${name}.xml`), xml, 'utf8');
  }
  console.log(`[sitemap] Written sitemap index plus five scoped sitemaps to ${distDir} (${liveProducts.length} live products, ${staticPages.length + blogPosts.length} static/blog URLs)`);

  // Also write to public/ for dev and fallback
  const publicDir = path.resolve(__dirname, '../public');
  if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
  const publicPath = path.join(publicDir, 'sitemap.xml');
  fs.writeFileSync(publicPath, sitemap, 'utf8');
  for (const [name, xml] of Object.entries(splitSitemaps)) {
    fs.writeFileSync(path.join(publicDir, `sitemap-${name}.xml`), xml, 'utf8');
  }
  console.log(`[sitemap] Also written to ${publicPath}`);
}

main().catch(err => {
  console.error('[sitemap] Fatal error:', err);
  console.error('[sitemap] Build stopped to prevent publishing an invalid sitemap.');
  process.exit(1);
});
