const test = require('node:test');
const assert = require('node:assert/strict');
const { findStaleCopyMatches } = require('../scripts/validate-shopify-catalog-hygiene.cjs');

const matchesFor = (description) => findStaleCopyMatches({ title: 'Silk Saree', description, tags: [] });

test('handwork hygiene applies to the product title, not descriptive copy or tags', () => {
  const matches = findStaleCopyMatches({
    title: 'Embroidered Silk Saree',
    description: 'Detailed handwork appears on the coordinating blouse fabric.',
    seo: { title: 'Silk Saree with Hand Work', description: 'A saree with handwork detailing.' },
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
    title: 'Embroidered Silk Saree', description: 'All sales are final.',
    seo: { title: 'Silk Saree', description: 'Shop the collection.' }, tags: [],
  });
  assert.deepEqual(matches, ['blanket all-sales-final product claim']);
});

test('current return dispatch and shipping transit wording is allowed', () => {
  for (const phrase of [
    '14-day return dispatch window',
    'dispatch within 14 days after authorization',
    'No unboxing video required.',
    'No unboxing video is required.',
    'USPS Standard takes up to 14 days after dispatch.',
  ]) assert.deepEqual(matchesFor(phrase), [], phrase);
});

test('legacy return, notice, and unboxing-video promises are blocked', () => {
  const cases = [
    ['30-day return policy', 'legacy 14/15/30-day return promise'],
    ['48 hours notice is required for a return.', 'legacy 48-hour return notice promise'],
    ['Free 14-day returns.', 'legacy 14/15/30-day return promise'],
    ['Easy 14-day returns.', 'legacy 14/15/30-day return promise'],
    ['An unboxing video is required for all returns.', 'required unboxing video'],
    ['You must submit an unboxing video.', 'required unboxing video'],
  ];
  for (const [phrase, expected] of cases) assert.deepEqual(matchesFor(phrase), [expected], phrase);
});
