const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { StaticRouter } = require('react-router-dom');

const root = path.resolve(__dirname, '..');

function loadTs(relPath) {
  const { outputFiles } = buildSync({
    entryPoints: [path.join(root, relPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    jsx: 'automatic',
    alias: { '@': path.join(root, 'src') },
    define: { 'import.meta.env': '{}' },
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, mod, mod.exports);
  return mod.exports;
}

test('Improvement 1: Product buy-box shows concise 3-line summary, /sizing-measurements-guide inline link, and closed-by-default Shipping, Tailoring & Returns Policy accordion', () => {
  const { ProductDeliverySummary } = loadTs('src/components/product/ProductDeliverySummary.tsx');
  const summaryHtml = renderToStaticMarkup(
    React.createElement(ProductDeliverySummary, { hasAlterations: false }, React.createElement('p', null, 'Multi-country import details')),
  );

  assert.match(summaryHtml, /Shipping, Tailoring &amp; Returns Policy/);
  assert.match(summaryHtml, /<details class="group"><summary/);
  assert.doesNotMatch(summaryHtml, /<details[^>]* open/);
  assert.match(summaryHtml, /Dates are estimates, not guarantees/);
  assert.match(summaryHtml, /10% restocking fee/);
  assert.match(summaryHtml, /Multi-country import details/);

  const productInfoSource = fs.readFileSync(path.join(root, 'src/components/product/ProductInfo.tsx'), 'utf8');
  assert.match(productInfoSource, /Estimated U\.S\. Delivery: 5–7 business days \(Ready-to-Ship\) or 15–18 business days \(Custom Stitched\) • Zero U\.S\. import fees at your door\./);
  assert.match(productInfoSource, /Need custom sizing or an urgent wedding deadline\? Call\/Text our U\.S\. support team at/);
  assert.match(productInfoSource, /\+1-215-341-9990/);
  assert.match(productInfoSource, /option\.kind === 'size' && \([\s\S]*?to="\/sizing-measurements-guide"/);

  const { SizingAlterationCallout } = loadTs('src/components/pdp/SizingAlterationCallout.tsx');
  const calloutHtml = renderToStaticMarkup(
    React.createElement(SizingAlterationCallout, {
      productTitle: 'Teal Georgette Lehenga',
      productType: 'Lehenga Choli',
    }),
  );
  assert.match(calloutHtml, /<details[^>]*data-testid="sizing-alteration-callout"/);
  assert.doesNotMatch(calloutHtml, /<details[^>]* open/);
});

test('Improvement 2: StructuredProductDescription outputs 2-sentence styling & occasion summary plus 4 clean spec bullets', () => {
  const { buildStructuredProductDescription } = loadTs('src/lib/productDescriptionLayout.ts');
  const { StructuredProductDescription } = loadTs('src/components/product/StructuredProductDescription.tsx');

  const model = buildStructuredProductDescription({
    title: 'Lavender Digital Print Chinon Lehenga with Sequin Work',
    productType: 'Lehenga Choli',
    tags: ['fabric:Chinon', 'work:Sequin & Thread Embroidery', 'occasion:Sangeet, Reception'],
    includedPieces: 'Lehenga skirt, blouse, and dupatta',
    hasNativeSizes: true,
  });

  const sentences = model.summary.split(/(?<=[.!?])\s+/).filter(Boolean);
  assert.equal(sentences.length, 2, 'Summary must be exactly 2 sentences');
  assert.match(model.summary, /Sangeet|Mehendi|Reception|Diwali/);
  assert.deepEqual(
    model.bullets.map((b) => b.label),
    ['Fabric', 'Embroidery / Work', 'Included Pieces', 'Stitching Status'],
  );

  const html = renderToStaticMarkup(
    React.createElement(StructuredProductDescription, {
      title: 'Olive Green Chinon Embroidered Palazzo Suit',
      productType: 'Salwar Suit',
      fabric: 'Chinon',
      work: 'Embroidery',
      includedPieces: 'Kurta, palazzo pants, and dupatta',
      hasNativeSizes: true,
    }),
  );
  assert.match(html, /data-testid="structured-product-description"/);
  assert.match(html, /Fabric:/);
  assert.match(html, /Embroidery \/ Work:/);
  assert.match(html, /Included Pieces:/);
  assert.match(html, /Stitching Status:/);
});

test('Improvement 3: Two new high-intent buyer guides are published with 4 real Shopify products ($48-$150) and Shop This Outfit buttons', () => {
  const { blogPosts, PUBLISHED_BLOG_SLUGS } = loadTs('src/data/blogPosts.ts');
  const { BlogEmbeddedProducts } = loadTs('src/components/blog/BlogEmbeddedProducts.tsx');

  // Verify existing posts remain intact (41 original + 2 new = 43)
  assert.ok(blogPosts.length >= 43, `Expected at least 43 posts, got ${blogPosts.length}`);
  assert.ok(PUBLISHED_BLOG_SLUGS.includes('indian-wedding-guest-outfits-under-100-usa'));
  assert.ok(PUBLISHED_BLOG_SLUGS.includes('what-to-wear-indian-sangeet-mehendi-usa'));

  const guide1 = blogPosts.find((p) => p.slug === 'indian-wedding-guest-outfits-under-100-usa');
  const guide2 = blogPosts.find((p) => p.slug === 'what-to-wear-indian-sangeet-mehendi-usa');
  assert.ok(guide1 && guide2);

  assert.equal(guide1.title, 'Indian Wedding Guest Outfits Under $100: Best Shararas, Sarees & Lehengas with U.S. Delivery');
  assert.equal(guide2.title, 'What to Wear to an Indian Sangeet or Mehendi in the USA: Outfit Ideas by Event');

  for (const guide of [guide1, guide2]) {
    assert.equal(guide.featuredProducts?.length, 4, `${guide.slug} must embed 4 Shopify products`);
    for (const item of guide.featuredProducts) {
      assert.ok(item.handle && item.image && item.title);
      assert.ok(item.price >= 48 && item.price <= 150, `${item.handle} price ${item.price} must be in $48-$150`);
    }
    const cardsHtml = renderToStaticMarkup(
      React.createElement(
        StaticRouter,
        { location: `/blog/${guide.slug}` },
        React.createElement(BlogEmbeddedProducts, {
          products: guide.featuredProducts,
          heading: guide.featuredProductsHeading,
        }),
      ),
    );
    assert.equal((cardsHtml.match(/Shop This Outfit/g) || []).length, 4);
    for (const item of guide.featuredProducts) {
      assert.ok(cardsHtml.includes(`href="/product/${item.handle}"`), `Missing product link for ${item.handle}`);
    }
  }

  for (const item of guide1.featuredProducts) {
    assert.ok(item.price < 100, `Guide 1 product ${item.handle} must be under $100 (got ${item.price})`);
  }
});
