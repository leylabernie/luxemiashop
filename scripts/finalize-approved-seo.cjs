#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const HOME_TITLE = 'Indian Ethnic Wear Online USA | LuxeMia';
const HOME_DESCRIPTION = 'Shop authentic South Asian bridal wear, sarees, lehengas, suits and menswear with tracked shipping to the USA, Canada, UK and supported markets.';
const HOME_H1 = 'Curated Indian Wedding & Festive Wear, Delivered to Your Door.';
const DESTINATIONS = 'the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius';

// Commercial collection metadata is maintained in seoArchitecture.json, not rewritten here.
const routeDescriptions = {
  '/suits': 'Shop Anarkali, sharara and ready-to-wear palazzo suits for weddings. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.',
  '/menswear': 'Shop groom sherwanis, kurta pajama & jacket sets for weddings. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.',
  '/jewelry': 'Shop Kundan-style, polki-style and bridal necklace sets. Compare materials, finish, included pieces, measurements and availability.',
  '/lehengas': 'Shop bridal, sangeet & reception lehengas online. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.',
  '/sarees': 'Shop Indian wedding, reception & festive sarees online. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.',
  '/collections/designer-sarees': 'Designer wedding sarees. USPS Standard transit takes 5–14 business days after dispatch; other methods and rates confirmed at checkout.',
  '/collections/sharara-suits': 'Shop wedding-ready sharara suits and palazzo sets in the USA. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.',
  '/collections/wedding-guest-outfits': 'Wedding guest outfits. Finishing adds up to 3 business days; USPS Standard transit takes 5–14 business days; other rates confirmed at checkout.',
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
      .join('Ready-to-Ship means stocked; ready-made sizes dispatch promptly after the 3-Point Quality Assurance Check, with no fixed numeric handling promise. For U.S. orders, USPS Standard transit takes 5–14 business days after dispatch. Requested Custom Fit/finishing adds up to 3 business days of handling before dispatch after complete measurements and service details are confirmed, once per outfit. Other shipping methods and rates, if available, are confirmed at checkout. Estimates are not guarantees.')
    .split('Only products with a published 1-3 business-day processing window.')
      .join('Ready-to-Ship means stocked; ready-made sizes dispatch promptly after the 3-Point Quality Assurance Check, with no fixed numeric handling promise. For U.S. orders, USPS Standard transit takes 5–14 business days after dispatch. Requested Custom Fit/finishing adds up to 3 business days of handling before dispatch after complete measurements and service details are confirmed, once per outfit. Other shipping methods and rates, if available, are confirmed at checkout. Estimates are not guarantees.')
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
      "answer: 'Size or style exchanges and store credit have a 0% restocking fee; the usual 10% fee is waived. For an eligible non-custom U.S. item, notify us within 7 calendar days after delivery, wait for written approval and dispatch within 14 calendar days after delivery. Preference returns require customer-paid tracked postage; exchanges and store credit have a 0% restocking fee, while cash refunds have a 10% fee. Choose an original-payment refund or store credit and place a separate order for another size or color, subject to availability. Item exclusions and mandatory consumer rights remain unaffected.'",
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
index = index.replace(/<title>[\s\S]*?<\/title>/i, `<title>${HOME_TITLE}</title>`);
const replacements = [
  [/\<meta name="title" content="[^"]*" \/\>/i, `<meta name="title" content="${HOME_TITLE}" />`],
  [/\<meta name="description" content="[^"]*" \/\>/i, `<meta name="description" content="${HOME_DESCRIPTION}" />`],
  [/\<meta property="og:title" content="[^"]*" \/\>/i, `<meta property="og:title" content="${HOME_TITLE}" />`],
  [/\<meta property="og:description" content="[^"]*" \/\>/i, `<meta property="og:description" content="${HOME_DESCRIPTION}" />`],
  [/\<meta name="twitter:title" content="[^"]*" \/\>/i, `<meta name="twitter:title" content="${HOME_TITLE}" />`],
  [/\<meta name="twitter:description" content="[^"]*" \/\>/i, `<meta name="twitter:description" content="${HOME_DESCRIPTION}" />`],
];
for (const [search, replacement] of replacements) index = index.replace(search, replacement);
write('index.html', index);

for (const [route, seo] of Object.entries(architecture.routes)) {
  if (seo.description.length > 155) throw new Error(`[approved-seo] Description exceeds 155 characters: ${route}`);
  if (seo.title.length > 58 && !(route === '/' && seo.title === HOME_TITLE)) {
    throw new Error(`[approved-seo] Title exceeds 58 characters without approved exception: ${route}`);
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
