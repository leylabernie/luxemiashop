const test = require('node:test');
const assert = require('node:assert/strict');
const { findStaleCopyMatches } = require('../scripts/validate-shopify-catalog-hygiene.cjs');

test('handwork hygiene applies to the product title, not descriptive copy or tags', () => {
  const matches = findStaleCopyMatches({
    title: 'Embroidered Silk Saree',
    description: 'Detailed handwork appears on the coordinating blouse fabric.',
    seo: {
      title: 'Silk Saree with Hand Work',
      description: 'A saree with handwork detailing.',
    },
    tags: ['handwork'],
  });

  assert.equal(matches.some((match) => match.includes('handwork')), false);
});

test('handwork remains blocked when it appears in the customer-facing product title', () => {
  const matches = findStaleCopyMatches({
    title: 'Hand Work Embroidered Silk Saree',
    description: 'An occasion-ready silk saree.',
    seo: { title: 'Silk Saree', description: 'Shop the collection.' },
    tags: [],
  });

  assert.deepEqual(matches, ['forbidden word: handwork in product title']);
});

test('other stale-copy rules continue scanning descriptions and SEO fields', () => {
  const matches = findStaleCopyMatches({
    title: 'Embroidered Silk Saree',
    description: 'All sales are final.',
    seo: { title: 'Silk Saree', description: 'Shop the collection.' },
    tags: [],
  });

  assert.deepEqual(matches, ['blanket all-sales-final product claim']);
});
