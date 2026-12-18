import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { hasNativeFullStitchingOptions, hasNativeStitchingChoices } from '../src/lib/serviceAddOns.ts';
import { productShippingTimingNotice, alterationShippingTimingNotice } from '../src/config/shippingTiming.cjs';

const source = readFileSync(new URL('../src/pages/ProductDetail.tsx', import.meta.url), 'utf8');
// Evaluate the real expressions with their real shared timing dependencies.
const deliveryExpression = source.match(/question: `What is the delivery time[^\n]+\n\s*answer: ([\s\S]+?)\n    \},/)[1];
const careExpression = source.match(/question: `How should I care[^\n]+\n\s*answer: ([\s\S]+?)\n    \}/)[1];
const evaluateDelivery = new Function('product', 'productShippingTimingNotice', `return ${deliveryExpression};`);
const delivery = product => evaluateDelivery(product, productShippingTimingNotice);
const care = new Function('product', 'productCare', 'hasNativeFullStitchingOptions', 'isJewelryProduct', `return ${careExpression};`);
const productFor = sizes => ({
  title: 'Net Lehenga Choli', productType: 'Lehenga Choli', description: '', tags: [],
  options: [
    { name: 'Stitching', values: ['Unstitched (Fabric Only)', 'Standard Stitched', 'Custom Stitched'] },
    { name: 'Size', values: ['Fabric Only', ...sizes, 'Custom Fit'] },
  ],
  variants: { edges: [
    ['Unstitched (Fabric Only)', 'Fabric Only'],
    ...sizes.map(size => ['Standard Stitched', size]),
    ['Custom Stitched', 'Custom Fit'],
  ].map(([stitching, size]) => ({ node: { selectedOptions: [
    { name: 'Stitching', value: stitching }, { name: 'Size', value: size },
  ] } })) },
});

test('native FAQs use shared timing and construction cautions for 32–42, 32–44 and 32–46', () => {
  for (const count of [6, 7, 8]) {
    const product = productFor(['32', '34', '36', '38', '40', '42', '44', '46'].slice(0, count));
    for (const tags of [[], ['construction:Unstitched'], ['availability:Confirm before ordering']]) {
      product.tags = tags;
      const answer = delivery(product);
      assert.ok(answer.startsWith(productShippingTimingNotice()));
      assert.match(answer, /fabric-only selections require separate tailoring before wear/);
      assert.match(answer, /up to 3 business days of handling before dispatch/);
      assert.match(answer, /USPS Standard transit takes 5–14 business days after dispatch/);
      assert.match(answer, /Other shipping methods and rates, if available/);
      assert.match(answer, /Dates are estimates, not guarantees/);
      assert.doesNotMatch(answer, /1–2 business|6–9 business|8–12 business|3–4 business|4–5 week/);
    }
    assert.doesNotMatch(care(product, null, hasNativeFullStitchingOptions, false), /dry clean|hand wash|iron/i);
    assert.match(care(product, null, hasNativeFullStitchingOptions, false), /not specified.*care label.*contact LuxeMia/);
    assert.equal(care(product, 'Supplier-confirmed care instruction.', hasNativeFullStitchingOptions, false), 'Supplier-confirmed care instruction.');
  }
});

test('product FAQ ignores legacy listing metadata and care remains product-specific', () => {
  const product = { title: 'Ready-made suit', description: '', tags: [] };
  assert.ok(delivery(product).startsWith(productShippingTimingNotice()));
  assert.equal(delivery({ ...product, shipsWithinDays: 4 }), delivery(product));
  assert.doesNotMatch(delivery(product), /1–2 business|6–9 business|8–12 business/);
  product.tags = ['construction:Unstitched'];
  assert.match(delivery(product), /fabric-only selections require separate tailoring before wear/);
  assert.match(care(product, null, hasNativeFullStitchingOptions, false), /Dry cleaning is recommended/);
  assert.match(care(product, null, hasNativeFullStitchingOptions, true), /Keep jewelry away/);
  assert.match(source, /faqs=\{productFaqs\}/);
  assert.match(source, /productFaqs\.map/);
});

