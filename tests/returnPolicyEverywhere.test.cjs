const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');

function loadPolicy() {
  const { outputFiles } = buildSync({ entryPoints: [path.join(root, 'src/lib/returnPolicyCopy.ts')], bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent' });
  const m = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, m, m.exports);
  return m.exports;
}
const policy = loadPolicy();
const normalize = policy.normalizeLegacyReturnCopy;

// Stale December 2026 wording that must never reach a rendered collection or
// product page again. The approved December 5, 2026 terms are: 48-hour
// notification, 14-day dispatch window for eligible non-custom U.S. items,
// 10% restocking fee on preference returns, 2–3 clear photos for covered
// issues, no unboxing video required.
const STALE_PATTERNS = [
  { name: 'Final-Sale Policy heading', pattern: /Final[ -]Sale Policy/i },
  { name: 'voluntary change-of-mind refusal', pattern: /LuxeMia does not accept voluntary change-of-mind/i },
  { name: 'continuous unboxing video', pattern: /continuous unboxing/i },
  { name: 'unboxing/opening video', pattern: /unboxing\/opening video/i },
  { name: 'unboxing or package-opening video', pattern: /unboxing or package-opening video/i },
  { name: 'all sales are final', pattern: /All sales are final/i },
  { name: 'stale August 26, 2026 policy date', pattern: /August 26, 2026/ },
];

const APPROVED_MARKERS = [
  /within 48 hours after delivery/i,
  /2[–-]3 clear photos/i,
  /No unboxing video is required/i,
  /luxemia\.shop\/returns/i,
];

// The full approved summary (14-day dispatch window, 10% preference
// restocking fee) lives at /returns, which the normalized copy points to;
// assert it here on the canonical source so the pointer is not hollow.
const FULL_SUMMARY_MARKERS = [
  /notify us within 48 hours after delivery/i,
  /dispatch within 14 calendar days after delivery/i,
  /10% restocking fee/i,
];

// Exact stale copy as it lived in Shopify product descriptions (see
// docs/growth/module-1-keyword-map-2026-09-14.md, a historical record of the
// listing copy) and in the retired FAQ answer.
const STALE_PRODUCT_BLOCK = '<h3>Shipping and Final-Sale Policy</h3><p>Tracked shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150 and free at $150+ after discounts, subject to checkout eligibility. Other destinations use route-based rates shown at checkout. Delivery timing depends on supplier availability, finishing, and the selected option; carrier transit begins after dispatch. Tracking is emailed after dispatch.</p><p>Except where applicable law provides otherwise, LuxeMia does not accept voluntary change-of-mind returns or exchanges. Report shipping damage, a defect, an incorrect item, or a missing item within 48 hours of delivery with clear photos and a continuous unboxing/opening video.</p>';

const STALE_FAQ_ANSWER = 'All sales are final and exchanges are not accepted, subject to applicable law. Report shipping damage, a defective or incorrect item, or a missing item within 48 hours of delivery with clear photos and a continuous unboxing video.';

const STALE_PACKAGE_OPENING = 'Report shipping damage within 48 hours of delivery with clear photos and an unboxing or package-opening video.';

test('normalizer retires the stale Shopify product policy block (Final-Sale heading + unboxing video)', () => {
  const cleaned = normalize(STALE_PRODUCT_BLOCK);
  for (const { name, pattern } of STALE_PATTERNS) assert.doesNotMatch(cleaned, pattern, name);
  assert.match(cleaned, /Shipping and Returns/);
  for (const marker of APPROVED_MARKERS) assert.match(cleaned, marker, String(marker));
});

test('normalizer retires the stale FAQ answer', () => {
  const cleaned = normalize(STALE_FAQ_ANSWER);
  for (const { name, pattern } of STALE_PATTERNS) assert.doesNotMatch(cleaned, pattern, name);
  for (const marker of APPROVED_MARKERS) assert.match(cleaned, marker, String(marker));
});

test('normalizer retires the package-opening variant into the approved reporting sentence', () => {
  const cleaned = normalize(STALE_PACKAGE_OPENING);
  for (const { name, pattern } of STALE_PATTERNS) assert.doesNotMatch(cleaned, pattern, name);
  // A bare reporting sentence becomes the approved reporting sentence; the
  // /returns pointer comes from the refusal sentence that precedes it in
  // real listings, so it is not required here.
  for (const marker of APPROVED_MARKERS.slice(0, 3)) assert.match(cleaned, marker, String(marker));
  assert.match(cleaned, /For a covered issue, contact hello@luxemia\.shop/);
});

test('normalizer leaves the approved December 5, 2026 copy untouched', () => {
  assert.equal(normalize(policy.RETURN_POLICY_FAQ_ANSWER), policy.RETURN_POLICY_FAQ_ANSWER);
  assert.equal(normalize(policy.US_RETURNS_SHORT_SUMMARY), policy.US_RETURNS_SHORT_SUMMARY);
  assert.equal(normalize(policy.COVERED_ORDER_ISSUE_ANSWER), policy.COVERED_ORDER_ISSUE_ANSWER);
});

// Files whose content can reach a rendered collection or product page: the
// React templates, the prerender/SSR scripts, the SEO config, the Shopify
// export and the JSON-LD reference. Historical audit notes (docs/audits,
// docs/growth) quote the old policy as a record and are out of scope; test
// files assert the absence of the wording and are out of scope too.
function collectRenderInputs() {
  const files = [];
  const walk = (relative) => {
    const absolute = path.join(root, relative);
    if (!fs.existsSync(absolute)) return;
    const stat = fs.statSync(absolute);
    if (stat.isFile()) {
      if (/\.(ts|tsx|js|cjs|json|html)$/.test(absolute)) files.push(relative);
      return;
    }
    for (const entry of fs.readdirSync(absolute)) walk(path.join(relative, entry));
  };
  walk('src');
  walk('scripts');
  walk('docs/policies');
  walk('docs/schema');
  walk('index.html');
  return files.sort();
}

// A guard has to name the stale wording to match and remove it. These are
// the only places that may still contain a stale pattern, and only the
// pattern named here: the normalizer's own search patterns, and build-time
// codemods that rewrite the wording if it ever reappears in source or built
// HTML (their self-healing is verified by
// tests/returnsPolicy20261205.test.cjs, which injects the stale copy into a
// fixture and requires the codemods to rewrite it). Anything else is a
// regression.
const GUARD_ALLOWLIST = new Map([
  ['src/lib/returnPolicyCopy.ts', ['voluntary change-of-mind refusal', 'continuous unboxing video', 'unboxing or package-opening video']],
  ['scripts/apply-trust-source-of-truth.cjs', ['all sales are final']],
  ['scripts/apply-legacy-shipping-copy-cleanup.cjs', ['Final-Sale Policy heading']],
  ['scripts/apply-international-shipping-remediation.cjs', ['Final-Sale Policy heading']],
  ['scripts/finalize-approved-seo.cjs', ['all sales are final']],
  ['scripts/finalize-prerender-routes.cjs', ['all sales are final', 'continuous unboxing video', 'unboxing/opening video']],
]);

test('no render input still carries the stale final-sale / unboxing-video wording', () => {
  const failures = [];
  for (const relative of collectRenderInputs()) {
    const source = fs.readFileSync(path.join(root, relative), 'utf8');
    const allowed = GUARD_ALLOWLIST.get(relative) || [];
    for (const { name, pattern } of STALE_PATTERNS) {
      if (allowed.includes(name)) continue;
      if (pattern.test(source)) failures.push(`${relative}: ${name}`);
    }
  }
  assert.deepEqual(failures, [], `stale return-policy wording in render inputs:\n${failures.join('\n')}`);
});

test('prerender FAQ schema uses the approved return-policy answer', () => {
  const prerender = fs.readFileSync(path.join(root, 'scripts/prerender.js'), 'utf8');
  assert.match(prerender, /text: RETURN_POLICY_FAQ_ANSWER/);
});

test('Shopify collection descriptions go through the legacy-return sanitizer', () => {
  const shopify = fs.readFileSync(path.join(root, 'src/lib/shopify.ts'), 'utf8');
  const start = shopify.indexOf('export async function fetchCollectionByHandle');
  assert.notEqual(start, -1);
  const body = shopify.slice(start, shopify.indexOf('\n}\n', start));
  assert.match(body, /sanitizeShopifyProductCopy\(collection\.description/);
  assert.match(body, /sanitizeShopifyProductCopy\(collection\.descriptionHtml\)/);
});

test('committed Shopify refund-policy export carries the approved terms and no stale wording', () => {
  const exported = fs.readFileSync(path.join(root, 'docs/policies/shopify-refund-policy.html'), 'utf8');
  for (const { name, pattern } of STALE_PATTERNS) assert.doesNotMatch(exported, pattern, name);
  assert.match(exported, /December 5, 2026/);
  for (const marker of [...APPROVED_MARKERS, ...FULL_SUMMARY_MARKERS]) assert.match(exported, marker, String(marker));
  for (const marker of FULL_SUMMARY_MARKERS) assert.match(policy.US_RETURNS_SHORT_SUMMARY, marker, String(marker));
});
