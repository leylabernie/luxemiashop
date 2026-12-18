#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');
const architecture = JSON.parse(read('src/config/seoArchitecture.json'));
const failures = [];
const APPROVED_HOME_TITLE = 'Indian Ethnic Wear Online USA | LuxeMia';

const runtimeArchitectureSource = read('src/config/seoArchitecture.ts');
const runtimeArchitectureMatch = runtimeArchitectureSource.match(
  /\/\* seo-architecture-json:start \*\/\s*([\s\S]*?)\s*\/\* seo-architecture-json:end \*\//,
);
if (!runtimeArchitectureMatch) {
  failures.push('Runtime SEO architecture JSON block was not found.');
} else {
  try {
    const runtimeArchitecture = JSON.parse(runtimeArchitectureMatch[1]);
    if (JSON.stringify(runtimeArchitecture) !== JSON.stringify(architecture)) {
      failures.push('Runtime and prerender SEO architecture maps have drifted.');
    }
  } catch (error) {
    failures.push(`Runtime SEO architecture block is not strict JSON: ${error.message}`);
  }
}

const requireText = (source, needle, label) => {
  if (!source.includes(needle)) failures.push(`Missing ${label}: ${needle}`);
};

const forbidText = (source, needle, label) => {
  if (source.includes(needle)) failures.push(`Unexpected ${label}: ${needle}`);
};

const homepage = architecture.routes['/'];
if (homepage?.title !== APPROVED_HOME_TITLE && !homepage?.title?.endsWith('| LuxeMia')) {
  failures.push('Homepage title must use the approved LuxeMia title or retain the normalized brand suffix.');
}
if (homepage?.h1 !== 'Curated Indian Wedding & Festive Wear, Delivered to Your Door.') {
  failures.push('Homepage H1 must match the owner-approved wedding and festive positioning.');
}

const requiredSharedRoutes = [
  '/',
  '/lehengas',
  '/sarees',
  '/suits',
  '/menswear',
  '/jewelry',
  '/collections/bridal-lehengas',
  '/collections/party-wear-lehengas',
  '/collections/wedding-sarees',
  '/collections/designer-sarees',
  '/collections/sharara-suits',
  '/collections/gharara-suits',
  '/collections/anarkali-suits',
];

for (const route of requiredSharedRoutes) {
  const seo = architecture.routes[route];
  if (!seo?.title || !seo?.description || !seo?.h1) {
    failures.push(`Shared SEO route is incomplete: ${route}`);
  }
  const approvedHomeTitleException = route === '/' && seo?.title === APPROVED_HOME_TITLE;
  if (seo?.title?.length > 58 && !approvedHomeTitleException) {
    failures.push(`Shared SEO title exceeds the emitted 58-character limit: ${route}`);
  }
  if (seo?.description?.length > 155) {
    failures.push(`Shared SEO description exceeds the emitted 155-character limit: ${route}`);
  }
}

const navigationFiles = [
  'src/components/home/ShopByOccasion.tsx',
  'src/components/layout/Footer.tsx',
  'src/components/layout/MegaMenuNavItem.tsx',
  'src/components/collections/FilterSidebar.tsx',
];
for (const relativePath of navigationFiles) {
  forbidText(read(relativePath), '?sub=', `crawlable facet link in ${relativePath}`);
}

const categoryConfig = read('src/config/categoryConfig.tsx');
requireText(categoryConfig, 'getDedicatedSubcategoryPath(catSlug, subcategory.slug)', 'dedicated-only mega-menu route resolver');
requireText(categoryConfig, 'getDedicatedSubcategoryPath(config.slug, subcategory.slug)', 'dedicated filter landing resolver');
for (const redirectingEditorialPath of [
  '/maroon-lehenga-for-reception',
  '/lehenga-for-bridesmaid',
  '/lehenga-for-mother-of-bride',
  '/kanjivaram-saree-for-wedding',
  '/anarkali-suit-for-wedding-guest',
  '/anarkali-suit-for-mother-of-bride',
  '/sharara-for-bride-sister',
]) {
  forbidText(
    categoryConfig,
    `href="${redirectingEditorialPath}"`,
    `internal editorial link to redirect source ${redirectingEditorialPath}`,
  );
}

const pressPage = read('src/pages/Press.tsx');
forbidText(pressPage, 'noIndex={true}', 'hydrated noindex on sitemap-listed /press page');

const appRoutes = read('src/App.tsx');
requireText(appRoutes, 'const ReadyToShip = lazy(() => import("./pages/ReadyToShip"));', 'ready-to-ship landing import');
requireText(appRoutes, '<Route path="/ready-to-ship" element={<Suspense fallback={<PageLoader />}><ReadyToShip /></Suspense>} />', 'indexable ready-to-ship route');
requireText(appRoutes, '<Route path="/collections/ready-to-ship" element={<Navigate to="/ready-to-ship" replace />} />', 'ready-to-ship alias route');
forbidText(appRoutes, '<Route path="/ready-to-ship" element={<Navigate', 'client redirect shadowing the ready-to-ship landing page');

