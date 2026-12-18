const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const { outputFiles } = buildSync({
  entryPoints: [path.join(root, 'src/lib/productDescriptionEnrichment.ts')],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'cjs',
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', outputFiles[0].text)(require, loaded, loaded.exports);
const { sanitizeUnsupportedExpressShippingHtml, sanitizeUnsupportedExpressShippingText } = loaded.exports;

test('legacy product-description text drops unsupported express carrier timing without losing useful copy', () => {
  const safe = sanitizeUnsupportedExpressShippingText(
    'Cream crepe saree with a soft drape. DHL Express takes 5–6 days after dispatch; rate at checkout. Review the listed size options before ordering.',
  );
  assert.equal(safe, 'Cream crepe saree with a soft drape. Review the listed size options before ordering.');
  assert.doesNotMatch(safe, /DHL|Express|rate at checkout/i);
});

test('legacy product HTML removes the unsupported shipping block but keeps other description blocks', () => {
  const html = '<p>Cream crepe saree with a soft drape.</p><li><strong>Shipping:</strong> DHL Express takes 5–6 days after dispatch.</li><p>Review listed size options before ordering.</p>';
  const safe = sanitizeUnsupportedExpressShippingHtml(html);
  assert.match(safe, /Cream crepe saree with a soft drape/);
  assert.match(safe, /Review listed size options before ordering/);
  assert.doesNotMatch(safe, /DHL|Express/);
});

test('published shipping and product-page copy no longer promises DHL Express', () => {
  const publishedSources = [
    'src/config/shippingTiming.cjs',
    'src/config/shippingPolicy.ts',
    'src/pages/Shipping.tsx',
    'src/pages/ShippingCustoms.tsx',
    'src/pages/ReadyToShip.tsx',
    'src/pages/CustomizableOutfits.tsx',
    'src/pages/Alterations.tsx',
    'src/components/product/DeliveryEstimate.tsx',
    'src/components/pdp/EstimatedDeliveryBadge.tsx',
    'src/components/pdp/WhyBuyFromLuxeMia.tsx',
    'src/components/collections/CommercialCollectionIntro.tsx',
    'src/lib/pinterestPinCopy.cjs',
    'public/llms.txt',
    'public/llms-full.txt',
    'public/LUXEMIA-115-PRODUCTS-COLOR-VARIANTS-SEP19.txt',
    'public/LUXEMIA-CATALOG-FIXED.txt',
    'public/LUXEMIA-CATALOG-v2-FIXED.csv',
    'docs/growth/pinterest/luxemia-pinterest-scheduler-corrected.csv',
    'docs/growth/pinterest/luxemia-pinterest-boards-corrected.csv',
  ];
  for (const file of publishedSources) assert.doesNotMatch(read(file), /DHL Express/i, file);
  const timing = require('../src/config/shippingTiming.cjs');
  assert.doesNotMatch(timing.SHIPPING_TIMING_NOTICE, /DHL|Express/i);
  assert.match(timing.SHIPPING_TIMING_NOTICE, /USPS Standard transit takes 5–14 business days/);
});
