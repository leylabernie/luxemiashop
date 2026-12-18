const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = fs;
const {
  MAX_COMPACT_HTML_BYTES,
  validateCompactPrerenderOutputs,
  COMPACT_PRERENDER_ROUTES,
  COMPACT_PRODUCT_CARD_LIMIT,
  COMPACT_OVERFLOW_LINK_LIMIT,
  getPrerenderProductLimit,
  getPrerenderOverflowLinkLimit,
} = require('../src/lib/prerenderPayloadPolicy.cjs');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('the four oversized routes receive compact SSR products and bounded duplicate overflow links', () => {
  assert.deepEqual([...COMPACT_PRERENDER_ROUTES].sort(), [
    '/collections',
    '/collections/eid-outfits',
    '/indian-ethnic-wear-usa',
    '/menswear',
  ]);
  for (const route of COMPACT_PRERENDER_ROUTES) {
    assert.equal(getPrerenderProductLimit(route, 50), COMPACT_PRODUCT_CARD_LIMIT);
    assert.equal(getPrerenderOverflowLinkLimit(route), COMPACT_OVERFLOW_LINK_LIMIT);
  }
  assert.equal(COMPACT_PRODUCT_CARD_LIMIT, 8);
  assert.equal(COMPACT_OVERFLOW_LINK_LIMIT, 48);
  assert.equal(getPrerenderProductLimit('/collections/anarkali-suits', 50), 50);
  assert.equal(getPrerenderOverflowLinkLimit('/collections/anarkali-suits'), Infinity);
});

test('prerender applies route limits to initial product cards, hydration JSON and overflow links', () => {
  const source = read('scripts/prerender.js');
  assert.match(source, /getPrerenderProductLimit\(route\.path, MAX_COLLECTION_PRODUCTS\)/);
  assert.match(source, /getPrerenderOverflowLinkLimit\(route\.path\)/);
  assert.match(source, /buildInitialDataPayload\(collectionProducts, route\.category, route\.path\)/);
  assert.match(source, /\.slice\(0, maxLinks\)/);
});

test('built compact prerender routes are required and capped at 150 KiB', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'luxemia-prerender-size-'));
  try {
    for (const route of COMPACT_PRERENDER_ROUTES) {
      const output = path.join(dir, `${route.slice(1)}.html`);
      mkdirSync(path.dirname(output), { recursive: true });
      writeFileSync(output, Buffer.alloc(MAX_COMPACT_HTML_BYTES));
    }
    assert.equal(validateCompactPrerenderOutputs(dir).length, COMPACT_PRERENDER_ROUTES.size);
    writeFileSync(path.join(dir, 'menswear.html'), Buffer.alloc(MAX_COMPACT_HTML_BYTES + 1));
    assert.throws(() => validateCompactPrerenderOutputs(dir), /menswear prerender is .* must be at most/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('robots keeps the variant canonical comment but allows variant query crawling', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /Product \?variant= selections[\s\S]{0,220}canonical/);
  assert.doesNotMatch(robots, /^Disallow:\s*\/\*\?\*variant=/mi);
});

test('all published sitemap XML files omit variant query URLs and generator rejects query-bearing paths', () => {
  const sitemapFiles = fs.readdirSync(path.join(root, 'public'))
    .filter((name) => /^sitemap.*\.xml$/i.test(name))
    .map((name) => path.join(root, 'public', name));
  for (const dirName of ['dist', 'build']) {
    const dir = path.join(root, dirName);
    if (fs.existsSync(dir)) {
      for (const name of fs.readdirSync(dir).filter((file) => /^sitemap.*\.xml$/i.test(file))) {
        sitemapFiles.push(path.join(dir, name));
      }
    }
  }
  assert.ok(sitemapFiles.length > 0, 'at least the committed sitemap index should exist');
  for (const file of sitemapFiles) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /<loc>[^<]*\?[^<]*variant=/i, file);
  }
  assert.ok(read('scripts/generate-sitemap.cjs').includes('if (/[?#]/.test(routePath)'),
    'generator must reject query/hash sitemap paths');
});