const filterSidebar = read('src/components/collections/FilterSidebar.tsx');
requireText(filterSidebar, 'sub.landingPath', 'clean collection link for stocked facets');
requireText(filterSidebar, 'onSelectSubcategory(sub.slug)', 'non-crawlable interactive fallback for unsupported facets');

const categoryListing = read('src/components/collections/CategoryListing.tsx');
requireText(categoryListing, 'noIndexFollow={hasListingQueryState}', 'hydrated noindex for filter query states');
requireText(categoryListing, 'activeSubcategory?.landingPath', 'clean hydrated facet canonical');

const middleware = read('middleware.ts');
requireText(middleware, 'getLegacyFacetRedirectPath(url)', 'legacy mapped facet redirect');
requireText(middleware, 'getCleanFacetCanonicalPath(url)', 'shared HTTP clean facet canonical');

const redirectFreeSources = [
  'src/pages/Index.tsx',
  'src/components/home/SustainabilityBanner.tsx',
  'src/components/seo/InternalLinkBlock.tsx',
  'src/components/seo/SEOFooterContent.tsx',
  'src/lib/schema.ts',
];
for (const relativePath of redirectFreeSources) {
  const source = read(relativePath);
  forbidText(source, '"/brand-story"', `redirecting brand-story link in ${relativePath}`);
  forbidText(source, "'/brand-story'", `redirecting brand-story link in ${relativePath}`);
}
forbidText(read('src/components/seo/InternalLinkBlock.tsx'), '"/nri/usa"', 'redirecting NRI USA link');

