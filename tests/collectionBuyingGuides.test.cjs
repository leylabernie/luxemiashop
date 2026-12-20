const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const architecture = JSON.parse(read('src/config/seoArchitecture.json'));
const runtimeArchitecture = read('src/config/seoArchitecture.ts');
const prerender = read('scripts/prerender.js');
const page = read('src/pages/Indowestern.tsx');
const landings = read('src/config/commercialLandingPages.tsx');
const { guides, renderBuyingGuideHtml, renderIndowesternBuyingGuideHtml, renderShararaBuyingGuideHtml } =
  require('../src/lib/collectionBuyingGuide.cjs');

const wordCount = (guide) =>
  [guide.intro, ...guide.sections.map((section) => section.body)]
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length;

test('the Indo-Western collection has one shared, long-tail H1 and metadata', () => {
  const seo = architecture.routes['/indowestern'];
  assert.ok(seo, 'SEO architecture must define /indowestern');
  assert.match(seo.h1, /Indo-Western/);
  assert.match(seo.h1, /Fusion/);
  assert.match(seo.h1, /USA$/, 'H1 should name the U.S. market the collection ships to');
  // Mirrors the emitted limits enforced by validate-seo-architecture.cjs.
  assert.ok(seo.title.length <= 58, `title is ${seo.title.length} chars`);
  assert.ok(seo.description.length <= 155, `description is ${seo.description.length} chars`);
  assert.match(seo.title, /\| LuxeMia$/);
});

test('the runtime architecture block stays byte-identical to the JSON file', () => {
  const match = runtimeArchitecture.match(
    /\/\* seo-architecture-json:start \*\/\s*([\s\S]*?)\s*\/\* seo-architecture-json:end \*\//,
  );
  assert.ok(match, 'runtime SEO architecture marker block is missing');
  assert.deepEqual(JSON.parse(match[1]), architecture);
});

test('wedding-guest collection copy uses current route timing and qualified shipping eligibility', () => {
  const weddingGuest = read('src/pages/WeddingGuestOutfits.tsx');
  const description = architecture.routes['/collections/wedding-guest-outfits'].description;
  assert.match(weddingGuest, /SHIPPING_TIMING_NOTICE/);
  assert.match(weddingGuest, /US_SHIPPING_RATE_NOTICE/);
  assert.match(read('src/config/shippingPolicy.ts'), /Orders at \$150\+ after discounts may qualify for free standard shipping; checkout confirms eligibility/);
  assert.doesNotMatch(weddingGuest, /with free U\.S\. standard shipping on orders \$150\+/);
  assert.match(description, /up to 3 business days/);
  assert.match(description, /USPS Standard transit takes 5–14 business days/);
  assert.match(description, /other rates confirmed at checkout/);
  assert.doesNotMatch(`${weddingGuest} ${description}`, /2[–-]4 business days|3[–-]5 business days|6[–-]9 business days|8[–-]12 business days/);
});

test('SEO threshold claims remain conditional on discounts and checkout eligibility', () => {
  for (const [route, seo] of Object.entries(architecture.routes)) {
    if (!/\$150\+/.test(seo.description) || !/free/i.test(seo.description)) continue;
    assert.match(seo.description, /may be free at \$150\+ after discounts; checkout confirms eligibility/i, route);
  }
});

test('every collection buying guide stays within the 150–200 word target', () => {
  for (const [slug, guide] of Object.entries(guides)) {
    const words = wordCount(guide);
    assert.ok(words >= 150 && words <= 200, `${slug} guide is ${words} words`);
    assert.ok(guide.sections.length >= 3, `${slug} should separate silhouettes, fabric and delivery`);
    for (const section of guide.sections) {
      assert.ok(section.heading.length > 0 && section.body.length > 0);
    }
    assert.ok(guide.heading.length > 0 && guide.intro.length > 0);
  }
});

test('guides link to occasion hubs with site-relative, indexable paths only', () => {
  for (const [slug, guide] of Object.entries(guides)) {
    assert.ok(guide.links.length >= 4, `${slug} should link to the hubs it sells from`);
    for (const link of guide.links) {
      assert.match(link.href, /^\/(?!\/)/, `${slug}: ${link.href} must be site-relative`);
      assert.doesNotMatch(link.href, /\?/, `${slug}: crawlable links must not point at noindex facets`);
    }
  }
});

test('guides state the approved handling and route-based transit timing without fixed dispatch promises', () => {
  for (const [slug, guide] of Object.entries(guides)) {
    const delivery = guide.sections.at(-1).body;
    assert.match(delivery, /\$14\.99/, slug);
    assert.match(delivery, /\$150/, slug);
    assert.match(delivery, /dispatch promptly after the 3-Point Quality Assurance Check/, slug);
    assert.match(delivery, /up to 3 business days of handling before dispatch/, slug);
    assert.match(delivery, /count handling once per outfit/, slug);
    assert.match(delivery, /USPS Standard transit takes 5–14 business days after dispatch/, slug);
    assert.match(delivery, /Other shipping methods and rates, if available/, slug);
    assert.match(delivery, /8–17 days total via USPS Standard/, slug);
    assert.match(delivery, /8–17 days total via USPS Standard/, slug);
    assert.match(delivery, /estimates are not guarantees/i, slug);
    assert.doesNotMatch(delivery, /1–2 business days|3–5 business days|6–9 business days|8–12 business days/);
  }
});

