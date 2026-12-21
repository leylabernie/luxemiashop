const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const timing = require('../src/config/shippingTiming.cjs');
const root = path.resolve(__dirname, '..');

// Approved model (owner-confirmed 2026-12-08): stocked ready-made sizes dispatch
// promptly after QA without a fixed numeric handling promise; custom handling is
// up to 3 business days; U.S. USPS transit can take 5–14 business days after dispatch.
// Any additional method and rate must be confirmed by checkout.
test('shippingTiming.cjs separates handling from method-specific transit', () => {
  assert.deepEqual([timing.HANDLING_MIN_DAYS, timing.HANDLING_MAX_DAYS], [0, 3]);
  assert.deepEqual([timing.READY_TO_SHIP_HANDLING_MIN_DAYS, timing.READY_TO_SHIP_HANDLING_MAX_DAYS], [0, 0]);
  assert.deepEqual([timing.CUSTOM_DISPATCH_MIN_DAYS, timing.CUSTOM_DISPATCH_MAX_DAYS], [0, 3]);
  assert.deepEqual([timing.USPS_STANDARD_TRANSIT_MIN_DAYS, timing.USPS_STANDARD_TRANSIT_MAX_DAYS], [5, 7]);
  assert.match(timing.READY_TO_SHIP_DISPATCH_NOTICE, /stocked; ready-made sizes dispatch promptly after our 3-Point Quality Assurance Check/);
  assert.doesNotMatch(timing.READY_TO_SHIP_DISPATCH_NOTICE, /\d+\s+(?:business\s+)?days?/i);
  assert.match(timing.SHIPPING_TIMING_NOTICE, /5–7 business days to US\/UK\/CA via DHL\/FedEx/);
  assert.match(timing.SHIPPING_TIMING_NOTICE, /Other shipping methods and rates, if available/);
  assert.match(timing.SHIPPING_TIMING_NOTICE, /Custom stitching delivery: 15–18 business days total/);
  assert.match(timing.SHIPPING_TIMING_NOTICE, /15–18 business days total/);
  assert.match(timing.SHIPPING_TIMING_NOTICE, /estimate, not a guarantee/);
});

test('customer-facing and generated sources do not publish superseded timing windows', () => {
  const stalePatterns = [
    /(?:ready[- ]to[- ]ship|standard sizes?)[^\n]{0,140}(?:dispatch|ship)\s+in\s+1[–-]2\s+business days/i,
    /(?:custom|tailored|stitching|alteration|finishing)[^\n]{0,140}(?:dispatch|processing|handling)[^\n]{0,60}(?:2[–-]4|3[–-]5)\s+business days/i,
    /(?:delivery|transit|arriv|deliver)[^\n]{0,140}(?:6[–-]9|8[–-]12)\s+business days/i,
    /(?:ships? within 2-3 days|DHL Express delivers in 3-5 days|DHL Express 3-5 days)/i,
    /published 1[–-]3 business-day processing|processing window of three business days or less/i,
  ];
  const files = [
    'src/pages/Terms.tsx', 'src/pages/Shipping.tsx', 'src/pages/Alterations.tsx', 'src/pages/Index.tsx',
    'src/pages/CustomizableOutfits.tsx', 'src/pages/ReadyToShip.tsx', 'src/components/home/HomepageIntro.tsx',
    'src/components/product/DeliveryEstimate.tsx', 'src/components/collections/CommercialCollectionIntro.tsx',
    'src/config/shopifyCollectionConfig.ts', 'src/config/shippingPolicy.ts', 'src/config/shippingTiming.cjs',
    'src/data/bridalVol3Catalog.json', 'src/middleware/bridalVol3Fallback.ts', 'src/middleware/htmlGenerator.ts',
    'src/middleware/jewelryFallback.ts', 'src/data/blogPosts.ts', 'src/data/sizingCalloutCopy.ts',
    'api/gmc-feed.ts', 'public/llms-full.txt', 'public/merchant-feed.xml',
    'public/LUXEMIA-CATALOG-FIXED.txt', 'public/LUXEMIA-CATALOG-v2-FIXED.csv',
    'public/LUXEMIA-115-PRODUCTS-COLOR-VARIANTS-SEP19.txt', 'catalog-imports/luxemia-gmc-feed-optimized.csv',
  ];
  for (const rel of files) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    for (const stale of stalePatterns) {
      assert.doesNotMatch(text, stale, `${rel} contains a superseded shipping window matching ${stale}`);
    }
  }
});

test('Terms and shared page copy reference the approved timing source', () => {
  const terms = fs.readFileSync(path.join(root, 'src/pages/Terms.tsx'), 'utf8');
  assert.match(terms, /import \{ SHIPPING_TIMING_NOTICE \} from '@\/config\/shippingPolicy'/);
  assert.match(terms, /<li>\{SHIPPING_TIMING_NOTICE\}<\/li>/);
  const shipping = fs.readFileSync(path.join(root, 'src/pages/Shipping.tsx'), 'utf8');
  assert.match(shipping, /SHIPPING_TIMING_NOTICE/);
  assert.match(shipping, /DELIVERY_WINDOW_TIERS/);
});

test('blog callouts render as visible, button-styled banners that survive sanitizing', () => {
  const copy = fs.readFileSync(path.join(root, 'src/data/sizingCalloutCopy.ts'), 'utf8');
  assert.match(copy, /CTA_CLASS = '[^']*bg-primary[^']*text-primary-foreground/);
  const blog = fs.readFileSync(path.join(root, 'src/pages/BlogPost.tsx'), 'utf8');
  assert.match(blog, /ALLOWED_TAGS: \[[\s\S]*'aside'[\s\S]*\]/);
  assert.match(blog, /ALLOWED_ATTR: \[[\s\S]*?'class'[\s\S]*?\]/);
  assert.match(blog, /ALLOWED_ATTR: \[[\s\S]*?'href'[\s\S]*?\]/);
});

test('Why Buy From LuxeMia box uses method-specific transit and no Ready-to-Ship numeric handling window', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/pdp/WhyBuyFromLuxeMia.tsx'), 'utf8');
  assert.doesNotMatch(source, /arrive in 5[–-]7|READY_TO_SHIP_TOTAL/);
  assert.match(source, /STANDARD_TRANSIT_NOTICE/);
  assert.match(source, /CUSTOM_HANDLING_NOTICE/);
  assert.match(source, /US_SHIPPING_RATE_NOTICE/);
});

test('published catalogs and discovery files use qualified delivery and current returns', () => {
  for (const rel of [
    'public/llms.txt', 'public/llms-full.txt', 'public/LUXEMIA-CATALOG-FIXED.txt',
    'public/LUXEMIA-CATALOG-v2-FIXED.csv', 'public/LUXEMIA-115-PRODUCTS-COLOR-VARIANTS-SEP19.txt',
    'catalog-imports/luxemia-gmc-feed-optimized.csv', 'catalog-imports/luxemia-royal-bridal-silk-vol3-shopify.csv',
  ]) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotMatch(text, /USPS Standard|5[–-]14 business days|8[–-]17 days total|6[–-]9 business days|within 7 calendar days|(?<!1)0% restocking fee/i, rel);
    assert.match(text, /5–7 business days to US\/UK\/CA via DHL\/FedEx/, rel);
    assert.match(text, /15–18 business days total/, rel);
  }
});
