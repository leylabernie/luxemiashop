#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const HOME_TITLE = 'Indian Wedding Lehengas & Sarees Online USA | LuxeMia.shop';
const HOME_DESCRIPTION = 'Shop ready-to-ship Indian wedding outfits, bridal lehengas, sarees, suits & sherwanis in the USA. Fast 5–7 day delivery, sizes XS–XXL & Custom Fit.';
const HOME_H1 = 'Curated Indian Wedding & Festive Wear, Delivered to Your Door.';
const escapeHtml = (value) => value
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');
const HOME_TITLE_HTML = escapeHtml(HOME_TITLE);
const HOME_DESCRIPTION_HTML = escapeHtml(HOME_DESCRIPTION);
const DESTINATIONS = 'the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius';

// Commercial collection metadata is maintained in seoArchitecture.json, not rewritten here.
const routeDescriptions = {
  '/suits': 'Ready-to-ship embroidered gharara, sharara, anarkali & palazzo suits for weddings and festive events. Sizes XS–XXL & Custom Fit. Fast US shipping.',
  '/menswear': 'Shop wedding sherwanis & festive kurta sets shipped to the USA in 5–7 business days. Clean tailoring and sizes for grooms, family & guests.',
  '/jewelry': 'Shop Kundan-style, polki-style and bridal necklace sets. Compare materials, finish, included pieces, measurements and availability.',
  '/lehengas': 'Fully stitched bridal, sangeet, haldi & mehendi lehengas shipped in 5–7 business days to US/UK/CA. Standard sizes XS–XXL plus Custom Fit tailoring.',
  '/sarees': 'Shop embroidered & silk-blend Indian wedding sarees with contrast blouses in XS–XXL or Custom Fit. Fast 5–7 business day shipping to US/UK/CA.',
  '/collections/designer-sarees': 'Designer wedding sarees. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx.',
  '/collections/sharara-suits': 'Shop wedding-ready sharara suits and palazzo sets in the USA. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.',
  '/collections/wedding-guest-outfits': 'Shop ready-to-ship Indian wedding guest outfits, lehengas, sarees, and palazzo suits in the USA. Fast 5–7 business day delivery, sizes XS–XXL & Custom Fit.',
};

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative), 'utf8');
}

function write(relative, content) {
  fs.writeFileSync(path.join(ROOT, relative), content, 'utf8');
}

function exists(relative) {
  return fs.existsSync(path.join(ROOT, relative));
}

function applyArchitecture(architecture) {
  architecture.routes['/'] = {
    ...architecture.routes['/'],
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    h1: HOME_H1,
  };
  for (const [route, description] of Object.entries(routeDescriptions)) {
    if (architecture.routes[route]) architecture.routes[route].description = description;
  }
  return architecture;
}

const jsonPath = 'src/config/seoArchitecture.json';
const architecture = applyArchitecture(JSON.parse(read(jsonPath)));
const rendered = JSON.stringify(architecture, null, 2);
write(jsonPath, `${rendered}\n`);

const tsPath = 'src/config/seoArchitecture.ts';
let tsSource = read(tsPath);
const pattern = /(\/\* seo-architecture-json:start \*\/)\s*[\s\S]*?\s*(\/\* seo-architecture-json:end \*\/)/;
if (!pattern.test(tsSource)) throw new Error('[approved-seo] Runtime SEO architecture block not found');
tsSource = tsSource.replace(pattern, (_match, start, end) => `${start} ${rendered} ${end}`);
write(tsPath, tsSource);

const seoHeadPath = 'src/components/seo/SEOHead.tsx';
let seoHead = read(seoHeadPath);
seoHead = seoHead
  .replace(/title = '[^']*'/, `title = '${HOME_TITLE}'`)
  .replace(/description = '[^']*'/, `description = '${HOME_DESCRIPTION}'`);
write(seoHeadPath, seoHead);

function normalizeCustomerShippingCopy(relative) {
  let source = read(relative);
  source = source
    .split('$12').join('$14.99')
    .split('$199').join('$150')
    .split('Free US shipping').join('Free U.S. standard shipping')
    .split('free US shipping').join('free U.S. standard shipping')
    .split('Free U.S. shipping').join('Free U.S. standard shipping')
    .split('free U.S. shipping').join('free U.S. standard shipping')
    .split('LuxeMia currently ships to United States addresses only').join(`LuxeMia ships to ${DESTINATIONS}`)
    .split('LuxeMia ships to United States addresses only').join(`LuxeMia ships to ${DESTINATIONS}`)
    .split('United States addresses only').join(DESTINATIONS)
    .split('Only products with a published 1–3 business-day processing window.')
      .join('Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. Other shipping methods and rates, if available, are confirmed at checkout. Estimates are not guarantees.')
    .split('Only products with a published 1-3 business-day processing window.')
      .join('Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. Other shipping methods and rates, if available, are confirmed at checkout. Estimates are not guarantees.')
    .replace(
      /answer: 'No\. LuxeMia (?:currently )?ships to [^']*'/g,
      `answer: 'Yes. LuxeMia ships to ${DESTINATIONS}. Review the Shipping page for destination-based rates, duties and processing guidance.'`,
    )
    .replace(
      /answer: 'All sales are final and exchanges are not accepted\. Review the exact product measurements and contact LuxeMia before ordering if the listing is unclear\.'/g,
      "answer: RETURN_POLICY_FAQ_ANSWER",
    )
    .replace(
      /answer: 'All sales are final\. Genuine shipping damage or defect, an incorrect item, or a missing item must be reported within 7 calendar days using the covered-order-issue process\.'/g,
      "answer: RETURN_POLICY_FAQ_ANSWER",
    )
    .replace(
      /answer: 'Exchanges are not accepted\. Review the Size Guide and contact LuxeMia before ordering if sizing or color details are unclear\.'/g,
      "answer: 'For an eligible non-custom U.S. item, notify us within 48 hours after delivery, wait for written approval and dispatch within 14 calendar days after delivery. Preference returns require customer-paid tracked postage and a 10% restocking fee. Provide 2–3 photos for a covered issue; no unboxing video is required. Item exclusions and mandatory consumer rights remain unaffected.'",
    );
  write(relative, source);
}

