const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildSync } = require('esbuild');
const { render, OUTPUT } = require('../scripts/export-shopify-refund-policy.cjs');

const root = path.resolve(__dirname, '..');
function loadPolicy() {
  const { outputFiles } = buildSync({ entryPoints: [path.join(root, 'src/lib/returnPolicyCopy.ts')], bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent' });
  const m = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, m, m.exports);
  return m.exports;
}
const policy = loadPolicy();
const text = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#(?:39|x27);/gi, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

test('committed Shopify refund-policy export is current with /returns', () => {
  assert.equal(fs.readFileSync(OUTPUT, 'utf8'), render(), 'run: node scripts/export-shopify-refund-policy.cjs');
});

test('Shopify refund-policy export carries every approved operative paragraph verbatim', () => {
  const exported = text(render());
  for (const section of policy.RETURN_POLICY_SECTIONS) {
    assert(exported.includes(section.heading), section.heading);
    for (const paragraph of section.paragraphs) assert(exported.includes(paragraph), paragraph);
  }
  for (const copy of [policy.COVERED_ORDER_ISSUE_ANSWER, policy.US_RETURNS_SHORT_SUMMARY, policy.RETURN_POLICY_UPDATED]) assert(exported.includes(copy), copy);
});

test('Shopify refund-policy export cannot reintroduce the stale defective-only wording Merchant Center filters out', () => {
  const exported = text(render());
  assert.doesNotMatch(exported, /does not accept returns or exchanges for change of mind/i);
  assert.doesNotMatch(exported, /continuous unboxing|unboxing or package-opening video/i);
  assert.doesNotMatch(exported, /all sales are final|14-day free|prepaid (?:return )?label (?:is|will be) provided/i);
  assert.match(exported, /whether defective or non-defective, including returns for a change of mind/);
  assert.match(exported, /you arrange and pay for tracked return postage; we do not provide a prepaid label/);
  assert.match(exported, /A 10% restocking fee is deducted/);
});
