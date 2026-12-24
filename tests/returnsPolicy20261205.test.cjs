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

test('the policy separates the 48-hour notification window from the 14-day dispatch deadline and discloses costs', () => {
  assert.equal(policy.RETURN_REQUEST_WINDOW_DAYS, 2);
  assert.equal(policy.RETURN_CLAIM_WINDOW, policy.RETURN_REQUEST_WINDOW);
  assert.equal(policy.RETURN_SHIP_BACK_WINDOW_DAYS, 14);
  assert.equal(policy.PREFERENCE_RETURN_RESTOCKING_PERCENT, 10);
  const text = visibleText(shopperHtml);
  assert.match(text, /whether defective or non-defective/);
  assert.match(text, /change of mind, color preference or standard-size fit/);
  assert.match(text, /Notify us within 48 hours after delivery and dispatch an approved return within 14 calendar days after delivery/);
  assert.match(text, /The dispatch deadline applies to eligible non-custom returns/);
  assert.match(text, /you arrange and pay for tracked return postage; we do not provide a prepaid label/);
  assert.match(text, /Preference returns have a 10% restocking fee/);
  assert.doesNotMatch(text, /14[- ]day free|14-day request window|all sales are final|standard orders are final sale/i);
});

test('condition requirements allow trying on and do not defeat defect remedies or require damage photos for preference returns', () => {
  const text = visibleText(shopperHtml);
  assert.match(text, /unworn, unwashed, unaltered and complete, with original tags attached and original packaging/);
  assert.match(text, /Trying on an item indoors to check its fit is allowed/);
  assert.match(text, /Do not alter the item before we review your request/);
  assert.match(text, /These condition requirements do not exclude a genuine defect/);
  assert.match(text, /do not need to show a defect or provide damage photos for an eligible change-of-mind return/);
  assert.match(text, /No unboxing video is required/);
});

test('custom exclusions are customer-specific and preserve covered errors, while ordinary standard sizes stay returnable', () => {
  assert.match(policy.CUSTOM_RETURN_EXCLUSION, /Custom Fit, custom blouse-stitched and altered items are final sale for preference returns/);
  assert.match(policy.CUSTOM_RETURN_EXCLUSION, /damage, defects, materially misdescribed or incorrect items, missing pieces, or work that does not follow confirmed measurements/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /including on custom-stitched or personalized items and other excluded categories/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /full refund or expedited replacement, your choice/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /No restocking fee applies/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /we reimburse the approved return postage against your receipt/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /within 48 hours after delivery/);
  assert.match(policy.COVERED_ORDER_ISSUE_ANSWER, /These reporting steps do not remove rights that cannot legally be excluded/);
  assert.match(policy.INTERNATIONAL_RETURN_NOTICE, /non-defective return offer applies to U\.S\. deliveries only/);
  assert.match(policy.INTERNATIONAL_RETURN_NOTICE, /covered-order-issue protection and mandatory consumer rights remain unaffected/);
});

test('other competitor-style exclusions are explicit without treating every discounted or standard-size item as final sale', () => {
  for (const exclusion of ['Jewelry (for hygiene reasons)', 'fabrics cut to your specifications', 'bulk or wholesale purchases', 'explicitly marked final sale before purchase']) {
    assert(policy.OTHER_RETURN_EXCLUSIONS.includes(exclusion), exclusion);
    assert(visibleText(shopperHtml).includes(exclusion), exclusion);
  }
  assert.match(policy.OTHER_RETURN_EXCLUSIONS, /A discount alone does not make an item final sale/);
  assert.match(policy.OTHER_RETURN_EXCLUSIONS, /do not remove remedies for a verified covered issue or mandatory consumer rights/);
});