const indexHtml = read('index.html');
// SearchAction must point to the existing search UI, initialized from its URL.
// Google retired the sitelinks search box; this is schema, not a rich-result promise.
const siteGraphs = [...indexHtml.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
  .flatMap((match) => { const data = JSON.parse(match[1]); return data['@graph'] ?? [data]; });
const websiteSearch = siteGraphs.find((node) => node['@type'] === 'WebSite')?.potentialAction;
if (websiteSearch?.['@type'] !== 'SearchAction' ||
    websiteSearch?.target?.urlTemplate !== 'https://luxemia.shop/?q={search_term_string}' ||
    websiteSearch?.['query-input'] !== 'required name=search_term_string') {
  failures.push('WebSite SearchAction must use the supported homepage q parameter');
}
requireText(read('src/components/layout/Header.tsx'), "searchParams.get('q')", 'URL-initialized search');
requireText(read('src/components/search/ProductSearch.tsx'), 'useState(initialQuery)', 'search query initialization');
const escapedHomepageTitle = homepage.title.replace(/&/g, '&amp;');
const rawHomepageTitle = homepage.title;
if (
  !indexHtml.includes(`<title>${escapedHomepageTitle}</title>`)
  && !indexHtml.includes(`<title>${rawHomepageTitle}</title>`)
) {
  failures.push(`Missing shared approved homepage title in index.html: ${rawHomepageTitle}`);
}
const brandedLogoCount = (indexHtml.match(/"logo": "https:\/\/luxemia\.shop\/og-image\.jpg"/g) || []).length;
if (brandedLogoCount !== 2) {
  failures.push(`Expected Organization and OnlineStore to use the existing branded og-image.jpg asset; found ${brandedLogoCount} logo references.`);
}

const schema = read('src/lib/schema.ts');
requireText(schema, "BRAND_LOGO_URL = `${SITE_URL}/og-image.jpg`", 'shared existing brand logo URL');
forbidText(schema, "logo: `${SITE_URL}/favicon.ico`", 'Lovable favicon as Organization logo');
const offerBuilder = schema.match(/function generateOfferSchema\([\s\S]*?\n}\n/)
  ?. [0] || '';
forbidText(offerBuilder, 'merchantReturnLink:', 'misplaced return link on Offer');
requireText(schema, "'@type': 'MerchantReturnPolicy'", 'U.S. MerchantReturnPolicy schema');
requireText(schema, 'merchantReturnLink: `${SITE_URL}/returns`', 'returns policy destination');
requireText(schema, 'shippingDetails: generateOfferShippingReferences()', 'shared product shipping policy references');
// Transit is published only for U.S. USPS Standard (5–14 business days after
// dispatch). No DHL or non-U.S. delivery estimate is represented in schema.
// The window must come from src/config/shippingTiming.cjs, not a local literal.
requireText(schema, "from '../config/shippingTiming.cjs'", 'published transit window source');
forbidText(schema, 'minValue: 5', 'hardcoded transit day count');
forbidText(schema, 'maxValue: 7', 'hardcoded transit day count');

const prerender = read('scripts/prerender.js');
requireText(prerender, "src/config/seoArchitecture.json", 'shared prerender SEO architecture');
requireText(prerender, 'normalizeInternalNavigationHtml(route.content)', 'prerender internal-link normalization');
requireText(prerender, 'would disappear after hydration', 'commercial collection hydration-stability guard');
forbidText(prerender, 'merchantReturnLink:', 'misplaced prerender return link on Offer');
forbidText(prerender, "'@type': 'OfferShippingDetails'", 'duplicated prerender shipping overrides');
requireText(prerender, 'shippingDetails: generateOfferShippingReferences()', 'shared prerender shipping policy references');
forbidText(prerender, 'transitTime:', 'invented prerender carrier transit time');

const schemaBundle = esbuild.buildSync({
  entryPoints: [path.join(root, 'src/lib/schema.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
  logLevel: 'silent',
}).outputFiles[0].text;
const schemaModule = { exports: {} };
new Function('module', 'exports', 'require', schemaBundle)(schemaModule, schemaModule.exports, require);
const { generateUsShippingServiceSchema, generateProductSchema } = schemaModule.exports;
const services = generateUsShippingServiceSchema();
if (services.length !== 5 || services[0].shippingConditions[1].orderValue.minValue !== 150) {
  failures.push('Organization shipping policies must preserve the U.S. order-total threshold.');
}

// Delivery estimates may only restate the transit window the site publishes
// (src/config/shippingTiming.cjs: 5–7 business days after dispatch, stated for
// the US, UK and Canada). Destinations without a published window must stay
// free of any delivery estimate.
const {
  STANDARD_TRANSIT_MIN_DAYS,
  STANDARD_TRANSIT_MAX_DAYS,
} = require('../src/config/shippingTiming.cjs');
const transitServiceIds = services
  .filter(service => service.shippingConditions.some(condition => condition.transitTime))
  .map(service => service['@id'].split('#').pop())
  .sort();
const expectedTransitServiceIds = ['us-standard-shipping'];
if (JSON.stringify(transitServiceIds) !== JSON.stringify(expectedTransitServiceIds)) {
  failures.push(
    `Transit estimates must stay limited to the published U.S. USPS window: found ${transitServiceIds.join(', ') || 'none'}`,
  );
}
for (const service of services) {
  for (const condition of service.shippingConditions || []) {
    if (!condition.transitTime) continue;
    const duration = condition.transitTime.duration || {};
    if (
      condition.transitTime['@type'] !== 'ServicePeriod'
      || duration.minValue !== STANDARD_TRANSIT_MIN_DAYS
      || duration.maxValue !== STANDARD_TRANSIT_MAX_DAYS
      || duration.unitCode !== 'DAY'
    ) {
      failures.push(
        `Transit estimate on ${service['@id']} must restate the published ${STANDARD_TRANSIT_MIN_DAYS}–${STANDARD_TRANSIT_MAX_DAYS} business-day ServicePeriod.`,
      );
    }
  }
}

// The homepage graph is the only place the full Organization shipping policies
// are defined, so it cannot drift from the schema module that product pages and
// the hydrated storefront read from.
const homepageHtml = read('index.html');
const homepageGraphMatch = homepageHtml.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>\s*(\{[\s\S]*?)\s*<\/script>/i);
try {
  const homepageGraph = JSON.parse(homepageGraphMatch[1]);
  const homepageServices = (homepageGraph['@graph'] || []).filter(node => node['@type'] === 'ShippingService');
  const normalize = list => JSON.stringify(
    [...list].sort((a, b) => String(a['@id']).localeCompare(String(b['@id']))),
  );
  if (normalize(homepageServices) !== normalize(services)) {
    failures.push('Homepage Organization shipping services must match generateUsShippingServiceSchema() exactly.');
  }
} catch (error) {
  failures.push(`Homepage Organization shipping services could not be compared: ${error.message}`);
}

// Allow only Google's documented reference form, not incomplete per-offer rates
// or handling-only delivery estimates. Check rendered output, not type-name absence.
const expectedShippingReferences = services.map(service => ({
  '@type': 'OfferShippingDetails', hasShippingService: { '@id': service['@id'] },
}));
const fixtureOffer = generateProductSchema({
  name: 'Shipping validator fixture', description: 'Fixture',
  url: 'https://luxemia.shop/product/fixture', image: [], sku: 'fixture',
  price: '99.00', currency: 'USD', availability: 'InStock',
}).offers;
try {
  require('node:assert/strict').deepEqual(fixtureOffer.shippingDetails, expectedShippingReferences);
} catch {
  failures.push('Product shipping details must contain only references to all existing Organization shipping services.');
}

if (failures.length > 0) {
  console.error('SEO architecture validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  `SEO architecture validation passed: ${requiredSharedRoutes.length} indexable routes share titles/H1s, navigation avoids crawlable noindex facets and redirects, brand schema uses the existing LuxeMia asset, SearchAction targets URL-initialized search, and product offers reference existing shipping policies without incomplete shipping overrides.`,
);
