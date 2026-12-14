const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'src/components/WhatsAppButton.tsx'), 'utf8');

test('product-page WhatsApp concierge moves to the left gutter, clear of right-side product controls', () => {
  assert.match(source, /isProductRoute \? 'bottom-36 md:bottom-24 left-4 right-auto'/);
  assert.doesNotMatch(source, /isProductRoute \? '[^']*right-\d/);
});

test('non-product routes retain the standard right-side floating WhatsApp placement', () => {
  assert.match(source, /: 'bottom-20 md:bottom-6 right-4'/);
});
