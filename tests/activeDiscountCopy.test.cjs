const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.resolve(__dirname, '..');

test('active FIRST10 placements retain qualification and reject retired discounts', () => {
  for (const file of ['src/components/layout/Footer.tsx', 'src/components/home/NewVisitorPopup.tsx']) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(source, /10% off an eligible first order/);
    assert.match(source, /One use per customer/);
    assert.match(source, /Final eligibility is confirmed at checkout/);
    assert.doesNotMatch(source, /LUXE(?:10|15|20)|no minimum purchase requirement/i);
  }
  const offer = fs.readFileSync(path.join(root, 'src/config/welcomeOffer.ts'), 'utf8');
  assert.match(offer, /code: 'FIRST10'/);
});

test('retired seasonal validator and content remain removed', () => {
  assert.equal(fs.existsSync(path.join(root, 'scripts/validate-navratri-traffic.cjs')), false);
  assert.equal(fs.existsSync(path.join(root, 'src/pages/NavratriOutfits.tsx')), false);
  assert.doesNotMatch(fs.readFileSync(path.join(root, 'package.json'), 'utf8'), /validate-navratri-traffic/);
});
