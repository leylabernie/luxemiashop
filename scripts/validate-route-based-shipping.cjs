#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const failures = [];
const requireAll = (relative, snippets) => {
  const source = read(relative);
  for (const snippet of snippets) {
    const escaped = snippet.replace(/&/g, '&amp;');
    if (!source.includes(snippet) && !source.includes(escaped)) failures.push(`${relative} missing: ${snippet}`);
  }
};

requireAll('package.json', [
  'node scripts/apply-route-based-shipping-growth.cjs',
  'node scripts/apply-route-shipping-seo-fix.cjs',
  'node scripts/validate-route-based-shipping.cjs',
]);
requireAll('src/config/shippingPolicy.ts', [
  'US_FREE_SHIPPING_THRESHOLD = 150',
  'standardRate: 24.99',
  'standardRate: 29.99',
  'standardRate: 49.99',
  'standardRate: 59.99',
]);
requireAll('src/pages/Shipping.tsx', [
  'Standard Shipping Rates',
  'Handling happens before dispatch; carrier transit starts after dispatch.',
  'SHIPPING_ZONES',
  'formatShippingThreshold',
]);
requireAll('src/pages/ShippingCustoms.tsx', [
  'International Shipping, Duties & Taxes',
  'DESTINATION_IMPORT_NOTICE',
]);
requireAll('src/pages/ReadyToShip.tsx', [
  'isMadeToOrderProduct',
  'product.node.availableForSale === false',
  'SHIPPING_TIMING_NOTICE',
  'Ready to Ship means the style is stocked',
]);
requireAll('src/pages/Index.tsx', [
  'id="shop-by-need-heading"',
  'LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius',
  'orders at $150+ after discounts may qualify for free standard shipping',
]);
requireAll('src/components/cart/CartDrawer.tsx', [
  'US_FREE_SHIPPING_THRESHOLD',
  'Destination, local-currency conversion and final delivery options are confirmed at checkout.',
  'U.S. orders at $150+ after discounts may qualify for free standard shipping.',
]);
requireAll('src/config/seoArchitecture.ts', [
  'Indian Wedding Lehengas & Sarees Online USA | LuxeMia.shop',
  'Shop ready-to-ship Indian wedding outfits, bridal lehengas, sarees, suits & sherwanis in the USA. Fast 5–7 day delivery, sizes XS–XXL & Custom Fit.',
  'Indian Lehenga Choli Online USA | Ready-to-Ship | LuxeMia',
  'Indian Sarees Online USA | Party & Wedding Sarees | LuxeMia',
  'Indian Salwar Suits & Palazzo Sets Online USA | LuxeMia',
  "Men's Indian Sherwanis & Kurta Sets Online USA | LuxeMia",
]);
requireAll('src/config/seoArchitecture.json', [
  'Indian Wedding Lehengas & Sarees Online USA | LuxeMia.shop',
  'Shop ready-to-ship Indian wedding outfits, bridal lehengas, sarees, suits & sherwanis in the USA. Fast 5–7 day delivery, sizes XS–XXL & Custom Fit.',
  'Indian Lehenga Choli Online USA | Ready-to-Ship | LuxeMia',
  'Indian Sarees Online USA | Party & Wedding Sarees | LuxeMia',
  'Indian Salwar Suits & Palazzo Sets Online USA | LuxeMia',
  "Men's Indian Sherwanis & Kurta Sets Online USA | LuxeMia",
]);
requireAll('src/lib/schema.ts', [
  "SHIPPING_COUNTRIES = ['US', 'CA', 'GB', 'AU', 'NZ', 'ZA', 'MU']",
  "ORGANIZATION_NAME = 'LuxeMia.shop'",
  "ORGANIZATION_ALTERNATE_NAME = 'LuxeMia Indian Wedding Wear'",
  'createService(\'us-standard-shipping\'',
  'createService(\'canada-uk-standard-shipping\'',
  'createService(\'australia-nz-standard-shipping\'',
  'createService(\'south-africa-standard-shipping\'',
  'createService(\'mauritius-standard-shipping\'',
]);
requireAll('scripts/prerender.js', [
  "loadTsModule('src/lib/schema.ts')",
  'generateOfferShippingReferences',
  'shippingDetails: generateOfferShippingReferences()',
]);
requireAll('index.html', [
  'Indian Wedding Lehengas & Sarees Online USA | LuxeMia.shop',
  'https://luxemia.shop/#canada-uk-standard-shipping',
  'https://luxemia.shop/#australia-nz-standard-shipping',
  'https://luxemia.shop/#south-africa-standard-shipping',
  'https://luxemia.shop/#mauritius-standard-shipping',
  '"ClothingStore"',
]);

const blocked = [
  /MerchantReturnNotPermitted/i,
  /Glamour Indian Wear/i,
  /United States addresses only/i,
  /U\.S\. delivery only/i,
  /\$12[^\n]{0,80}(?:shipping|below \$150)/i,
  /free[^\n]{0,50}\$150/i,
  /International standard shipping is \$14\.99 below \$300/i,
];

const removeSanitizerRegexLiterals = (source) => source
  .split('\n')
  .map((line) => line.includes('.replace(/')
    ? line.replace(/\.replace\(\/.*\/[dgimsuvy]*,\s*/, '.replace(<legacy-pattern>, ')
    : line)
  .join('\n');

for (const relative of [
  'index.html',
  'src/pages/Index.tsx',
  'src/pages/Shipping.tsx',
  'src/pages/ShippingCustoms.tsx',
  'src/pages/ReadyToShip.tsx',
  'src/components/cart/CartDrawer.tsx',
  'src/lib/schema.ts',
  'scripts/prerender.js',
  'public/llms.txt',
  'api/merchant-feed.ts',
]) {
  const rawSource = read(relative);
  const source = relative === 'scripts/prerender.js'
    ? removeSanitizerRegexLiterals(rawSource)
    : rawSource;
  for (const pattern of blocked) {
    const match = source.match(pattern);
    if (!match || match.index === undefined) continue;
    const line = source.slice(0, match.index).split('\n').length;
    const context = source
      .slice(Math.max(0, match.index - 80), Math.min(source.length, match.index + match[0].length + 80))
      .replace(/\s+/g, ' ')
      .trim();
    failures.push(`${relative}:${line} contains stale policy matching ${pattern}; context: ${context}`);
  }
}

if (failures.length) {
  console.error('[route-shipping] Validation failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('[route-shipping] OK — five route-based zones, exact thresholds, structured data, Ready-to-Ship filtering and homepage discovery are aligned.');
