const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const timing = require('../src/config/shippingTiming.cjs');
const root = path.resolve(__dirname, '..');

// Approved policy (store owner, 2026-11-27): Ready-to-Ship standard sizes dispatch in
// 1–2 business days, custom sizes in 3–5; tracked DHL/FedEx transit is 5–7 business days.
test('shippingTiming.cjs holds the approved dispatch, transit and total windows', () => {
  assert.deepEqual([timing.STANDARD_DISPATCH_MIN_DAYS, timing.STANDARD_DISPATCH_MAX_DAYS], [1, 2]);
  assert.deepEqual([timing.CUSTOM_DISPATCH_MIN_DAYS, timing.CUSTOM_DISPATCH_MAX_DAYS], [3, 5]);
  assert.deepEqual([timing.STANDARD_TRANSIT_MIN_DAYS, timing.STANDARD_TRANSIT_MAX_DAYS], [5, 7]);
  assert.deepEqual([timing.READY_TO_SHIP_TOTAL_MIN_DAYS, timing.READY_TO_SHIP_TOTAL_MAX_DAYS], [6, 9]);
  assert.deepEqual([timing.CUSTOM_TAILORED_TOTAL_MIN_DAYS, timing.CUSTOM_TAILORED_TOTAL_MAX_DAYS], [8, 12]);
});

test('no customer-facing file still publishes a superseded shipping window', () => {
  const stale = /15[–-]18 business|9[–-]14[ -]business|3[–-]4[ -]business[ -]day|3[–-]4 day dispatch|add 3 business days|add(?:s)? 3 business days|10[–-]12 business days (?:of )?(?:workshop|tailoring)|4[–-]5 business days (?:transit|of transit|DHL)/i;
  const files = [
    'src/pages/Terms.tsx', 'src/pages/Shipping.tsx', 'src/pages/Alterations.tsx', 'src/pages/Index.tsx',
    'src/pages/CustomizableOutfits.tsx', 'src/pages/ReadyToShip.tsx', 'src/components/home/HomepageIntro.tsx',
    'src/components/product/DeliveryEstimate.tsx', 'src/config/shopifyCollectionConfig.ts', 'src/config/shippingPolicy.ts',
    'src/config/shippingTiming.cjs', 'src/data/bridalVol3Catalog.json', 'src/middleware/bridalVol3Fallback.ts',
    'src/middleware/htmlGenerator.ts', 'src/data/blogPosts.ts', 'src/data/sizingCalloutCopy.ts', 'scripts/prerender.js',
    'api/gmc-feed.ts',
  ];
  for (const rel of files) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotMatch(text, stale, `${rel} contains a superseded shipping window`);
  }
});

test('Terms 5.3 states the approved custom-size and ready-to-ship windows', () => {
  const terms = fs.readFileSync(path.join(root, 'src/pages/Terms.tsx'), 'utf8');
  assert.match(terms, /dispatch in 3–5 business days/);
  assert.match(terms, /8–12 business days total/);
  assert.match(terms, /1–2 business days \(6–9 business days total\)/);
});

test('blog callouts render as visible, button-styled banners that survive sanitizing', () => {
  const copy = fs.readFileSync(path.join(root, 'src/data/sizingCalloutCopy.ts'), 'utf8');
  assert.match(copy, /CTA_CLASS = '[^']*bg-primary[^']*text-primary-foreground/);
  const blog = fs.readFileSync(path.join(root, 'src/pages/BlogPost.tsx'), 'utf8');
  assert.match(blog, /ALLOWED_TAGS: \[[\s\S]*'aside'[\s\S]*\]/);
  assert.match(blog, /ALLOWED_ATTR: \[[\s\S]*?'class'[\s\S]*?\]/);
  assert.match(blog, /ALLOWED_ATTR: \[[\s\S]*?'href'[\s\S]*?\]/);
});

test('Why Buy From LuxeMia box states dispatch plus the Ready-to-Ship total, not transit alone', () => {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'src/components/pdp/WhyBuyFromLuxeMia.tsx'), 'utf8');
  assert.doesNotMatch(source, /arrive in 5[–-]7/);
  assert.match(source, /dispatch in 1–2/);
  assert.match(source, /READY_TO_SHIP_TOTAL_MIN_DAYS/);
});
