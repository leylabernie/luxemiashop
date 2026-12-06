const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const { buildSync, transformSync } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { convertMerchantXml } = require('../scripts/generate-openai-search-feed.cjs');
const { validateRecords } = require('../scripts/validate-openai-search-feed.cjs');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
function load(file, source) {
  const input = source === undefined
    ? { entryPoints: [path.join(root, file)] }
    : { stdin: { contents: source, loader: 'tsx', resolveDir: path.dirname(path.join(root, file)) } };
  const { outputFiles } = buildSync({ ...input, bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic', alias: { '@': path.join(root, 'src') } });
  const m = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, m, m.exports);
  return m.exports;
}
const policy = load('src/lib/returnPolicyCopy.ts');
const renderPage = file => renderToStaticMarkup(React.createElement(load(file, read(file)
  .replace(/^import (Header|Footer|SEOHead) from .*;$/gm, 'const $1 = () => null;')).default));
const shopperHtml = renderPage('src/pages/Returns.tsx');
const visibleText = html => html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&#(?:39|x27);/gi, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
let generatorPromise;
function generator() {
  return generatorPromise ||= (async () => {
    const original = read('scripts/prerender.js');
    const source = original.replace(/main\(\)\.catch\(err => \{[\s\S]*$/, 'export { routes, generateHtml, buildInitialProductPayload };');
    assert.notEqual(source, original);
    const filename = path.join(root, 'scripts', `.returns-20261205-test-${process.pid}.mjs`);
    fs.writeFileSync(filename, source);
    try { return await import(pathToFileURL(filename).href); }
    finally { fs.unlinkSync(filename); }
  })();
}
const template = '<html><head><title>Fixture</title><meta name="description" content="fixture" /></head><body><div id="root"></div></body></html>';

test('the published policy accepts U.S. defective and non-defective returns for 14 calendar days after delivery', () => {
  assert.equal(policy.US_RETURN_WINDOW_DAYS, 14);
  assert.equal(policy.RETURN_CLAIM_WINDOW, policy.US_RETURN_WINDOW);
  const text = visibleText(shopperHtml);
  assert.match(text, /whether defective or non-defective/);
  assert.match(text, /change of mind, color preference or standard-size fit/);
  assert.match(text, /within 14 calendar days after delivery/);
  assert.match(text, /Eligible U\.S\. returns are by mail and free/);
  assert.match(text, /prepaid return shipping label and the authorized return address/);
  assert.match(text, /no return-label, handling or restocking fee/);
  assert.match(text, /do not deduct previously free outbound shipping/);
  assert.doesNotMatch(text, /48[- ]hour|all sales are final|standard orders are final sale/i);
});

test('condition requirements allow trying on and do not defeat defect remedies or require damage photos for preference returns', () => {
  const text = visibleText(shopperHtml);
  assert.match(text, /unworn, unwashed, unaltered and complete, with original tags attached and original packaging/);
  assert.match(text, /Trying on an item indoors to check its fit is allowed/);
  assert.match(text, /These condition requirements do not exclude a genuine defect/);
  assert.match(text, /do not need to show a defect or provide damage photos for an eligible change-of-mind return/);
  assert.match(text, /No unboxing video is required/);
});

test('custom exclusions are customer-specific and preserve all covered errors, while ordinary standard sizes stay returnable', () => {
  assert.match(policy.CUSTOM_RETURN_EXCLUSION, /made or altered to your supplied measurements or requested design/);
  assert.match(policy.CUSTOM_RETURN_EXCLUSION, /Selecting an ordinary stocked or standard-size option does not by itself make an item custom/);
  assert.match(policy.CUSTOM_RETURN_EXCLUSION, /damage, defects, materially misdescribed or incorrect items, missing pieces, or a failure to follow your confirmed measurements/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /including on custom-stitched or personalized items/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /full refund or expedited replacement, your choice/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /prepaid return shipping label/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /within 14 calendar days after delivery/);
  assert.match(policy.INTERNATIONAL_RETURN_NOTICE, /non-defective items apply to U\.S\. deliveries only/);
  assert.match(policy.INTERNATIONAL_RETURN_NOTICE, /covered-order-issue protection and mandatory consumer rights remain unaffected/);
});

test('mailing, authorization, refunds and bank timing are explicit without fees or compulsory store credit', () => {
  const text = visibleText(shopperHtml);
  assert.match(text, /within 14 calendar days after the label is issued/);
  assert.match(text, /our response time does not shorten your request window/);
  assert.match(text, /authorization confirms eligibility and mailing instructions, not a discretionary refusal/);
  assert.match(text, /15 calendar days of receipt to your original payment method/);
  assert.match(text, /further 5–10 business days to post it/);
  assert.match(text, /Store credit is optional, not required/);
  assert.match(text, /Original delivery or express charges actually paid are not refundable for preference returns/);
  assert.match(text, /including applicable original shipping charges for the affected item/);
  assert.match(text, /do not offer direct size or color exchanges/);
  assert.match(text, /up to \$20 USD in Local Alteration Credit/);
  assert.match(text, /Within 24 hours of ordering: Full refund/);
});

test('every operative return paragraph is identical in the React page and actual initial/crawler HTML', async () => {
  const { routes, generateHtml } = await generator();
  const route = routes.find(r => r.path === '/returns');
  assert.equal(route.description, policy.RETURN_POLICY_SEO_DESCRIPTION);
  const initialHtml = generateHtml(template, route, new Map());
  for (const html of [shopperHtml, initialHtml]) {
    const text = visibleText(html);
    for (const section of policy.RETURN_POLICY_SECTIONS) {
      assert(text.includes(section.heading), section.heading);
      for (const paragraph of section.paragraphs) assert(text.includes(paragraph), paragraph);
    }
    assert(text.includes(policy.RETURN_POLICY_UPDATED));
    assert(text.includes(policy.COVERED_ORDER_ISSUE_ANSWER));
    assert.doesNotMatch(html, /MerchantReturnNotPermitted|"@type":"MerchantReturnPolicy"|within 48 hours|all sales are final/i);
  }
  assert.equal(load('src/lib/seoMetadata.ts').STATIC_PAGE_METADATA['/returns'].description, route.description);
});

test('Terms use the same eligibility, free return cost, and custom exception as the canonical page', () => {
  const text = visibleText(renderPage('src/pages/Terms.tsx'));
  for (const copy of [policy.US_RETURN_ELIGIBILITY, policy.US_RETURN_CONDITION, policy.US_RETURN_COST, policy.CUSTOM_RETURN_EXCLUSION]) assert(text.includes(copy));
  assert.match(text, /15 calendar days of receipt, after inspection/);
  assert.match(text, /Cancellations within 24 hours of ordering receive a full refund/);
  assert.doesNotMatch(text, /all sales are final|within 48 hours|returns and exchanges are not accepted/i);
});

test('legacy catalog policy normalization preserves safe markup/product facts and is idempotent', () => {
  const input = '<p>Fabric: Georgette. Price: $125.00.</p><p>All sales are final except where applicable law provides otherwise.</p><p>Change-of-mind returns are not accepted.</p><p>For damage, contact us within 48 hours of delivery.</p>';
  const clean = policy.normalizeLegacyReturnCopy(input);
  assert(clean.includes('<p>Fabric: Georgette. Price: $125.00.</p>'));
  assert(clean.includes(policy.RETURN_POLICY_REFERENCE));
  assert.match(clean, /within 14 calendar days after delivery/);
  assert.doesNotMatch(clean, /All sales are final|Change-of-mind returns are not accepted|48 hours/i);
  assert.equal(policy.normalizeLegacyReturnCopy(clean), clean);
  for (const current of [policy.CUSTOM_RETURN_EXCLUSION, policy.INTERNATIONAL_RETURN_NOTICE, policy.RETURN_POLICY_FAQ_ANSWER]) assert.equal(policy.normalizeLegacyReturnCopy(current), current);
  for (const legacy of [
    'All sales final.', 'Voluntary change-of-mind returns and exchanges are not accepted.',
    'Except where applicable law provides otherwise, LuxeMia does not accept voluntary change-of-mind returns or exchanges.',
  ]) assert.equal(policy.normalizeLegacyReturnCopy(legacy), policy.RETURN_POLICY_REFERENCE);
  const gmc = load('api/gmc-feed.ts');
  const feedText = gmc.sanitizeGmcText(input);
  assert.doesNotMatch(feedText, /all sales are final|48 hours|<p>/i);
  assert.match(feedText, /14 calendar days/);
  const tabs = read('src/components/product/ProductTabs.tsx');
  assert.match(tabs, /normalizeLegacyReturnCopy\(descriptionHtml/);
  assert.match(tabs, /DOMPurify\.sanitize\(descriptionHtmlForDisplay/);
});

function item({ id = '100', size = 'M', selected = 'Stitching: Standard Stitched', title = 'Blue Georgette Suit' } = {}) {
  return `<item><g:id>${id}</g:id><g:title>${title}</g:title><g:description>Blue georgette suit. Selected options: ${selected}. Review the product images. Custom-stitched items are excluded from preference returns; see /returns.</g:description><g:link>https://luxemia.shop/product/fixture?variant=${id}</g:link><g:image_link>https://luxemia.shop/images/fixture.jpg</g:image_link><g:price>125.00 USD</g:price><g:availability>in_stock</g:availability><g:brand>LuxeMia</g:brand><g:product_type>Apparel &amp; Accessories &gt; Clothing &gt; Indian Suits</g:product_type>${size ? `<g:size>${size}</g:size>` : ''}<g:item_group_id>fixture</g:item_group_id></item>`;
}

test('organic search feed accepts ordinary U.S. returns, distinguishes chosen custom variants, and retains other feed contracts', () => {
  const ordinary = item();
  const custom = item({ id: '101', size: 'Custom Fit', selected: 'Stitching: Custom Stitched' });
  const records = convertMerchantXml(`<rss><channel>${ordinary}${custom}</channel></rss>`);
  assert.deepEqual(records.map(record => record.accepts_returns), [true, false]);
  for (const record of records) {
    assert.equal(record.accepts_exchanges, false);
    assert.equal(record.return_policy, 'https://luxemia.shop/returns');
    assert.deepEqual(record.target_countries, ['US']);
    assert.equal(record.is_eligible_checkout, false);
    assert.equal(record.is_ads_eligible, false);
    assert.equal(record.price, '125.00 USD');
    assert.equal(record.image_url, 'https://luxemia.shop/images/fixture.jpg');
  }
  validateRecords(records, records, { minExpectedOfferCount: 1 });
  const stale = records.map(record => ({ ...record, accepts_returns: false }));
  assert.throws(() => validateRecords(stale, records, { minExpectedOfferCount: 1 }), /does not match freshly generated merchant source/);
});

test('custom eligibility detection does not mistake generic customization offers, standard stitching or negative selections for custom work', () => {
  for (const settings of [
    {}, { selected: 'Stitching: Unstitched' }, { selected: 'Customization: None' },
    { selected: 'Stitching: No Custom Stitching' }, { selected: 'Customization: Standard Size' },
    { size: '38', title: 'Suit with Custom Stitching', selected: 'Stitching: Standard Stitched' },
    { size: '38', title: 'Customizable Blue Suit', selected: 'Stitching: Standard Stitched' },
  ]) assert.equal(convertMerchantXml(`<rss>${item(settings)}</rss>`)[0].accepts_returns, true);
  for (const selected of ['Custom Stitched', 'Made-to-Measure', 'Made to Fit', 'Personalized', 'Custom Size', 'Custom Measurements']) {
    assert.equal(convertMerchantXml(`<rss>${item({ selected: `Stitching: ${selected}` })}</rss>`)[0].accepts_returns, false);
  }
  assert.equal(convertMerchantXml(`<rss>${item({ size: '', selected: '', title: 'Made-to-Measure Suit' })}</rss>`)[0].accepts_returns, false);
  for (const selected of ['Personalization: Asha', 'Custom Stitching: Yes']) {
    assert.equal(convertMerchantXml(`<rss>${item({ selected })}</rss>`)[0].accepts_returns, false);
  }
});

test('build rewrite sequence cannot restore final-sale copy and remains idempotent after migrating old inputs', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'luxemia-return-build-'));
  const files = ['scripts/apply-trust-source-of-truth.cjs', 'scripts/finalize-approved-seo.cjs', 'scripts/finalize-prerender-routes.cjs', 'scripts/generate-routes.cjs', 'scripts/prerender.js', 'scripts/validate-route-based-shipping.cjs', 'index.html', 'public/llms.txt', 'api/merchant-feed.ts'];
  try {
    fs.cpSync(path.join(root, 'src'), path.join(fixture, 'src'), { recursive: true });
    for (const file of files) {
      fs.mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
      fs.copyFileSync(path.join(root, file), path.join(fixture, file));
    }
    const faqPath = path.join(fixture, 'src/pages/FAQ.tsx');
    fs.writeFileSync(faqPath, fs.readFileSync(faqPath, 'utf8').replace(/answer: 'Yes\. Eligible non-custom[^\n]+/, "answer: 'All sales are final and exchanges are not accepted. Review the exact product measurements and contact LuxeMia before ordering if the listing is unclear.',"));
    const metaPath = path.join(fixture, 'src/lib/seoMetadata.ts');
    fs.writeFileSync(metaPath, fs.readFileSync(metaPath, 'utf8').replace("import { RETURN_POLICY_SEO_DESCRIPTION } from './returnPolicyCopy.js';", "const RETURN_POLICY_SEO_DESCRIPTION = 'Old 48-hour policy';"));
    const run = () => {
      for (const file of files.slice(0, 3)) execFileSync(process.execPath, [path.join(fixture, file)], { cwd: fixture, stdio: 'pipe' });
    };
    run();
    const watched = ['src/lib/returnPolicyCopy.ts', 'src/pages/Returns.tsx', 'src/pages/Terms.tsx', 'src/pages/FAQ.tsx', 'src/lib/seoMetadata.ts', 'scripts/prerender.js', 'index.html'];
    const once = watched.map(file => fs.readFileSync(path.join(fixture, file), 'utf8'));
    run();
    watched.forEach((file, index) => assert.equal(fs.readFileSync(path.join(fixture, file), 'utf8'), once[index], file));
    assert.match(fs.readFileSync(metaPath, 'utf8'), /import \{ RETURN_POLICY_SEO_DESCRIPTION \}/);
    assert.doesNotMatch(fs.readFileSync(faqPath, 'utf8'), /all sales are final|within 48 hours/i);
    transformSync(fs.readFileSync(faqPath, 'utf8'), { loader: 'tsx' });
    assert.equal(fs.readFileSync(path.join(fixture, 'src/lib/returnPolicyCopy.ts'), 'utf8'), read('src/lib/returnPolicyCopy.ts'));
    assert.match(fs.readFileSync(path.join(fixture, 'scripts/prerender.js'), 'utf8'), /RETURN_POLICY_SECTIONS\.map/);
  } finally { fs.rmSync(fixture, { recursive: true, force: true }); }
});

test('both policy validation entry points enforce the current policy rather than the retired no-returns rule', () => {
  for (const file of ['scripts/validate-trust-source-of-truth.cjs', 'scripts/validate-current-policy-copy.cjs']) {
    execFileSync(process.execPath, [path.join(root, file)], { cwd: root, stdio: 'pipe' });
  }
});


test('modified feed entries typecheck with the deployed NodeNext module format, not just Vite bundler resolution', () => {
  execFileSync(process.execPath, [require.resolve('typescript/bin/tsc'),
    '--noEmit', '--module', 'NodeNext', '--moduleResolution', 'NodeNext',
    '--target', 'ES2022', '--esModuleInterop', '--resolveJsonModule', '--strict',
    '--noUnusedLocals', '--skipLibCheck', '--allowJs', 'api/gmc-feed.ts', 'api/merchant-feed.ts'],
  { cwd: root, stdio: 'pipe' });
});
