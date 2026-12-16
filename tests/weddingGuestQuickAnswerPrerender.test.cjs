const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const prerender = fs.readFileSync(path.join(root, 'scripts/prerender.js'), 'utf8');
const route = '/collections/wedding-guest-outfits';
const answer = 'For an Indian wedding in the USA, choose a lehenga choli or Anarkali suit for the Sangeet and Mehendi, and a draped saree or Indo-Western gown for the ceremony or Reception.';
const redirects = new Map([
  ['/blog/kanchipuram-silk-saree-south-indian-wedding-guide', '/sarees'],
  ['/blog/indian-fashion-glossary-50-terms-garments-fabrics-embroidery-jewelry', '/collections'],
  ['/blog/indian-jewelry-glossary-40-terms-kundan-polki-jhumka-maang-tikka', '/jewelry'],
  ['/blog/indian-wedding-dress-complete-guide', '/collections/wedding-guest-outfits'],
  ['/blog/how-to-choose-perfect-lehenga-wedding-2026', '/lehengas'],
  ['/blog/neeta-lulla-designer-profile-national-award-costume-bridal', '/about'],
]);

test('the six legacy blog redirects are unique, permanent, and retain the approved destinations', () => {
  for (const [source, destination] of redirects) {
    const matches = vercel.redirects.filter(redirect => redirect.source === source);
    assert.equal(matches.length, 1, `${source} should have exactly one redirect`);
    assert.equal(matches[0].destination, destination, source);
    assert.equal(matches[0].permanent, true, `${source} must be a permanent redirect`);
  }
});

test('the wedding guest collection prerender includes its Quick Answer copy', () => {
  const routeStart = prerender.indexOf(`path: '${route}'`);
  assert.notEqual(routeStart, -1, `${route} must be included in the prerender route inventory`);
  const routeEnd = prerender.indexOf("path: '/collections/", routeStart + 1);
  const routeDefinition = prerender.slice(routeStart, routeEnd === -1 ? undefined : routeEnd);
  assert.match(routeDefinition, /<h2>Quick Answer<\/h2>/);
  assert.ok(routeDefinition.includes(answer), 'Quick Answer text should match the WeddingGuestOutfits page');
});

test('generated wedding guest HTML exposes the Quick Answer to static crawlers when present', () => {
  const output = path.join(root, 'dist/_prerender/collections/wedding-guest-outfits.html');
  if (!fs.existsSync(output)) return;
  const html = fs.readFileSync(output, 'utf8');
  assert.match(html, /Quick Answer/);
  assert.ok(html.includes(answer));
});
