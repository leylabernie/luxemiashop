const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const redirects = [
  ['/blog/kanchipuram-silk-saree-south-indian-wedding-guide', '/sarees'],
  ['/blog/indian-fashion-glossary-50-terms-garments-fabrics-embroidery-jewelry', '/collections'],
  ['/blog/indian-jewelry-glossary-40-terms-kundan-polki-jhumka-maang-tikka', '/jewelry'],
  ['/blog/indian-wedding-dress-complete-guide', '/collections/wedding-guest-outfits'],
  ['/blog/how-to-choose-perfect-lehenga-wedding-2026', '/lehengas'],
  ['/blog/neeta-lulla-designer-profile-national-award-costume-bridal', '/about'],
  ['/blog/what-to-pack-indian-wedding-from-usa-nri-guide', '/wedding-guest-outfits'],
];

test('GSC legacy blog URLs receive their requested permanent Vercel redirects', () => {
  const config = JSON.parse(read('vercel.json'));
  for (const [source, destination] of redirects) {
    const matches = config.redirects.filter(rule => rule.source === source);
    assert.equal(matches.length, 1, `${source} should have exactly one rule`);
    assert.equal(matches[0].destination, destination, source);
    assert.equal(matches[0].statusCode, 301, `${source} must return a permanent 301`);
  }
});

test('variant query URLs remain crawlable while canonical logic stays query-free', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /\?variant=/);
  assert.doesNotMatch(robots, /^\s*Disallow:\s*[^\r\n]*\?/im);
  const noiseParams = read('middleware.ts').match(/const INDEXATION_NOISE_PARAMS[^=]*=\s*new Set(?:<string>)?\(\[([\s\S]*?)\]\);/);
  assert.ok(noiseParams, 'indexation-noise parameter registry exists');
  assert.doesNotMatch(noiseParams[1], /['"]variant['"]/);
  assert.match(read('src/lib/canonicalUrl.ts'), /const \{ pathname \} = new URL\(pathOrUrl/);
  assert.doesNotMatch(read('src/lib/canonicalUrl.ts'), /searchParams/);
});

test('redirect destinations exist as app routes and retired article is absent from published blog inventory', () => {
  const app = read('src/App.tsx');
  const seoArchitecture = read('src/config/seoArchitecture.ts');
  assert.match(app, /path="\/wedding-guest-outfits"/);
  assert.match(app, /path="\/indian-wedding-glossary"/);
  assert.match(app, /path="\/blog\/:slug"/);
  assert.doesNotMatch(seoArchitecture, /\/blog\/(?:kanchipuram-silk-saree-south-indian-wedding-guide|indian-fashion-glossary-50-terms-garments-fabrics-embroidery-jewelry|indian-jewelry-glossary-40-terms-kundan-polki-jhumka-maang-tikka|indian-wedding-dress-complete-guide|how-to-choose-perfect-lehenga-wedding-2026|neeta-lulla-designer-profile-national-award-costume-bridal|what-to-pack-indian-wedding-from-usa-nri-guide)/);
  assert.doesNotMatch(read('src/data/blogPosts.ts'), /what-to-pack-indian-wedding-from-usa-nri-guide/);
  assert.doesNotMatch(read('src/data/recoveredBlogPosts.ts'), /what-to-pack-indian-wedding-from-usa-nri-guide/);
});

test('sitemap generator excludes redirected and archived product paths before emitting URLs', () => {
  const generator = read('scripts/generate-sitemap.cjs');
  assert.match(generator, /exactRedirectSources/);
  assert.match(generator, /reversibleArchives/);
  assert.match(generator, /legacyGoneHandles/);
  assert.match(generator, /deadHandles/);
  assert.match(generator, /validatedPathSet\.has\(`\/product\/\$\{product\.handle\}`\)/);
  const sitemap = read('public/sitemap.xml');
  assert.doesNotMatch(sitemap, /\/product\/(?:archived|removed|deleted)-/i);
});

test('cart quantity controls have 44px targets and short viewport footer leaves a minimum content region', () => {
  const cart = read('src/components/cart/CartDrawer.tsx');
  for (const label of ['Decrease quantity', 'Increase quantity']) {
    const index = cart.indexOf(`aria-label="${label}"`);
    assert.notEqual(index, -1, label);
    const preceding = cart.slice(Math.max(0, index - 240), index);
    assert.match(preceding, /h-11\s+w-11/, label);
  }
  assert.match(cart, /\[@media\(max-height:700px\)\]:py-2/);
  assert.match(cart, /\[@media\(max-height:700px\)\]:max-h-\[calc\(100dvh-320px\)\]/);
  assert.match(cart, /\[@media\(max-height:700px\)\]:overflow-y-auto/);
});
