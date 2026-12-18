const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const root = path.resolve(__dirname, '..');
const load = (entry) => {
  const { outputFiles } = buildSync({
    entryPoints: [path.join(root, entry)], bundle: true, write: false, platform: 'node', format: 'cjs',
    packages: 'external', jsx: 'automatic', alias: { '@': path.join(root, 'src') },
  });
  const m = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, m, m.exports);
  return m.exports;
};
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { StaticRouter } = require('react-router-dom');

test('adult women’s numeric size chart is hidden on kids, menswear and unknown categories', () => {
  const source = fs.readFileSync(path.join(root, 'src/components/product/SizeGuideModal.tsx'), 'utf8');
  assert.match(source, /isAdultWomenCategory = \/saree\|sari\|lehenga\|salwar/);
  assert.match(source, /!\/kid\|child\|toddler\|baby\|boy\|girl\|\\bmen\\b\|\\bmenswear\\b\|sherwani/);
  assert.match(source, /\{isAdultWomenCategory && <>/);
  assert.match(source, /Adult women’s reference only/);
});

test('sizing callouts only make claims backed by the published policies', () => {
  const copy = load('src/data/sizingCalloutCopy.ts');
  const all = [copy.SIZING_CALLOUT_TOP, copy.SIZING_CALLOUT_FIT, copy.SIZING_CALLOUT_END].map(c => c.text).join(' ');
  assert.match(copy.SIZING_CALLOUT_TOP.text, /Ready-to-Ship means the item is stocked; ready-made sizes dispatch promptly/);
  assert.match(copy.SIZING_CALLOUT_TOP.text, /USPS Standard transit takes 5–14 business days after dispatch/);
  assert.match(copy.SIZING_CALLOUT_TOP.text, /Other shipping methods and rates, if available/);
  assert.match(copy.SIZING_CALLOUT_FIT.text, /Custom-stitched blouses, cholis, and suit tops/);
  assert.match(copy.SIZING_CALLOUT_FIT.text, /up to \$20 USD in Local Alteration Credit/);
  assert.match(copy.SIZING_CALLOUT_END.text, /no tariffs or import fees are collected at your doorstep/);
  assert.doesNotMatch(all, /guaranteed fit|All LuxeMia custom and readymade/i);
  assert.deepEqual([copy.SIZING_CALLOUT_TOP.href, copy.SIZING_CALLOUT_FIT.href, copy.SIZING_CALLOUT_END.href],
    ['/ready-to-ship', '/collections/wedding-guest-outfits', '/collections']);
});

test('size-conversion article carries the fit callout after its first table and the end callout last', () => {
  const { blogPosts } = load('src/data/blogPosts.ts');
  const post = blogPosts.find(p => p.slug === 'indian-to-us-clothing-size-conversion-guide');
  const fit = post.content.indexOf('href="/collections/wedding-guest-outfits"');
  assert.ok(fit > post.content.indexOf('</table>') && fit < post.content.indexOf('<h2>What is Indian shirt size 42'));
  assert.ok(post.content.trimEnd().endsWith('</aside>'));
  assert.ok(post.content.lastIndexOf('href="/collections"') > post.content.indexOf('What LuxeMia does and does not promise'));
});

test('measurement guide renders top, fit and end callouts', () => {
  const Content = load('src/components/SizingMeasurementsContent.tsx').default;
  const html = renderToStaticMarkup(React.createElement(StaticRouter, { location: '/sizing-measurements-guide' }, React.createElement(Content, { isStaticFallback: true })));
  for (const href of ['/ready-to-ship', '/collections/wedding-guest-outfits', '/collections']) {
    assert.equal(html.split(`href="${href}"`).length - 1, 1, href);
  }
  assert.ok(html.indexOf('href="/ready-to-ship"') < html.indexOf('My outfit measurements'));
  assert.ok(html.indexOf('href="/collections/wedding-guest-outfits"') > html.indexOf('My outfit measurements'));
});

test('product pages show the trust block under Add to Bag with policy-accurate wording', () => {
  const { WhyBuyFromLuxeMia } = load('src/components/pdp/WhyBuyFromLuxeMia.tsx');
  const html = renderToStaticMarkup(React.createElement(StaticRouter, { location: '/' }, React.createElement(WhyBuyFromLuxeMia)));
  assert.match(html, /Why Buy From LuxeMia\?/);
  assert.match(html, /Return deadlines &amp; costs/);
  assert.match(html, /request written authorization within 7 calendar days after delivery/);
  assert.match(html, /dispatch the authorized return within 14 calendar days after delivery/);
  assert.match(html, /customer-paid tracked postage/);
  assert.match(html, /Custom Fit, custom blouse-stitched and altered items are final sale except for verified defects or LuxeMia errors/);
  assert.doesNotMatch(html, /14-day free|14-day request window|All sales are final/i);
  assert.match(html, /No unboxing video required/);
  assert.match(html, /\+1-215-341-9990/);
  assert.match(html, /orders at \$150\+ after discounts may qualify for free standard shipping/);
  assert.doesNotMatch(html, /guaranteed fit/i);
  const info = fs.readFileSync(path.join(root, 'src/components/product/ProductInfo.tsx'), 'utf8');
  assert.ok(info.indexOf('<WhyBuyFromLuxeMia />') > info.indexOf('id="product-add-to-bag"'));
});