test('authorization, tracked dispatch, refund deductions and processing time are explicit, with optional credit only', () => {
  const text = visibleText(shopperHtml);
  assert.match(text, /Wait for written return authorization, your return reference and the authorized address before mailing/);
  assert.match(text, /within 14 calendar days after delivery, not 14 days after authorization/);
  assert.match(text, /deadline is for handing the parcel to the carrier, not its arrival at our warehouse/);
  assert.match(text, /your eligibility is not lost because of our response time/);
  assert.match(text, /15 calendar days of receipt/);
  assert.match(text, /original payment method or LuxeMia store credit; store credit is optional, not required/);
  assert.match(text, /further 5–10 business days to post a payment-method refund/);
  assert.match(text, /Original delivery, express shipping and completed tailoring charges are not refundable for preference returns/);
  assert.match(text, /without a restocking fee, including applicable original shipping and tailoring charges for the affected item/);
  assert.match(text, /Size or style exchanges and store credit have a 10% restocking fee/);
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
    assert.match(text, /within 48 hours after delivery/);
    assert.match(text, /within 14 calendar days after delivery/);
    assert.match(text, /10% restocking fee/);
    if (html === initialHtml) {
      const policyBlock = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)]
        .map(match => JSON.parse(match[1])).find(schema => schema['@type'] === 'MerchantReturnPolicy');
      assert.ok(policyBlock, 'return-policy JSON-LD is present');
      assert.equal(policyBlock.applicableCountry, 'US');
      assert.equal(policyBlock.merchantReturnDays, 14);
      assert.equal(policyBlock.returnPolicyCategory, 'https://schema.org/MerchantReturnFiniteReturnWindow');
      assert.equal(policyBlock.restockingFee, 10);
      assert.match(policyBlock.description, /10% restocking fee/);
      assert.match(policyBlock.description, /notify us within 48 hours after delivery/);
      assert.match(policyBlock.description, /Custom Fit, custom blouse-stitched and altered items/);
      assert.match(policyBlock.description, /jewelry/);
      assert.match(policyBlock.description, /excluded from preference returns/);
      assert.equal(policyBlock.merchantReturnLink, 'https://luxemia.shop/returns');
    }
    assert.doesNotMatch(html, /MerchantReturnNotPermitted|14-day free|14-day request window|all sales are final/i);
  }
  assert.equal(load('src/lib/seoMetadata.ts').STATIC_PAGE_METADATA['/returns'].description, route.description);
});

test('Terms use the same eligibility, return costs, deadlines and item exclusions as the canonical page', () => {
  const text = visibleText(renderPage('src/pages/Terms.tsx'));
  for (const copy of [policy.US_RETURN_ELIGIBILITY, policy.US_RETURN_CONDITION, policy.US_RETURN_COST, policy.CUSTOM_RETURN_EXCLUSION, policy.OTHER_RETURN_EXCLUSIONS, policy.RETURN_EVIDENCE_REQUIREMENT]) assert(text.includes(copy));
  assert.match(text, /within 15 calendar days of receipt and inspection/);
  assert.match(text, /within 14 calendar days after delivery, not 14 days after approval/);
  assert.match(text, /Cancellations within 24 hours of ordering receive a full refund/);
  assert.match(text, /Approved return postage is reimbursed against your receipt/);
  assert.doesNotMatch(text, /all sales are final|14-day free|returns and exchanges are not accepted/i);
});

