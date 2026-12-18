const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

function loadSchema() {
  const { outputFiles } = buildSync({
    entryPoints: [path.join(root, 'src/lib/schema.ts')],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    logLevel: 'silent',
  });
  const module = { exports: {} };
  new Function('module', 'exports', 'require', outputFiles[0].text)(module, module.exports, require);
  return module.exports;
}

function shippingServicesFrom(html) {
  const match = html.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>\s*(\{[\s\S]*?)\s*<\/script>/i);
  assert.ok(match, 'homepage JSON-LD graph is present');
  const graph = JSON.parse(match[1])['@graph'] || [];
  return graph.filter(node => node['@type'] === 'ShippingService');
}

const sortById = list => [...list].sort((a, b) => String(a['@id']).localeCompare(String(b['@id'])));

test('numeric transit estimates are omitted until business-day schedules are represented', () => {
  const { generateUsShippingServiceSchema, PUBLISHED_TRANSIT_COUNTRIES } = loadSchema();
  const services = generateUsShippingServiceSchema();
  assert.deepEqual(PUBLISHED_TRANSIT_COUNTRIES, ['US']);

  for (const service of services) {
    for (const condition of service.shippingConditions) {
      assert.equal(condition.transitTime, undefined,
        'do not serialize an ambiguous calendar-day range as business days');
    }
  }
});

test('structured data omits the transit estimate unless business-day schedule data is available', () => {
  const schema = read('src/lib/schema.ts');
  assert.match(schema, /Omit numeric transit estimates from schema/);
  assert.doesNotMatch(schema, /minValue: USPS_STANDARD_TRANSIT_MIN_DAYS/);

  const script = read('scripts/apply-route-based-shipping-growth.cjs');
  assert.match(script, /structured data omits numeric durations/);
  assert.match(script, /No weekday schedule is currently serialized/);
  assert.doesNotMatch(script, /transitTime: (?:generatePublishedTransitTime|publishedTransitTime)\(/);
  assert.doesNotMatch(script, /minValue: 5,\n\s*maxValue: 7/, 'build rewriter must not hardcode the transit window');
});

test('offers still reference global policies without copying rates or delivery estimates', () => {
  const { generateProductSchema, generateUsShippingServiceSchema } = loadSchema();
  const offer = generateProductSchema({
    name: 'Transit fixture',
    description: 'Fixture',
    url: 'https://luxemia.shop/product/fixture',
    image: [],
    sku: 'fixture',
    price: '99.00',
    currency: 'USD',
    availability: 'InStock',
  }).offers;
  assert.deepEqual(
    offer.shippingDetails,
    generateUsShippingServiceSchema().map(service => ({
      '@type': 'OfferShippingDetails',
      hasShippingService: { '@id': service['@id'] },
    })),
  );
  assert.doesNotMatch(JSON.stringify(offer.shippingDetails), /shippingRate|orderValue|deliveryTime|transitTime/);
});

test('homepage Organization graph matches the schema module exactly', () => {
  const { generateUsShippingServiceSchema } = loadSchema();
  const homepageServices = shippingServicesFrom(read('index.html'));
  assert.equal(homepageServices.length, 5);
  assert.deepEqual(sortById(homepageServices), sortById(generateUsShippingServiceSchema()));
});
