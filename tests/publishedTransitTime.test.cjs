const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const {
  USPS_STANDARD_TRANSIT_MIN_DAYS,
  USPS_STANDARD_TRANSIT_MAX_DAYS,
} = require('../src/config/shippingTiming.cjs');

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

test('published USPS transit window is emitted only for the U.S. Standard service', () => {
  const { generateUsShippingServiceSchema, PUBLISHED_TRANSIT_COUNTRIES } = loadSchema();
  const services = generateUsShippingServiceSchema();
  assert.deepEqual(PUBLISHED_TRANSIT_COUNTRIES, ['US']);

  const withTransit = [];
  for (const service of services) {
    const destinations = [].concat(service.shippingConditions[0].shippingDestination.addressCountry);
    const expectations = service.shippingConditions.map(condition => condition.transitTime);
    if (destinations.every(code => PUBLISHED_TRANSIT_COUNTRIES.includes(code))) {
      withTransit.push(service['@id'].split('#').pop());
      for (const transit of expectations) {
        assert.deepEqual(transit, {
          '@type': 'ServicePeriod',
          businessDays: {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['https://schema.org/Monday', 'https://schema.org/Tuesday', 'https://schema.org/Wednesday', 'https://schema.org/Thursday', 'https://schema.org/Friday'],
          },
          duration: {
            '@type': 'QuantitativeValue',
            minValue: USPS_STANDARD_TRANSIT_MIN_DAYS,
            maxValue: USPS_STANDARD_TRANSIT_MAX_DAYS,
            unitCode: 'DAY',
          },
        });
      }
    } else {
      // No published transit window exists for these destinations, so none is
      // emitted rather than an inferred number.
      for (const transit of expectations) assert.equal(transit, undefined);
    }
  }
  assert.deepEqual(withTransit.sort(), ['us-standard-shipping']);
});

test('transit estimates restate the single timing source instead of a literal', () => {
  const schema = read('src/lib/schema.ts');
  assert.match(schema, /from '\.\.\/config\/shippingTiming\.cjs'/);
  assert.match(schema, /minValue: USPS_STANDARD_TRANSIT_MIN_DAYS/);
  assert.match(schema, /maxValue: USPS_STANDARD_TRANSIT_MAX_DAYS/);
  assert.doesNotMatch(schema, /minValue: 5|maxValue: 7/);

  const script = read('scripts/apply-route-based-shipping-growth.cjs');
  assert.match(
    script,
    /require\('\.\.\/src\/config\/shippingTiming\.cjs'\)/,
    'build rewriter must read the shared timing constants',
  );
  assert.match(script, /transitTime: generatePublishedTransitTime\(\)/, 'build rewriter must keep schema transit wiring');
  assert.match(script, /transitTime: publishedTransitTime\(\)/, 'build rewriter must keep homepage transit wiring');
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

 test('excluded products never inherit a blanket preference-return window', () => {
  const { generateOrganizationSchema } = loadSchema();
  assert.equal(generateOrganizationSchema().hasMerchantReturnPolicy, undefined);
  assert.doesNotMatch(read('index.html'), /hasMerchantReturnPolicy|merchantReturnDays/);
});