test('catalog normalization retires both obsolete final-sale and abandoned free-return drafts, preserving facts and the actual 7-day deadline', () => {
  const input = '<p>Fabric: Georgette. Price: $125.00.</p><p>All sales are final except where applicable law provides otherwise.</p><p>Change-of-mind returns are not accepted.</p><p>For damage, contact us within 7 calendar days of delivery.</p><p>Eligible non-custom U.S. items have 14-day free returns by mail with a prepaid label and no restocking fee.</p><p>Request your return within 14 calendar days after delivery.</p>';
  const clean = policy.normalizeLegacyReturnCopy(input);
  assert(clean.includes('<p>Fabric: Georgette. Price: $125.00.</p>'));
  assert(clean.includes(policy.RETURN_POLICY_REFERENCE));
  assert.match(clean, /within 7 calendar days of delivery/);
  assert.doesNotMatch(clean, /All sales are final|Change-of-mind returns are not accepted|14-day free|prepaid label|Request your return within 14/i);
  assert.equal(policy.normalizeLegacyReturnCopy(clean), clean);
  assert.equal(policy.normalizeLegacyReturnCopy('Notify support within 48 hours.'), 'Notify support within 48 hours.');
  for (const current of [policy.US_RETURN_ELIGIBILITY, policy.US_RETURN_COST, policy.CUSTOM_RETURN_EXCLUSION, policy.OTHER_RETURN_EXCLUSIONS, policy.INTERNATIONAL_RETURN_NOTICE, policy.RETURN_POLICY_FAQ_ANSWER]) assert.equal(policy.normalizeLegacyReturnCopy(current), current);
  for (const legacy of [
    'All sales final.', 'Voluntary change-of-mind returns and exchanges are not accepted.',
    'Except where applicable law provides otherwise, LuxeMia does not accept voluntary change-of-mind returns or exchanges.',
    'Eligible non-custom U.S. orders have 14-day returns by mail with a prepaid label and no restocking fee.',
    '14-day free U.S. returns by mail on eligible non-custom items.',
  ]) assert.equal(policy.normalizeLegacyReturnCopy(legacy), policy.RETURN_POLICY_REFERENCE);
  const gmc = load('api/gmc-feed.ts');
  const feedText = gmc.sanitizeGmcText(input);
  assert.doesNotMatch(feedText, /all sales are final|14-day free|<p>/i);
  assert.match(feedText, /7 calendar days/);
  const tabs = read('src/components/product/ProductTabs.tsx');
  assert.match(tabs, /normalizeLegacyReturnCopy\(descriptionHtml/);
  assert.match(tabs, /DOMPurify\.sanitize\(rewriteHiddenBillingDescriptionLinks\(descriptionHtmlForDisplay\)/);
});

function item({ id = '100', size = 'M', selected = 'Stitching: Standard Stitched', title = 'Blue Georgette Suit', type = 'Apparel &amp; Accessories &gt; Clothing &gt; Indian Suits' } = {}) {
  return `<item><g:id>${id}</g:id><g:title>${title}</g:title><g:description>Blue georgette suit. Selected options: ${selected}. Review the product images. Custom-stitched items are excluded from preference returns; see /returns.</g:description><g:link>https://luxemia.shop/product/fixture?variant=${id}</g:link><g:image_link>https://luxemia.shop/images/fixture.jpg</g:image_link><g:price>125.00 USD</g:price><g:availability>in_stock</g:availability><g:brand>LuxeMia</g:brand><g:product_type>${type}</g:product_type>${size ? `<g:size>${size}</g:size>` : ''}<g:item_group_id>fixture</g:item_group_id></item>`;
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

test('organic-search eligibility respects jewelry, custom-cut fabric and explicit final-sale/bulk exclusions', () => {
  for (const settings of [
    { type: 'Apparel &amp; Accessories &gt; Jewelry', title: 'Gold-Tone Necklace Set' },
    { type: '', title: 'Pearl Earrings' },
    { type: 'Fabric', title: 'Custom-Cut Georgette Fabric' },
    { title: 'Blue Suit — Final Sale' }, { title: 'Clearance Blue Suit' },
    { title: 'Blue Suit — Wholesale' }, { title: 'Blue Suit — Bulk Pack' },
  ]) assert.equal(convertMerchantXml(`<rss>${item(settings)}</rss>`)[0].accepts_returns, false, JSON.stringify(settings));
  for (const settings of [
    { title: 'Blue Saree with Blouse Fabric' },
    { title: 'Necklace-Print Kurta', type: 'Apparel &amp; Accessories &gt; Clothing' },
    { title: 'Blue Suit — Sale' },
    { type: 'Fabric', title: 'Standard Uncut Georgette Fabric' },
  ]) assert.equal(convertMerchantXml(`<rss>${item(settings)}</rss>`)[0].accepts_returns, true, JSON.stringify(settings));
  const genericNotice = item().replace('Review the product images.', 'Jewelry, clearance, wholesale and custom-cut fabrics are excluded; no prepaid label is provided for preference returns.');
  assert.equal(convertMerchantXml(`<rss>${genericNotice}</rss>`)[0].accepts_returns, true);
});

test('discovery, initial HTML, landing, future catalog sync and build writers disclose the same deadlines and costs', () => {
  for (const file of ['index.html', 'public/llms-full.txt', 'supabase/functions/sync-to-shopify/index.ts']) {
    assert(read(file).toLowerCase().includes(policy.US_RETURNS_SHORT_SUMMARY.toLowerCase()), file);
    assert.doesNotMatch(read(file), /14-day free|14-day request window|prepaid label and no restocking fee/i, file);
  }
  for (const file of ['scripts/generate-llms-full.cjs', 'scripts/apply-trust-source-of-truth.cjs']) assert.match(read(file), /US_RETURNS_SHORT_SUMMARY/);
  const landing = JSON.parse(read('src/config/usaLandingPage.json'));
  assert.equal(landing.buyerDetails[3].copy, policy.US_RETURNS_SHORT_SUMMARY);
  // Email copy is separately consumed as CJS; its dedicated parity test also
  // checks that alteration timing remains distinct from return notification.
  assert.equal(require('../src/lib/welcomeEmailCopy.cjs').RETURN_CLAIM_WINDOW, policy.RETURN_REQUEST_WINDOW);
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
    const indexPath = path.join(fixture, 'index.html');
    const migratedIndex = fs.readFileSync(indexPath, 'utf8').replace(policy.US_RETURNS_SHORT_SUMMARY, 'All sales are final and exchanges are not accepted.');
    assert.notEqual(migratedIndex, fs.readFileSync(indexPath, 'utf8'));
    fs.writeFileSync(indexPath, migratedIndex);
    // A policy change made in the canonical schema must survive every build
    // rewrite instead of being replaced by an embedded historical function.
    const schemaPath = path.join(fixture, 'src/lib/schema.ts');
    const schemaBefore = fs.readFileSync(schemaPath, 'utf8');
    const schemaUpdated = schemaBefore.replace(
      'notify us within 48 hours',
      'notify us within 24 hours',
    );
    assert.notEqual(schemaUpdated, schemaBefore);
    fs.writeFileSync(schemaPath, schemaUpdated);
    const faqPath = path.join(fixture, 'src/pages/FAQ.tsx');
    fs.writeFileSync(faqPath, fs.readFileSync(faqPath, 'utf8').replace('answer: RETURN_POLICY_FAQ_ANSWER,', "answer: 'All sales are final and exchanges are not accepted. Review the exact product measurements and contact LuxeMia before ordering if the listing is unclear.',"));
    const metaPath = path.join(fixture, 'src/lib/seoMetadata.ts');
    fs.writeFileSync(metaPath, fs.readFileSync(metaPath, 'utf8').replace("import { RETURN_POLICY_SEO_DESCRIPTION } from './returnPolicyCopy.js';", "const RETURN_POLICY_SEO_DESCRIPTION = 'Abandoned 14-day free return draft';"));
    const run = () => {
      for (const file of files.slice(0, 3)) execFileSync(process.execPath, [path.join(fixture, file)], { cwd: fixture, stdio: 'pipe' });
    };
    run();
    const watched = ['src/lib/returnPolicyCopy.ts', 'src/pages/Returns.tsx', 'src/pages/Terms.tsx', 'src/pages/FAQ.tsx', 'src/lib/seoMetadata.ts', 'scripts/prerender.js', 'index.html'];
    const once = watched.map(file => fs.readFileSync(path.join(fixture, file), 'utf8'));
    run();
    watched.forEach((file, index) => assert.equal(fs.readFileSync(path.join(fixture, file), 'utf8'), once[index], file));
    assert.equal(fs.readFileSync(schemaPath, 'utf8'), schemaUpdated);
    assert.match(fs.readFileSync(metaPath, 'utf8'), /import \{ RETURN_POLICY_SEO_DESCRIPTION \}/);
    assert.match(fs.readFileSync(indexPath, 'utf8'), /request written authorization within 48 hours/);
    assert.doesNotMatch(fs.readFileSync(faqPath, 'utf8'), /all sales are final|14-day free|14-day request window/i);
    transformSync(fs.readFileSync(faqPath, 'utf8'), { loader: 'tsx' });
    assert.equal(fs.readFileSync(path.join(fixture, 'src/lib/returnPolicyCopy.ts'), 'utf8'), read('src/lib/returnPolicyCopy.ts'));
    assert.match(fs.readFileSync(path.join(fixture, 'scripts/prerender.js'), 'utf8'), /RETURN_POLICY_SECTIONS\.map/);
  } finally { fs.rmSync(fixture, { recursive: true, force: true }); }
});

test('built returns validator requires strings that the actual prerendered policy publishes', async () => {
  const validator = read('scripts/validate-built-trust.cjs');
  const block = validator.match(/requireAll\('returns', returns, \[([\s\S]*?)\]\);/)?.[1];
  assert.ok(block, 'returns validator block is present');
  const required = [...block.matchAll(/'([^']+)'/g)].map(match => match[1]);
  assert.ok(required.length > 10);
  const { routes, generateHtml } = await generator();
  const html = generateHtml(template, routes.find(route => route.path === '/returns'), new Map());
  for (const snippet of required) assert.ok(html.includes(snippet), `built validator expects absent copy: ${snippet}`);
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

test('llms inventory generator reads updated return summary from shared policy source', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'luxemia-llms-policy-'));
  try {
    for (const file of [
      'scripts/generate-llms-full.cjs', 'src/config/shippingTiming.cjs',
      'src/config/seoArchitecture.json', 'src/config/emptyCatalogRoutes.json',
      'src/lib/returnPolicySummary.cjs',
    ]) {
      const target = path.join(fixture, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(root, file), target);
    }
    fs.mkdirSync(path.join(fixture, 'public'));
    const sourcePath = path.join(fixture, 'src/lib/returnPolicySummary.cjs');
    const source = fs.readFileSync(sourcePath, 'utf8');
    const updated = source.replace('within 48 hours', 'within 24 hours');
    assert.notEqual(source, updated);
    fs.writeFileSync(sourcePath, updated);
    execFileSync(process.execPath, [path.join(fixture, 'scripts/generate-llms-full.cjs')], { cwd: fixture, stdio: 'pipe' });
    const output = fs.readFileSync(path.join(fixture, 'public/llms-full.txt'), 'utf8');
    assert.match(output, /request written authorization within 24 hours/);
    assert.doesNotMatch(output, /request written authorization within 48 hours/);
    assert.match(output, /\]\(https:\/\/luxemia\.shop\/collections\/gharara-suits\)/);
    const architecture = JSON.parse(fs.readFileSync(path.join(fixture, 'src/config/seoArchitecture.json'), 'utf8'));
    for (const route of ['/', '/lehengas', '/sarees', '/suits', '/menswear']) {
      const metadata = architecture.routes[route];
      assert.ok(output.includes(`[${metadata.title}](https://luxemia.shop${route}) — ${metadata.description}`), route);
    }
    execFileSync(process.execPath, [path.join(fixture, 'scripts/generate-llms-full.cjs')], { cwd: fixture, stdio: 'pipe' });
    assert.equal(fs.readFileSync(path.join(fixture, 'public/llms-full.txt'), 'utf8'), output, 'inventory generation must be idempotent');
  } finally { fs.rmSync(fixture, { recursive: true, force: true }); }
});