test('catalog-only variant data gets neutral stitching copy without weakening billing validation', () => {
  const product = productFor(['32', '34', '36', '38', '40', '42']);
  product.variants.edges = product.variants.edges.slice(0, 1);
  assert.equal(hasNativeStitchingChoices(product), true);
  assert.equal(hasNativeFullStitchingOptions(product), false);
  for (const values of [['Stitched'], ['Unstitched'], ['Unstitched', 'Ready-made'],
    ['Unstitched (Fabric Only)', 'Standard Stitched', 'Standard Stitched']]) {
    product.options[0].values = values;
    assert.equal(hasNativeStitchingChoices(product), false);
  }
  assert.equal(hasNativeStitchingChoices({ title: 'Saree', description: '' }), false);
  const card = readFileSync(new URL('../src/components/ui/ProductCard.tsx', import.meta.url), 'utf8');
  assert.match(card, /const hasStitchingChoices = hasNativeStitchingChoices\(product.node\)/);
  assert.match(card, /hasStitchingChoices \? 'Stitching options available'/);
  assert.doesNotMatch(card, /getShipByLabel|shipsWithin/);
  for (const path of ['../src/components/home/NewArrivals.tsx', '../src/components/collections/CategoryListing.tsx', '../src/components/collections/ProductGrid.tsx']) {
    assert.match(readFileSync(new URL(path, import.meta.url), 'utf8'), /<ProductCard/);
  }
});

test('crawler delivery and FAQ JSON-LD retain shared timing plus native construction and source-only care', () => {
  const prerender = readFileSync(new URL('../scripts/prerender.js', import.meta.url), 'utf8');
  assert.match(prerender, /hasNativeFullStitchingOptions.*loadTsModule\('src\/lib\/serviceAddOns.ts'\)/);
  assert.match(prerender, /const nativeStitching = hasNativeFullStitchingOptions\(p\)/);
  const evalStatic = (name, p, nativeStitching) => {
    const scope = {
      p, nativeStitching, isCustomizable: false, productAttributes: { jewelry: false },
      isMadeToOrderProduct: () => false,
      customTimingApplies: nativeStitching
        || p.tags?.includes('construction:Unstitched')
        || p.tags?.includes('availability:Confirm before ordering'),
      productShippingTimingNotice, alterationShippingTimingNotice,
    };
    const evaluate = key => {
      const expression = prerender.match(new RegExp(`const ${key} = ([\\s\\S]+?);\\n`))[1];
      return new Function(...Object.keys(scope), `return ${expression};`)(...Object.values(scope));
    };
    if (name === 'deliveryAnswer') scope.shippingEstimate = evaluate('shippingEstimate');
    return evaluate(name);
  };
  const product = productFor(['32', '34', '36', '38', '40', '42']);
  const serverDelivery = evalStatic('deliveryAnswer', product, true);
  assert.ok(serverDelivery.startsWith(alterationShippingTimingNotice()));
  assert.ok(delivery(product).startsWith(productShippingTimingNotice()));
  assert.equal(serverDelivery, evalStatic('shippingEstimate', product, true));
  assert.match(serverDelivery, /supplied as fabric for separate tailoring before wearing/);
  assert.match(serverDelivery, /up to 3 business days of handling before dispatch/);
  assert.match(serverDelivery, /USPS Standard transit takes 5–14 business days after dispatch/);
  assert.doesNotMatch(serverDelivery, /6–9 business days|8–12 business days total/);
  assert.equal(evalStatic('careAnswer', product, true), care(product, null, hasNativeFullStitchingOptions, false));
  product.careInstructionsMetafield = { value: 'Verified care.' };
  assert.equal(evalStatic('careAnswer', product, true), 'Verified care.');
  assert.match(prerender, /careInstructionsMetafield: metafield\(namespace: "custom", key: "care_instructions"\)/);
  assert.match(prerender, /answer: deliveryAnswer/);
  assert.match(prerender, /answer: careAnswer/);
});
