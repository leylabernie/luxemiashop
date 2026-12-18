const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const architecture = JSON.parse(read('src/config/seoArchitecture.json'));
const usa = JSON.parse(read('src/config/usaLandingPage.json'));
const blogOutput = esbuild.buildSync({
  entryPoints: [path.join(root, 'src/data/blogPosts.ts')],
  bundle: true, format: 'cjs', platform: 'node', write: false,
}).outputFiles[0].text;
const blogModule = { exports: {} };
new Function('module', 'exports', 'require', blogOutput)(blogModule, blogModule.exports, require);
const { blogPosts } = blogModule.exports;

test('sherwani comparison links once to the broad menswear collection', () => {
  const post = blogPosts.find(post => post.slug === 'sherwani-versus-kurta-set');
  assert.ok(post, 'the published comparison guide must exist');
  const shopSection = post.content.match(/<h2>Products and collections to compare<\/h2>\s*<ul>([\s\S]*?)<\/ul>/);
  assert.ok(shopSection, 'the guide must retain its shopping links');
  const links = [...shopSection[1].matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)]
    .map(([, href, label]) => ({ href, label }));
  assert.deepEqual(links, [{ href: '/menswear', label: 'Sherwanis and menswear' }]);
});

test('published guides do not send shoppers to the missing groom collection', () => {
  for (const post of blogPosts) {
    assert.doesNotMatch(post.content, /href=["']\/collections\/sherwani-for-groom(?:[\/?#][^"']*)?["']/i,
      `/blog/${post.slug} must not promote the missing groom collection`);
  }
});

test('commercial titles retain target phrases without truncation', () => {
  const routes = architecture.routes;
  assert.equal(routes['/'].title, 'Indian Ethnic Wear Online USA | LuxeMia');
  assert.match(routes['/collections/sharara-suits'].title, /^Sharara Suits & Festive Sets Online USA/);
  assert.match(routes['/collections/gharara-suits'].title, /^Gharara Suit Sets Online USA/);
  for (const seo of [routes['/'], routes['/collections/sharara-suits'], routes['/collections/gharara-suits'], usa]) {
    assert.ok(seo.title.length <= 58, seo.title);
    assert.ok(seo.description.length <= 155, seo.description);
  }
});

test('USA buyer terms share one source across browser and prerender', () => {
  assert.equal(usa.buyerDetails.length, 4);
  assert.match(usa.buyerDetails[1].copy, /ready-made sizes dispatch promptly after the 3-Point Quality Assurance Check/);
  assert.match(usa.buyerDetails[1].copy, /USPS Standard transit takes 5–14 business days after dispatch/);
  assert.match(usa.buyerDetails[1].copy, /Other shipping methods and rates, if available/);
  assert.match(usa.buyerDetails[1].copy, /up to 3 business days of handling before dispatch/);
  assert.match(usa.buyerDetails[1].copy, /count handling once per outfit/);
  assert.match(usa.buyerDetails[1].copy, /8–17 business days total via USPS Standard/);
  assert.match(usa.buyerDetails[1].copy, /8–17 business days total via USPS Standard/);
  assert.match(usa.buyerDetails[1].copy, /Estimates are not guarantees/);
  assert.doesNotMatch(usa.buyerDetails[1].copy, /6–9 business days|8–12 business days total|1–2 business days/);
  assert.match(usa.buyerDetails[3].copy, /request written authorization within 7 calendar days after delivery/);
  assert.match(usa.buyerDetails[3].copy, /dispatch the authorized return within 14 calendar days after delivery/);
  assert.match(usa.buyerDetails[3].copy, /customer-paid tracked postage/);
  assert.match(usa.buyerDetails[3].copy, /cash refunds have a 10% fee/);
  assert.match(usa.buyerDetails[3].copy, /exchanges and store credit have a 0% restocking fee/);
  assert.match(usa.buyerDetails[3].copy, /Custom Fit, custom blouse-stitched and altered items are final sale/);
  assert.doesNotMatch(usa.buyerDetails[3].copy, /14-day free|14-day request window|all sales are final/i);
  for (const source of ['src/pages/nri/USA.tsx', 'src/pages/nri/NRILandingPage.tsx', 'src/lib/seoMetadata.ts', 'scripts/prerender.js']) {
    assert.ok(read(source).includes('usaLandingPage.json'), source);
  }
  assert.ok(JSON.parse(read('scripts/approved-sitemap-inventory.json')).paths.includes('/indian-ethnic-wear-usa'));
  assert.ok(read('src/pages/Index.tsx').includes("href: '/indian-ethnic-wear-usa'"));
  assert.ok(read('src/pages/nri/NRILandingPage.tsx').includes('to="/nri"'));
  assert.ok(read('src/pages/nri/NRILandingPage.tsx').includes('to="/indian-ethnic-wear-usa"'));
});

test('homepage brand graph preserves social identities and functional search target', () => {
  const graph = [...read('index.html').matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap((match) => { const data = JSON.parse(match[1]); return data['@graph'] ?? [data]; });
  const organization = graph.find((node) => node['@type'] === 'Organization');
  const website = graph.find((node) => node['@type'] === 'WebSite');
  assert.ok(organization.logo);
  assert.ok(organization.sameAs.length >= 2);
  assert.equal(website.publisher['@id'], organization['@id']);
  assert.equal(website.potentialAction.target.urlTemplate, 'https://luxemia.shop/?q={search_term_string}');
  assert.ok(read('src/components/layout/Header.tsx').includes("searchParams.get('q')"));
  assert.ok(read('src/components/search/ProductSearch.tsx').includes('useState(initialQuery)'));
});
