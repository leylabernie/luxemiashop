const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.resolve(__dirname, '..');
const architecture = JSON.parse(fs.readFileSync(path.join(root, 'src/config/seoArchitecture.json'), 'utf8'));
const routes = [
  '/collections/bridal-lehengas', '/collections/party-wear-lehengas',
  '/collections/wedding-sarees', '/collections/designer-sarees',
  '/collections/sharara-suits', '/collections/gharara-suits', '/collections/anarkali-suits',
];

test('seven targeted collection landings expose answer-first sizing, handling and U.S. shipping facts', () => {
  assert.equal(routes.filter(route => architecture.routes[route]?.quickAnswer).length, 7);
  for (const route of routes) {
    const answer = architecture.routes[route].quickAnswer;
    assert.match(answer, /Standard US sizes are XS - 34 through XXL - 44/);
    assert.match(answer, /plus Custom Fit/);
    assert.match(answer, /All items are Ready to Ship/);
    assert.match(answer, /up to 3 business days of handling before dispatch/);
    assert.match(answer, /\$14\.99 under \$150/);
    assert.match(answer, /may qualify for free shipping, confirmed at checkout/);
    assert.match(answer, /5–14 business days after dispatch/);
    assert.match(answer, /8–17 business days total with full handling/);
    assert.doesNotMatch(answer, /bespoke|handwork|unstitched|semi-stitched|pure silk/i);
  }
  const listing = fs.readFileSync(path.join(root, 'src/components/collections/CategoryListing.tsx'), 'utf8');
  assert.match(listing, /quickAnswer && \(!activeSubcategory \|\| activeSubcategory\.slug === defaultSubcategory\)/);
  const runtime = fs.readFileSync(path.join(root, 'src/config/seoArchitecture.ts'), 'utf8');
  const match = runtime.match(/\/\* seo-architecture-json:start \*\/\s*([\s\S]*?)\s*\/\* seo-architecture-json:end \*\//);
  assert.ok(match);
  assert.deepEqual(JSON.parse(match[1]), architecture);
});