for (const relative of ['src/pages/Index.tsx', 'src/pages/FAQ.tsx', 'src/pages/Collections.tsx', 'src/pages/NewArrivals.tsx']) {
  normalizeCustomerShippingCopy(relative);
}

function normalizeEditorialShippingCopy(relative) {
  if (!exists(relative)) return;
  const source = read(relative)
    .split('\n')
    .map((line) => {
      const hasRetiredAmounts = line.includes('$12') || line.includes('$199');
      const isShippingContext = /shipping|delivery|free|orders?\s+(?:below|over|at)/i.test(line);
      if (!hasRetiredAmounts || !isShippingContext) return line;
      return line.replace(/\$12/g, '$14.99').replace(/\$199/g, '$150');
    })
    .join('\n')
    .replace("title: 'United States Shipping Policy'", "title: 'Shipping Policy & International Rates'");
  write(relative, source);
}

for (const relative of ['src/data/blogPosts.ts', 'src/data/recoveredBlogPosts.ts', 'src/data/seoGrowthBlogPosts.ts']) {
  normalizeEditorialShippingCopy(relative);
}

let index = read('index.html');
index = index.replace(/<title>[\s\S]*?<\/title>/i, `<title>${HOME_TITLE_HTML}</title>`);
const replacements = [
  [/\<meta name="title" content="[^"]*" \/\>/i, `<meta name="title" content="${HOME_TITLE_HTML}" />`],
  [/\<meta name="description" content="[^"]*" \/\>/i, `<meta name="description" content="${HOME_DESCRIPTION_HTML}" />`],
  [/\<meta property="og:title" content="[^"]*" \/\>/i, `<meta property="og:title" content="${HOME_TITLE_HTML}" />`],
  [/\<meta property="og:description" content="[^"]*" \/\>/i, `<meta property="og:description" content="${HOME_DESCRIPTION_HTML}" />`],
  [/\<meta name="twitter:title" content="[^"]*" \/\>/i, `<meta name="twitter:title" content="${HOME_TITLE_HTML}" />`],
  [/\<meta name="twitter:description" content="[^"]*" \/\>/i, `<meta name="twitter:description" content="${HOME_DESCRIPTION_HTML}" />`],
];
for (const [search, replacement] of replacements) index = index.replace(search, replacement);
write('index.html', index);

for (const [route, seo] of Object.entries(architecture.routes)) {
  if (seo.description.length > 155) throw new Error(`[approved-seo] Description exceeds 155 characters: ${route}`);
  if (seo.title.length > 59 && !(route === '/' && seo.title === HOME_TITLE)) {
    throw new Error(`[approved-seo] Title exceeds 59 characters without approved exception: ${route}`);
  }
}
if (architecture.routes['/'].h1 !== HOME_H1) throw new Error('[approved-seo] Homepage H1 does not match the approved positioning');
if (!seoHead.includes(HOME_DESCRIPTION)) throw new Error('[approved-seo] Runtime SEO default description was not updated');
for (const relative of ['src/pages/Index.tsx', 'src/pages/FAQ.tsx', 'src/pages/Collections.tsx', 'src/pages/NewArrivals.tsx', 'src/data/blogPosts.ts', 'src/data/recoveredBlogPosts.ts', 'src/data/seoGrowthBlogPosts.ts']) {
  if (!exists(relative)) continue;
  const source = read(relative);
  if (/\$12[^\n]{0,160}(?:shipping|delivery)/i.test(source) || /(?:shipping|delivery|free)[^\n]{0,160}\$199/i.test(source)) {
    throw new Error(`[approved-seo] Stale shipping copy remains in ${relative}`);
  }
  if (/published 1[–-]3 business-day processing/i.test(source) || /processing window of three business days or less/i.test(source)) {
    throw new Error(`[approved-seo] Stale Ready-to-Ship processing copy remains in ${relative}`);
  }
}

console.log('[approved-seo] Exact approved homepage title retained; H1, shared descriptions, statutory-right wording, Ready-to-Ship promise and customer-facing/editorial shipping copy meet release rules.');
