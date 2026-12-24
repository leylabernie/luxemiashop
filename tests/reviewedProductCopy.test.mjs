import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasReviewedProductCopy, renderReviewedProductHtml, REVIEWED_PRODUCT_COPY_TAG } from '../src/lib/reviewedProductCopy.mjs';

test('copy approval remains separate from supplier verification and leaves legacy imports gated', () => {
  assert.equal(hasReviewedProductCopy([REVIEWED_PRODUCT_COPY_TAG]), true);
  assert.equal(hasReviewedProductCopy(['facts:source-verified']), true);
  assert.equal(hasReviewedProductCopy(['in stock', 'silk']), false);
  assert.equal(hasReviewedProductCopy(), false);
  assert.equal(hasReviewedProductCopy([], 'gid://shopify/Product/9174664151211'), true);
  assert.equal(hasReviewedProductCopy([], 'gid://shopify/Product/9999999999999'), false);
});

test('preserves the listing sections instead of flattening garment and size details', () => {
  const html = '<p>Yellow sharara suit.</p><h3>Included Pieces</h3><ul><li>Kurta</li><li>Sharara</li><li>Dupatta</li></ul><h3>Size and Fit</h3><p>S, M, L, XL, XXL.</p>';
  assert.equal(renderReviewedProductHtml(html), html);
});

test('does not publish scripts, event handlers, images, or unsafe link protocols', () => {
  const output = renderReviewedProductHtml('<script>alert(1)</script><h3 onclick="alert(1)">Care</h3><img src=x onerror=alert(1)><a href="javascript:alert(1)">Bad link</a><a href="/contact">Contact</a>');
  assert.equal(output, '<h3>Care</h3><a>Bad link</a><a href="/contact">Contact</a>');
});

test('description links to the hidden billing service product point at the live alterations page', () => {
  const billing = 'https://luxemia.shop/product/luxemia-tailoring-saree-finishing-add-ons';
  const output = renderReviewedProductHtml(
    `<p>Optional Finishing: <a href="${billing}">LuxeMia Tailoring &amp; Saree Finishing Add-Ons</a></p>`
      + '<p><a href="/product/luxemia-tailoring-saree-finishing-add-ons?x=1">root relative</a></p>'
      + '<p><a href="https://luxemia.shop/product/luxemia-tailoring-saree-finishing-add-ons-extra">similar handle</a></p>'
      + '<p><a href="https://luxemia.shop/product/ivory-cream-red-blouse-soft-silk-blend-embroidered-saree">live product</a></p>',
  );
  assert.doesNotMatch(output, /luxemia-tailoring-saree-finishing-add-ons"/);
  assert.match(output, /<a href="\/alterations">LuxeMia Tailoring &amp; Saree Finishing Add-Ons<\/a>/);
  assert.match(output, /<a href="\/alterations">root relative<\/a>/);
  assert.match(output, /luxemia-tailoring-saree-finishing-add-ons-extra/);
  assert.match(output, /href="https:\/\/luxemia\.shop\/product\/ivory-cream-red-blouse-soft-silk-blend-embroidered-saree"/);
  const source = readFileSync(new URL('../src/components/product/ProductTabs.tsx', import.meta.url), 'utf8');
  assert.match(source, /DOMPurify\.sanitize\(rewriteHiddenBillingDescriptionLinks\(descriptionHtmlForDisplay\)/);
});

test('generic suit details do not invent a kameez for blouse and palazzo sets', () => {
  const source = readFileSync(new URL('../src/components/product/ProductTabs.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /identify the listed kameez, bottom, dupatta/);
  assert.match(source, /identify the listed pieces, fabric, and work/);
  assert.match(source, /shopifyDescriptionHtml = descriptionHtml/);
  assert.doesNotMatch(source, /hasReviewedProductCopy/);
});