test('the prerendered guide HTML is complete, escaped and crawlable', () => {
  const renderers = {
    indowestern: renderIndowesternBuyingGuideHtml,
    sharara: renderShararaBuyingGuideHtml,
  };
  for (const [slug, guide] of Object.entries(guides)) {
    const html = renderers[slug]();
    assert.equal(html, renderBuyingGuideHtml(guide), `${slug} wrapper must use the shared renderer`);
    assert.ok(html.includes(guide.intro), `${slug}: prerendered HTML must carry the guide intro`);
    for (const section of guide.sections) {
      assert.ok(html.includes(`<h3>${section.heading}</h3>`), `${slug}: missing section ${section.heading}`);
      assert.ok(html.includes(section.body), `${slug}: missing body for ${section.heading}`);
    }
    for (const link of guide.links) {
      assert.ok(html.includes(`<li><a href="${link.href}">${link.label}</a></li>`), `${slug}: missing ${link.href}`);
    }
    assert.equal((html.match(/<h3>/g) || []).length, guide.sections.length + 1);
    assert.doesNotMatch(html, /<script|on\w+=/i, `${slug}: guide markup must stay plain text and links`);
  }
});

test('the React pages and prerenderer all read the shared architecture and guide JSON', () => {
  assert.match(page, /getIndexableRouteSeo\('\/indowestern'\)/);
  assert.match(page, /from '@\/config\/indowesternBuyingGuide\.json'/);
  assert.match(page, /title=\{indowesternSeo\.h1\}/);
  assert.doesNotMatch(page, /Indo-Western Dresses & Fusion Wear Online USA \| LuxeMia/, 'page must not hardcode a parallel title');

  assert.match(landings, /from '@\/config\/shararaBuyingGuide\.json'/);
  assert.match(landings, /shararaBuyingGuide\.sections\.map/);
  assert.doesNotMatch(landings, /Compare Sharara Suit Details Before Ordering/, 'landing must not keep a parallel copy of the guide');

  assert.match(prerender, /from '\.\.\/src\/lib\/collectionBuyingGuide\.cjs'/);
  assert.match(prerender, /title: getIndexableRouteSeo\('\/indowestern'\)\.title/);
  assert.match(prerender, /h1: getIndexableRouteSeo\('\/indowestern'\)\.h1/);
  assert.match(prerender, /<h2>\$\{escapeHtml\(BUYING_GUIDES\.indowestern\.heading\)\}<\/h2>/);
  assert.match(prerender, /renderShararaBuyingGuideHtml\(\)/);
  assert.match(prerender, /<h2>\$\{escapeHtml\(BUYING_GUIDES\.sharara\.heading\)\}<\/h2>/);
});


test('party-wear shopping intro links to related collections before delivery copy', () => {
  const { buildSync } = require('esbuild');
  const { createElement } = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const output = buildSync({ entryPoints: [path.join(root, 'src/components/collections/PartyWearIntro.tsx')], bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic' }).outputFiles[0].text;
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', output)(require, mod, mod.exports);
  const intro = renderToStaticMarkup(createElement(mod.exports.default));
  for (const route of ['/collections/wedding-guest-outfits', '/sarees', '/suits']) assert.ok(intro.includes(`href="${route}"`));
  assert.doesNotMatch(intro, /shipping|returns|delivery/i);
  const listing = read('src/components/collections/CategoryListing.tsx');
  assert.ok(listing.indexOf('<PartyWearIntro />') < listing.indexOf('<ProductCard'));
  assert.ok(listing.indexOf('aria-label="Shipping and ordering information"') > listing.indexOf('<ProductCard'));
  assert.match(listing, /quickAnswer && !isPartyWear/);
  assert.match(listing, /seoDescription && !isPartyWear/);
  const generated = read('scripts/prerender.js');
  const routeBlock = generated.slice(generated.indexOf('const productCardsHtml ='), generated.indexOf("} else if (route.path === '/'"));
  assert.ok(routeBlock.indexOf('createElement(PartyWearIntro)') < routeBlock.indexOf('${productCardsHtml}'));
  assert.ok(routeBlock.indexOf('routeContent +') > routeBlock.indexOf('${productCardsHtml}'));
});

test('shopping landing copy and prerender avoid unconditional $150 shipping claims', () => {
  const unconditional = /free\s+U\.S\.\s+standard\s+shipping\s+on\s+orders\s+\$150\+/i;
  for (const file of [
    'src/pages/WeddingGuestOutfits.tsx', 'src/pages/NewArrivals.tsx',
    'src/pages/HaldiOutfits.tsx', 'src/pages/EidOutfits.tsx',
    'src/pages/DiwaliOutfits.tsx', 'src/config/reviewedLehengaCollections.json',
    'scripts/prerender.js',
  ]) assert.doesNotMatch(read(file), unconditional, file);
  assert.match(read('scripts/prerender.js'), /Orders at \$150\+ after discounts may qualify for free standard shipping; checkout confirms eligibility/);
});
