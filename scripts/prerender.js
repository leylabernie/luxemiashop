import { setProductSocialMetadata } from '../src/lib/productSocialMetadata.cjs';
import { getFulfillmentGuidanceRoutes } from '../src/lib/fulfillmentGuidance.cjs';
import { renderReviewedShoppingLinks } from '../src/lib/reviewedShoppingLinks.cjs';
import { stripPausedCustomizationLinks } from '../src/lib/pausedCollectionLinks.cjs';
import { guides as BUYING_GUIDES, renderIndowesternBuyingGuideHtml, renderShararaBuyingGuideHtml } from '../src/lib/collectionBuyingGuide.cjs';
import { serializeJsonLd } from '../src/lib/serializeJsonLd.cjs';
import prerenderPayloadPolicy from '../src/lib/prerenderPayloadPolicy.cjs';
/**
 * Build-time prerender script
 *
 * Generates static HTML files for key routes with proper meta tags,
 * structured data, and semantic content so search engine bots see
 * real HTML instead of a blank SPA shell.
 *
 * These files are placed in dist/ alongside the SPA build.
 * Vercel Edge Middleware serves them to bot user agents.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import esbuild from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import catalogSource from './storefront-catalog.cjs';
import reviewedLehengaCatalog from '../src/lib/reviewedLehengaCollections.cjs';
const { reviewedLehengaCollections, isReviewedLehengaCollection, filterReviewedLehengaProducts } = reviewedLehengaCatalog;
const {
  fetchCompleteStorefrontCatalog,
  retainLiveProductRoutes,
  productVariantsPageQuery,
} = catalogSource;
const { getPrerenderProductLimit, getPrerenderOverflowLinkLimit } = prerenderPayloadPolicy;
import { getPrimaryCategory, getCatalogDisplayCategory, NEW_ARRIVALS_PER_CATEGORY, selectLatestArrivalsAcrossCategories } from '../src/lib/catalogCategories.mjs';
import { hasReviewedProductCopy, renderReviewedProductHtml } from '../src/lib/reviewedProductCopy.mjs';
import { appendReviewedFitCopy, renderReviewedFitCopy } from '../src/lib/reviewedFitCopy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.resolve(__dirname, '../dist');
const SITE_URL = 'https://luxemia.shop';
const FALLBACK_OG_IMAGE = `${SITE_URL}/og-image.jpg`;
const FALLBACK_PRICE = '299.00';
const SEO_ARCHITECTURE = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'src/config/seoArchitecture.json'), 'utf8')
);
const EMPTY_CATALOG_ROUTES = new Set(JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'src/config/emptyCatalogRoutes.json'), 'utf8')));
const INDEXABLE_ROUTE_SEO = SEO_ARCHITECTURE.routes;
const USA_LANDING = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'src/config/usaLandingPage.json'), 'utf8'));

const SUBCATEGORY_LANDING_PATHS = SEO_ARCHITECTURE.subcategoryLandingPaths;

function getIndexableRouteSeo(routePath) {
  const route = INDEXABLE_ROUTE_SEO[routePath];
  if (!route) throw new Error(`Missing shared SEO architecture for ${routePath}`);
  return route;
}

function normalizeInternalNavigationHtml(content) {
  return String(content || '').replace(
    /<a(\s+[^>]*?)href=(['"])(\/(lehengas|sarees|suits|menswear|jewelry)\?sub=([^'"&]+))\2([^>]*)>([\s\S]*?)<\/a>/g,
    (_match, beforeHref, quote, _href, category, subcategory, afterHref, label) => {
      const cleanPath = SUBCATEGORY_LANDING_PATHS[category]?.[subcategory];
      return cleanPath
        ? `<a${beforeHref}href=${quote}${cleanPath}${quote}${afterHref}>${label}</a>`
        : `<span>${label}</span>`;
    },
  );
}
const APPROVED_SITEMAP_PATHS = new Set(
  JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'scripts/approved-sitemap-inventory.json'), 'utf8')).paths
);
const OCCASION_SIGNALS = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'src/data/occasionSignals.json'), 'utf8')
);
const CUSTOMIZABLE_PRODUCTS = JSON.parse(
  fs.readFileSync(path.join(PROJECT_ROOT, 'src/data/customizableProducts.json'), 'utf8')
);
const CUSTOMIZABLE_PRODUCTS_BY_HANDLE = new Map(
  CUSTOMIZABLE_PRODUCTS.map((product) => [product.handle, product])
);
const PRERENDER_MADE_TO_ORDER_TAGS = new Set([
  'made to order',
  'availability:made to order',
  'custom-made',
]);

function isMadeToOrderProduct(product) {
  if (!product) return false;
  if (CUSTOMIZABLE_PRODUCTS_BY_HANDLE.has(product.handle)) return true;
  return (product.tags || []).some((tag) =>
    PRERENDER_MADE_TO_ORDER_TAGS.has(String(tag).trim().toLowerCase())
  );
}
const RETIRED_PRODUCT_HANDLES = new Set(
  JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'src/data/legacyGoneProductHandles.json'), 'utf8'))
);
const HIDDEN_BILLING_PRODUCT_HANDLES = new Set([
  'luxemia-tailoring-saree-finishing-add-ons',
]);

function getCustomProductDescription(title) {
  return `${title}. Fit or color changes are requests requiring LuxeMia confirmation; no custom color or new construction is promised. ${ALTERATION_TIMING_NOTICE} Contact LuxeMia before ordering for a fixed event date. ${CUSTOM_RETURN_SUMMARY}`;
}

function applyCustomizableProductDetails(product) {
  const matched = CUSTOMIZABLE_PRODUCTS_BY_HANDLE.get(product?.handle);
  if (!matched) return product;

  const description = [product.description, getCustomProductDescription(matched.title)].filter(Boolean).join(' ');

  return {
    ...product,
    title: matched.title,
    description,
    tags: [
      ...(product.tags || []).filter((tag) => !/ready[- ]?to[- ]?ship|ships? within|worldwide|canada|australia|dhl|ddp/i.test(String(tag))),
      'customizable',
      'custom requests require confirmation',
    ],
    seo: {
      title: `${matched.title} | LuxeMia`,
      description,
    },
  };
}

// ─── TypeScript Data Loader ───────────────────────────────────────────────
// Bundles a TypeScript data module
// to a temporary ESM file with esbuild and imports it, so this build script
// (which itself is loaded as JS) can read the SAME source-of-truth arrays
// that the React app renders from, instead of a hand-maintained duplicate
// list that can silently drift out of sync (root cause of the 2026-07-29
// Search Console traffic-drop bug: 27 blog posts + 25 combo pages existed in
// the app/sitemap but had no prerendered HTML, so Googlebot/Bingbot got a
// 404 while regular browsers got 200 — a soft-cloaking regression).
async function loadTsModule(relativeSrcPath, externalPackages = false) {
  const entry = path.join(PROJECT_ROOT, relativeSrcPath);
  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'node',
    ...(externalPackages ? { packages: 'external' } : {}),
    jsx: 'automatic',
    write: false,
    logLevel: 'silent',
    // Type-only imports are erased by esbuild's TS transform.
  });
  const code = result.outputFiles[0].text;
  const tmpDir = fs.mkdtempSync(path.join(PROJECT_ROOT, '.prerender-tmp-'));
  const tmpFile = path.join(tmpDir, 'module.mjs');
  fs.writeFileSync(tmpFile, code, 'utf-8');
  try {
    return await import(`file://${tmpFile}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
const { measurementTitle, measurementDescription, sizeGuideTitle, sizeGuideDescription, measurementHtml, sizingNextStepsHtml } = await loadTsModule('scripts/render-sizing-content.tsx', true);
const { getCatalogMaterial } = await loadTsModule('src/lib/catalogMaterial.ts');
const { getCanonicalUrl } = await loadTsModule('src/lib/canonicalUrl.ts');
const { default: CommercialCollectionIntro } = await loadTsModule('src/components/collections/CommercialCollectionIntro.tsx', true);
const { default: PartyWearIntro } = await loadTsModule('src/components/collections/PartyWearIntro.tsx', true);
const { generateOfferShippingReferences, generateReturnPolicySchema } = await loadTsModule('src/lib/schema.ts');
const { US_IMPORT_COVERAGE_NOTICE, DESTINATION_IMPORT_NOTICE, SHIPPING_ORIGIN_NOTICE, SHIPPING_TIMING_NOTICE, SHIPPING_PROCESSING_NOTICE, ALTERATION_TIMING_NOTICE, productShippingTimingNotice, alterationShippingTimingNotice } = await loadTsModule('src/config/shippingPolicy.ts');
const { RETURN_POLICY_FAQ_ANSWER, RETURN_POLICY_SECTIONS, RETURN_POLICY_SEO_DESCRIPTION, RETURN_POLICY_UPDATED, QUALITY_ASSURANCE_SUMMARY, ALTERATION_CREDIT_SUMMARY, COVERED_ORDER_ISSUE_ANSWER, CUSTOM_RETURN_SUMMARY, US_RETURNS_SHORT_SUMMARY, SUPPORT_CLAIM_SUMMARY, normalizeLegacyReturnCopy } = await loadTsModule('src/lib/returnPolicyCopy.ts');
const { HOMEPAGE_HEADLINE, HOMEPAGE_VALUE_PROPOSITION, HOMEPAGE_TRUST_ITEMS, HOMEPAGE_WEDDING_COPY, HOMEPAGE_WEDDING_LINK } = await loadTsModule('src/lib/homepageValueProposition.ts');
const { hasNativeFullStitchingOptions } = await loadTsModule('src/lib/serviceAddOns.ts');
const { getActualProductSizeValues, NO_FINISHED_GARMENT_SIZE_NOTICE, SIZING_GUIDANCE_LABEL } = await loadTsModule('src/lib/productOptionNames.ts');
const { requiresTailoringEnquiry, TAILORING_ENQUIRY_NOTICE, TAILORING_CATALOG_SIZE_NOTICE } = await loadTsModule('src/lib/tailoringEnquiry.ts');
const FALLBACK_CURRENCY = 'USD';
let generateProductMetaDescription;
let rankCommercialProducts = (products) => [...products];

function normalizeWhitespace(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function sanitizeProductCopy(value) {
  return normalizeLegacyReturnCopy(value)
    // Remove obsolete supplier boilerplate before it can leak into product
    // facts, structured data, or customer-facing copy.
    .replace(/\s*Shipping:\s*5-day express delivery to USA and Canada[\s\S]*$/gi, '')
    .replace(/\s*FAQQ\s*:[\s\S]*$/gi, '')
    .replace(/(?:U\.S\.\s+)?standard shipping is \$12 below \$150 and free at \$150(?: and above|\+)?/gi, 'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/standard shipping is free at \$150(?: and above|\+)? and \$12 below \$150/gi, 'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/free (?:U\.S\.\s+)?(?:standard )?shipping (?:at|over) \$150(?: and above|\+)?/gi, 'Tracked shipping to seven supported countries')
    .replace(/shipping is free at \$150(?: and above|\+)?/gi, 'shipping at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout')
    .replace(/Ships within 1[–-]2 business days from the USA\.\s*Free shipping on orders over \$99\./gi, 'Tracked shipping to seven supported countries. $14.99 below $150. Tracking provided after dispatch.')
    .replace(/Free worldwide shipping to the seven supported destination countries via DHL\/USPS\/UPS \(7-10 business days\)/gi, 'Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. Current U.S. rates and services are shown at checkout')
    .replace(/Free worldwide shipping to [^.]+?(?:arriving in |delivered in |within )?7-10 business days/gi, 'Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. Current U.S. rates and services are shown at checkout')
    .replace(/Free worldwide shipping to [^.]+?via DHL\/USPS\/UPS/gi, 'Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. Current U.S. rates and services are shown at checkout')
    .replace(/Shipping:\s*5-day express delivery to USA and Canada/gi, 'Shipping: tracking provided after dispatch')
    .replace(/ready[- ]to[- ]ship Indian wear USA/gi, 'Indian ethnic wear online')
    .replace(/ready[- ]to[- ]ship/gi, 'Ready to Ship')
    .replace(/within two business days/gi, 'with tracked shipping')
    .replace(/within 2 business days/gi, 'with tracked shipping')
    .replace(/from the USA/gi, 'with U.S. delivery')
    .replace(/the seven supported destination countries/gi, 'the United States')
    .replace(/free shipping on orders over \$350/gi, 'current U.S. shipping shown at checkout');
}

function sanitizeProductTitle(value) {
  return (value || '')
    .replace(/^buy\s+/i, '')
    .replace(/\s*(?:[|–—-]\s*)?ready[-\s]?to[-\s]?ship\b/gi, '')
    .replace(/\s*(?:[|–—-]\s*)?handcrafted indian bridal luxury\b/gi, '')
    .replace(/\bhandcrafted\s+/gi, '')
    .replace(/\s*(?:[|–—-]\s*)?luxemia(?:\.shop)?\s*$/gi, '')
    .replace(/\s*[|–—-]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const JEWELRY_PRODUCT_PATTERN = /\b(jewel|jewell|necklace|choker|earring|bangle|bracelet|ring|maang\s*tikka|anklet|kundan|polki)\b/i;

function isJewelryProduct(productType = '', title = '') {
  return JEWELRY_PRODUCT_PATTERN.test(`${productType} ${title}`);
}

const OCCASION_TAG_COPY = [
  ['wedding-lehenga', 'wedding celebrations'],
  ['bridal-lehenga', 'bridal celebrations'],
  ['wedding-guest-outfit', 'wedding-guest occasions'],
  ['reception-wear', 'wedding receptions'],
  ['festival-wear', 'festival celebrations'],
  ['festive-wear', 'festive celebrations'],
  ['diwali-outfit', 'Diwali celebrations'],
  ['eid-outfit', 'Eid celebrations'],
  ['party-wear', 'party wear'],
];

function textFromListing(value) {
  return normalizeWhitespace(
    sanitizeProductCopy(String(value || ''))
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
  );
}

function cleanVerifiedFact(value, maxLength = 120) {
  const cleaned = textFromListing(value)
    .replace(/^(?:premium|beautiful|elegant)\s+/i, '')
    .trim();
  if (!cleaned || /^(?:n\/?a|none|unknown|fabric|material|work)$/i.test(cleaned)) return undefined;
  return cleaned.length > maxLength ? undefined : cleaned;
}

const LISTING_FACT_FIELD_PATTERN = 'Style|Fabric|Material|Work|Embroidery|Embellishment|Detailing and Color|Detailing|Color|Care|Construction|Size and Fit|Stitching and Fit|Sizing|Included Pieces|Set Includes|Package Includes|Lehenga Silhouette|Blouse\\/Choli|Dupatta|Lining|Closure|Flair|Shipping|Returns?|FAQQ?';

function cleanStructuredListingFact(value, includedPieces = false) {
  // A single paragraph/list item may itself contain several labeled fields.
  // Included Pieces uses its own boundary list (its value may legitimately
  // contain other field names in prose), so Detailing and Color must be
  // named here too — the shared pattern above already has it, this branch
  // did not. Its length allowance matches the client's 180 characters.
  const fields = includedPieces ? 'Detailing and Color|Detailing|Color|Care|Construction|Size and Fit|Stitching and Fit|Sizing|Shipping|Returns?|FAQQ?' : LISTING_FACT_FIELD_PATTERN;
  const firstField = String(value || '').split(new RegExp(`(?:\\s+|;\\s*)(?:${fields})\\s*:`, 'i'))[0];
  return cleanVerifiedFact(firstField.replace(/;\s*$/, ''), includedPieces ? 180 : 120);
}

// Prefer Shopify's HTML boundaries to its flattened plain-text description.
// Only explicit labels are read; this does not approve or render the whole body.
function getHtmlListingFact(description, labels) {
  const source = String(description || '');
  const includedPieces = labels.some(label => /included|includes/i.test(label));
  const firstSentence = value => value.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] || value;
  const matchesLabel = (text) => labels.some(label =>
    textFromListing(text).replace(/\s*[:–-]\s*$/, '').toLowerCase() === label.toLowerCase());
  const headings = [...source.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index];
    if (!matchesLabel(heading[2])) continue;
    const section = source.slice(heading.index + heading[0].length, headings[index + 1]?.index ?? source.length);
    const items = [...section.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)];
    const value = items.length
      ? items.map(item => textFromListing(item[1])).join('; ')
      : textFromListing(section.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1] || section);
    return { matched: true, value: cleanStructuredListingFact(items.length ? value : firstSentence(value), includedPieces) };
  }
  const blocks = [...source.matchAll(/<(li|p)\b[^>]*>([\s\S]*?)<\/\1>/gi)];
  const componentGarment = /\b(?:blouse|choli|lehenga|skirt|dupatta|saree|fabric|top|kurta|kurti|kameez|pants?|palazzo|sharara|gharara|jacket|vest|tunic|necklace|earrings?|bangles?|bracelet|ring|tikka|purse|potli)\b/i;
  for (let index = 0; index < blocks.length; index += 1) {
    const block = blocks[index];
    const text = textFromListing(block[2]);
    const colon = text.indexOf(':');
    if (colon < 0 || !matchesLabel(text.slice(0, colon))) continue;
    const labeledValue = text.slice(colon + 1).trim();
    if (includedPieces && block[1].toLowerCase() === 'li') {
      // Mirror the client's bounded component-list handling: a labeled
      // first item may continue onto following component-only items.
      // Stop at any other labeled field or descriptive copy.
      const parts = [firstSentence(labeledValue).replace(/[.!?]\s*$/, '').trim()];
      let previousEnd = block.index + block[0].length;
      for (let nextIndex = index + 1; nextIndex < blocks.length; nextIndex += 1) {
        const next = blocks[nextIndex];
        if (next[1].toLowerCase() !== 'li') break;
        if (source.slice(previousEnd, next.index).trim() !== '') break;
        const nextText = textFromListing(next[2]).trim();
        // Known field labels (Fabric:, Color:, ...) end the list even when
        // the field name is also a garment/material word.
        if (/^(?:occasion|fabric|material|work|embroidery|embellishment|detailing(?:\s+and\s+color)?|color|care|construction|size and fit|stitching and fit|sizing|shipping|returns?|faq|set includes|included pieces|package includes|includes|included)\s*:/i.test(nextText)) break;
        const nextLabel = nextText.match(/^([A-Za-z][A-Za-z &/-]{0,40}):\s*(.*)$/);
        if (nextLabel && !componentGarment.test(nextLabel[1])) break;
        if (/[.!?]\s+\S/.test(nextText)) break;
        const part = nextText.replace(/[.!?]\s*$/, '').trim();
        if (!part || part.length > 120 || part.split(/\s+/).length > 6 || !componentGarment.test(part)
          || /\$|\b(?:available|optional|may|might|can|could|not|without|unless|except|separately|styling|shown|service|fee|price|charge|shipping|delivery|refund|tier)\b/i.test(part)) break;
        parts.push(part);
        previousEnd = next.index + next[0].length;
      }
      return {
        matched: true,
        value: cleanStructuredListingFact(
          parts.length > 1 ? parts.join('; ') : firstSentence(labeledValue),
          includedPieces,
        ),
      };
    }
    return { matched: true, value: cleanStructuredListingFact(firstSentence(labeledValue), includedPieces) };
  }
  return { matched: false };
}

function getLabeledListingFact(description, labels) {
  const source = String(description || '');
  const structured = getHtmlListingFact(source, labels);
  if (structured.matched) return structured.value;
  const labelPattern = labels
    .map((label) => label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

  // The Storefront API returns `description` as plain text and can flatten
  // Shopify list items. Prefer exact label boundaries rather than guessing
  // from a title or an image.
  const htmlMatch = source.match(new RegExp(`<strong>\\s*(?:${labelPattern})\\s*:\\s*<\\/strong>\\s*([^<.]{1,160})`, 'i'));
  const htmlFact = cleanVerifiedFact(htmlMatch?.[1]);
  if (htmlFact) return htmlFact;

  const plain = textFromListing(source);
  const nextFieldPattern = 'Style|Fabric|Material|Work|Embroidery|Embellishment|Detailing and Color|Detailing|Color|Care|Lehenga Silhouette|Blouse\\/Choli|Dupatta|Lining|Closure|Flair|Shipping|Returns?|FAQQ?';
  const plainMatch = plain.match(new RegExp(`(?:^|\\s)(?:${labelPattern})\\s*:\\s*(.{1,160}?)(?=\\s+(?:${nextFieldPattern})\\s*:|[.!?]|$)`, 'i'));
  return cleanVerifiedFact(plainMatch?.[1]);
}

function inferIncludedPiecesFromTitle(productTitle = '', tags = []) {
  const title = String(productTitle || '').replace(/\s+/g, ' ').trim();
  if (!title) return undefined;

  const normalizedTags = (tags || []).map((tag) => String(tag).trim().toLowerCase());
  const hasThreePieceEvidence = /\b(?:three|3)[-\s]?piece\b/i.test(title)
    || normalizedTags.some((tag) => /^(?:three|3)[-\s]?piece(?:\s+suit|\s+set)?$/.test(tag));
  const hasDupatta = /\bwith\b[^|,;]{0,48}\bdupatta\b/i.test(title);

  if (hasThreePieceEvidence && hasDupatta && /\bpalazzo\b/i.test(title)) return 'Tunic, palazzo pants, and dupatta';
  if (hasThreePieceEvidence && hasDupatta && /\bsharara\b/i.test(title)) return 'Tunic, sharara pants, and dupatta';
  if (hasThreePieceEvidence && hasDupatta && /\bgharara\b/i.test(title)) return 'Tunic, gharara pants, and dupatta';
  if (hasDupatta && /\bsalwar\s+kameez\b/i.test(title)) return 'Kameez, salwar pants, and dupatta';
  if (hasThreePieceEvidence && hasDupatta && /\b(?:salwar\s+)?suit\b/i.test(title)) return 'Tunic, pants, and dupatta';
  if (hasDupatta && /\blehenga\s+choli\b/i.test(title)) return 'Lehenga, choli, and dupatta';
  if (hasDupatta && /\blehenga\b/i.test(title)) return 'Lehenga and dupatta';
  if (/\bsaree\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bblouse\s+(?:piece|fabric|material)\b/i.test(title)) return 'Saree and blouse fabric';
  if (/\bsherwani\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bstole\b/i.test(title)) return 'Sherwani and stole';
  if (/\bkurta\s+(?:pajama|pyjama)\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bvest\b/i.test(title)) return 'Kurta, pajama pants, and vest';
  if (/\bkurta\s+(?:pajama|pyjama)\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bjacket\b/i.test(title)) return 'Kurta, pajama pants, and jacket';
  return undefined;
}

function getExplicitIncludedPieces(product) {
  const fromTag = (product?.tags || []).find((tag) => /^(?:included|included pieces|pieces|set includes|package includes):/i.test(String(tag)));
  if (fromTag) {
    const parsed = String(fromTag).replace(/^[^:]+:\s*/, '');
    return cleanVerifiedFact(parsed, 180);
  }

  const structured = getHtmlListingFact(product?.descriptionHtml, ['Included Pieces', 'Set Includes', 'Package Includes', 'Includes', 'Included']);
  if (structured.matched) {
    const parsed = structured.value;
    if (!parsed || /\$|\b(?:approved|price|pricing|fee|charge|service|shipping|delivery|return|refund|tier)\b/i.test(parsed)) return undefined;
    return /\b(?:blouse|choli|lehenga|skirt|dupatta|saree|fabric|top|kurta|kameez|pants?|palazzo|sharara|gharara|jacket|vest|tunic|necklace|earrings?|bangles?|bracelet|ring|tikka|purse|potli)\b/i.test(parsed) ? parsed : undefined;
  }

  const listingText = textFromListing(product?.description);
  if (/\bblouse material included\b/i.test(listingText)) return 'blouse material';
  const explicit = listingText.match(/\b(?:(?:included pieces|set includes|package includes|includes)\s*[:\-]?|included\s*:)\s*(.{1,180}?)(?=\s+(?:Occasion|Fabric|Material|Work|Detailing and Color|Detailing|Color|Care|Sizing|Shipping|Returns?|FAQQ?)\s*:|[.!?]|$)/i);
  const titleBackedPieces = inferIncludedPiecesFromTitle(product?.title, product?.tags || []);
  if (titleBackedPieces) return titleBackedPieces;
  const parsed = cleanVerifiedFact(explicit?.[1], 180);
  if (!parsed) return undefined;

  // "Includes" also appears in tailoring/pricing prose (for example,
  // "includes the approved $10 stitching tier"). Only expose the value as a
  // product component when it names an actual garment/accessory and contains
  // no commercial-service language.
  if (/\$|\b(?:approved|price|pricing|fee|charge|service|shipping|delivery|return|refund|tier)\b/i.test(parsed)) {
    return titleBackedPieces;
  }
  if (!/\b(?:blouse|choli|lehenga|skirt|dupatta|saree|fabric|top|kurta|kameez|pants?|palazzo|sharara|gharara|jacket|vest|tunic|necklace|earrings?|bangles?|bracelet|ring|tikka|purse|potli)\b/i.test(parsed)) {
    return titleBackedPieces;
  }
  return parsed;
}

function getVerifiedOccasion(product) {
  const tags = new Set((product?.tags || []).map((tag) => String(tag).trim().toLowerCase()));
  const matched = OCCASION_TAG_COPY.find(([tag]) => tags.has(tag));
  return matched?.[1];
}

function getListedProductAttributes(product) {
  const jewelry = isJewelryProduct(product?.productType, product?.title);
  const listingText = `${product?.title || ''} ${product?.description || ''}`.toLowerCase();
  const optionValue = (...names) => product?.options
    ?.find(option => names.includes((option.name || '').toLowerCase()))
    ?.values?.[0];
  const rawColor = optionValue('color');
  const rawMaterial = getCatalogMaterial(product);
  const prefixedTagValue = (...prefixes) => {
    const matchedTag = (product?.tags || []).find((tag) => {
      const normalizedTag = String(tag).toLowerCase();
      return prefixes.some((prefix) => normalizedTag.startsWith(`${prefix}:`));
    });
    return matchedTag ? String(matchedTag).slice(String(matchedTag).indexOf(':') + 1).trim() : undefined;
  };
  const taggedColor = prefixedTagValue('color');
  const taggedMaterial = prefixedTagValue('fabric', 'material');
  const taggedWork = prefixedTagValue('work', 'embroidery', 'embellishment');
  const listedMaterial = getLabeledListingFact(product?.descriptionHtml || product?.description, ['Fabric', 'Material']);
  const listedWork = getLabeledListingFact(product?.descriptionHtml || product?.description, ['Work', 'Embroidery', 'Embellishment']);
  const sizeValues = getActualProductSizeValues(product?.options || []);
  const includedPiecePrefixes = [
    'included:',
    'included pieces:',
    'pieces:',
    'set includes:',
    'package includes:',
  ];
  const includedPiecesTag = (product?.tags || []).find(tag =>
    includedPiecePrefixes.some(prefix => String(tag).toLowerCase().startsWith(prefix))
  );
  const includedPiecesPrefix = includedPiecesTag
    ? includedPiecePrefixes.find(prefix => String(includedPiecesTag).toLowerCase().startsWith(prefix))
    : null;
  const rawComponents = product?.includedComponentsMetafield?.value;
  let metafieldComponents = '';
  if (rawComponents) {
    try {
      const parsed = JSON.parse(rawComponents);
      if (Array.isArray(parsed)) metafieldComponents = parsed.filter(value => typeof value === 'string' && value.trim()).join(', ');
    } catch { /* Invalid metafields are not evidence of included pieces. */ }
  }
  const includedPieces = metafieldComponents || (includedPiecesTag && includedPiecesPrefix
    ? String(includedPiecesTag).slice(includedPiecesPrefix.length).trim()
    : getExplicitIncludedPieces(product));
  return {
    jewelry,
    color: (rawColor || taggedColor) && (!jewelry || listingText.includes((rawColor || taggedColor).toLowerCase()))
      ? (rawColor || taggedColor)
      : undefined,
    material: (rawMaterial || taggedMaterial || listedMaterial) && (!jewelry || listingText.includes((rawMaterial || taggedMaterial || listedMaterial).toLowerCase()))
      ? cleanVerifiedFact(rawMaterial || taggedMaterial || listedMaterial)
      : undefined,
    work: !jewelry ? cleanVerifiedFact(taggedWork || listedWork) : undefined,
    occasion: !jewelry ? getVerifiedOccasion(product) : undefined,
    sizes: jewelry ? [] : sizeValues,
    includedPieces: cleanVerifiedFact(includedPieces, 180),
  };
}

function getVerifiedPrimaryStyleReference(product) {
  const skus = [...new Set(
    (product?.variants?.edges || [])
      .map((edge) => String(edge?.node?.sku || '').trim())
      .filter(Boolean),
  )];
  if (skus.length === 0) return '';
  if (skus.length === 1) return skus[0].slice(0, 80);

  let commonPrefix = skus[0];
  for (const sku of skus.slice(1)) {
    let index = 0;
    const max = Math.min(commonPrefix.length, sku.length);
    while (index < max && commonPrefix[index] === sku[index]) index += 1;
    commonPrefix = commonPrefix.slice(0, index);
    if (!commonPrefix) break;
  }

  const styleReference = commonPrefix.replace(/[\s._/-]+$/g, '').trim();
  const referenceIsProductSpecific = styleReference.length >= 6 || /\d/.test(styleReference);
  return (referenceIsProductSpecific ? styleReference : skus[0]).slice(0, 80);
}

function buildVerifiedProductCopy(product) {
  if (!product) return '';

  const styleReference = getVerifiedPrimaryStyleReference(product);
  const styleReferenceCopy = styleReference ? `Style reference: ${styleReference}.` : '';

  if (CUSTOMIZABLE_PRODUCTS_BY_HANDLE.has(product.handle)) {
    const matched = CUSTOMIZABLE_PRODUCTS_BY_HANDLE.get(product.handle);
    return normalizeWhitespace(
      `${getCustomProductDescription(matched.title)} ${styleReferenceCopy} Checkout accepts addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.`,
    );
  }

  const sourceVerifiedDescription = hasReviewedProductCopy(product.tags, product.id)
    ? textFromListing(sanitizeProductCopy(product.descriptionHtml || product.description))
    : '';
  if (sourceVerifiedDescription.length >= 80) {
    return normalizeWhitespace(
      `${styleReferenceCopy} ${sourceVerifiedDescription} Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.`,
    );
  }

  const title = sanitizeProductTitle(product.title || product.handle || 'Indian ethnic wear');
  const attributes = getListedProductAttributes(product);
  const parts = [`${title}.`];

  if (styleReferenceCopy) parts.push(styleReferenceCopy);

  if (product.productType) parts.push(`Category: ${product.productType}.`);
  if (attributes.color) parts.push(`Color: ${attributes.color}.`);
  if (attributes.material) parts.push(`Material: ${attributes.material}.`);
  if (attributes.work) parts.push(`Work: ${attributes.work}.`);
  if (attributes.includedPieces) parts.push(`Includes: ${attributes.includedPieces}.`);
  if (attributes.occasion) parts.push(`Suitable for: ${attributes.occasion}.`);
  if (attributes.sizes.length > 0) {
    parts.push(`Available options: ${attributes.sizes.join(', ')}.`);
  }
  parts.push(
    'Review the product images and available options for the exact pieces, measurements, and current availability.',
    'Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.'
  );

  return normalizeWhitespace(parts.join(' '));
}

function getProductCategoryInfo(productType = '', title = '') {
  const type = productType.toLowerCase();
  if (isJewelryProduct(productType, title)) {
    return {
      schemaCategory: /necklace|choker/i.test(`${productType} ${title}`)
        ? 'Apparel & Accessories > Jewelry > Necklaces'
        : 'Apparel & Accessories > Jewelry',
      link: '/jewelry',
      label: 'All Jewelry',
    };
  }
  if (type.includes('lehenga')) return { schemaCategory: productType || 'Lehenga', link: '/lehengas', label: 'All Lehengas' };
  if (type.includes('saree') || type.includes('sari')) return { schemaCategory: productType || 'Saree', link: '/sarees', label: 'All Sarees' };
  if (type.includes('suit') || type.includes('kameez') || type.includes('palazzo') || type.includes('sharara') || type.includes('anarkali') || type.includes('patiala')) {
    return { schemaCategory: productType || 'Indian Suit', link: '/suits', label: 'All Suits' };
  }
  if (type.includes('sherwani') || type.includes('kurta') || type.includes('menswear')) {
    return { schemaCategory: productType || 'Menswear', link: '/menswear', label: 'All Menswear' };
  }
  return { schemaCategory: productType || 'Clothing > Traditional & Ethnic Wear', link: '/collections', label: 'All Collections' };
}

function truncateAtWord(value, maxLength) {
  if (value.length <= maxLength) return value;

  const available = Math.max(1, maxLength - 1);
  const candidate = value.slice(0, available + 1);
  const lastSpace = candidate.lastIndexOf(' ');
  const truncated = (lastSpace > 0
    ? candidate.slice(0, lastSpace)
    : value.slice(0, available))
    .replace(/\s+(?:&|and|an|a|or|of|for|the|with|in|on|at|to)$/i, '')
    .replace(/[|,:;\-/]+$/, '');

  return truncated.trimEnd();
}

// Use the same limits, brand normalization and word boundaries as the client.
const { clampTitle, clampDescription } = await loadTsModule('src/lib/meta/clamp.ts');
// Visible FAQ copy shared with the SPA pages; the same arrays feed the HTML and FAQPage JSON-LD.
const { SIZING_DELIVERY_RETURNS_FAQS } = await loadTsModule('src/config/sizingDeliveryReturnsFaq.ts');
const { shopTheLookHtml } = await loadTsModule('src/data/sizingCalloutCopy.ts', true);
const SHOP_THE_LOOK_BLOG_SLUGS = new Set(['indian-to-us-clothing-size-conversion-guide', 'indian-wedding-terms-glossary-50-events-rituals-roles']);
const { WEDDING_GUEST_FAQS } = await loadTsModule('src/config/weddingGuestFaqs.ts');
const { USA_LANDING_FAQS } = await loadTsModule('src/config/usaLandingFaqs.ts');
const { CATEGORY_CONFIGS } = await loadTsModule('src/config/categoryConfig.tsx');

// Clean supplier-title artifacts for display and SEO:
// 1. Recover titles stored pre-truncated (trailing "…"/"...") by preferring
//    the full product title when it is longer.
// 2. Strip stale price suffixes ("- $146", "- $162 - $162").
// 3. Strip dangling trailing conjunctions/prepositions ("... Blouse And",
//    "... On The") left by supplier feed truncation.
function cleanProductDisplayTitle(raw, fallback) {
  let t = normalizeWhitespace(raw || '');
  if (!t) return t;
  const brandSplit = t.match(/^(.*?)\s*\|\s*(LuxeMia)$/i);
  let base = brandSplit ? brandSplit[1] : t;
  const suffix = brandSplit ? ` | ${brandSplit[2]}` : '';
  if (/…$|\.\.\.$/.test(base) && fallback) {
    const fb = normalizeWhitespace(fallback);
    if (!/…$|\.\.\.$/.test(fb)) base = fb;
  }
  base = base.replace(/\s*[-–—]\s*\$\d+(?:\.\d{1,2})?(?:\s*[-–—]\s*\$\d+(?:\.\d{1,2})?)*\s*$/g, '').trim();
  for (let i = 0; i < 3; i += 1) {
    const s = base.replace(/\s+(?:and|with|for|the|a|an|in|on|of|&)\s*$/i, '').trim();
    if (s === base) break;
    base = s;
  }
  return base + suffix;
}

function disambiguateDuplicateProductRouteTitles(routes) {
  const productRoutes = routes.filter((route) => route.path.startsWith('/product/') && route.product);
  const groups = new Map();

  for (const route of productRoutes) {
    const finalTitle = clampTitle(route.title, undefined, Infinity).toLowerCase();
    const group = groups.get(finalTitle) || [];
    group.push(route);
    groups.set(finalTitle, group);
  }

  let disambiguatedCount = 0;
  for (const [finalTitle, group] of groups) {
    if (group.length < 2) continue;

    // Use only descriptive catalog words; supplier references are not search keywords.
    const unresolved = group;
    if (unresolved.length > 1) {
      // Fallback disambiguation without style references: differentiate each
      // member's title with words unique to its own full H1 (e.g. "Tissue
      // Silk" vs "Chinon Silk"). Titles must stay unique per product or the
      // prerender coverage validator (and Google) treats them as duplicates.
      const stop = new Set([
        'with', 'and', 'for', 'the', 'a', 'an', 'of', 'in', 'on', 'to', 'by',
        'work', 'embroidery', 'embroidered', 'wear', 'readymade', 'ready',
        'made', 'piece', 'set', 'sizes', 'size', 'free', 'style', 'latest',
        'design', 'new', 'beautiful', 'gorgeous', 'stunning',
      ]);
      const h1Words = (route) =>
        normalizeWhitespace(route.h1 || '')
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, ' ')
          .split(/\s+/)
          .filter(Boolean);
      const wordSets = new Map(unresolved.map((route) => [route, new Set(h1Words(route))]));
      let fallbackCount = 0;
      for (const route of unresolved) {
        const others = unresolved.filter((other) => other !== route);
        const otherWords = new Set(others.flatMap((other) => [...wordSets.get(other)]));
        const distinctive = h1Words(route)
          .filter((word) => !stop.has(word) && !/\d/.test(word) && !otherWords.has(word))
          .slice(0, 3);
        let differentiator = distinctive.join(' ');
        // Identical verified details may share a title. Do not invent a name or add a catalog code.
        if (!differentiator) continue;
        if (differentiator.length > 24) differentiator = differentiator.slice(0, 24).trim();
        // Build inside clampTitle's 58-character budget so the differentiator
        // survives the render-time clamp untouched.
        const brandPos = route.title.lastIndexOf('| LuxeMia');
        const base = brandPos >= 0 ? route.title.slice(0, brandPos).trim() : route.title.trim();
        const suffix = ' | LuxeMia';
        const diffText = ` — ${differentiator}`;
        const baseText = base;
        route.title = `${baseText}${diffText}${suffix}`;
        fallbackCount += 1;
      }
      if (fallbackCount > 0) {
        disambiguatedCount += fallbackCount;
      } else {
        console.warn(
          `[prerender] Unresolved duplicate product title '${finalTitle}' shares a missing or repeated style reference: ${unresolved.map((route) => route.path).join(', ')}`,
        );
      }
    }
  }

  if (disambiguatedCount > 0) {
    console.log(`[prerender] Disambiguated ${disambiguatedCount} duplicate product title(s) with descriptive catalog words`);
  }
}

// ─── Shopify Storefront API (build-time product fetch) ──────────────────────
// Pulls live product data so prerendered HTML emits valid Product schema with
// image, description, offers.price, etc. — required by Google Merchant
// Listings / Rich Results validation.
const SHOPIFY_STOREFRONT_URL = 'https://lovable-project-zlh0w.myshopify.com/api/2025-10/graphql.json';
const SHOPIFY_STOREFRONT_TOKEN = process.env.SHOPIFY_STOREFRONT_TOKEN || '';
if (!SHOPIFY_STOREFRONT_TOKEN) {
  console.warn('[prerender] SHOPIFY_STOREFRONT_TOKEN is not set; fresh product prerendering will fail.');
}


const ALL_PRODUCTS_QUERY = `
query GetAllProducts($first: Int!, $after: String) {
  products(
    first: $first
    after: $after
    sortKey: CREATED_AT
    reverse: true
  ) {
    pageInfo {
      hasNextPage
      endCursor
    }
    edges {
      node {
        id
        title
        createdAt
        publishedAt
        description
        descriptionHtml
        media(first: 20) { edges { node { id mediaContentType alt previewImage { url altText } ... on Video { sources { url mimeType format width height } } } } }
        handle
        vendor
        productType
        tags
        availableForSale
        fabricMetafield: metafield(namespace: "custom", key: "fabric") {
          value
        }
        materialMetafield: metafield(namespace: "custom", key: "material") {
          value
        }
        includedComponentsMetafield: metafield(namespace: "custom", key: "included_components") { value }
        careInstructionsMetafield: metafield(namespace: "custom", key: "care_instructions") { value }
        seo {
          title
          description
        }
        priceRange {
          minVariantPrice {
            amount
            currencyCode
          }
        }
        compareAtPriceRange {
          maxVariantPrice {
            amount
            currencyCode
          }
        }
        images(first: 20) {
          edges {
            node {
              url
              altText
            }
          }
        }
        variants(first: 100) {
          edges {
            node {
              id
              title
              sku
              barcode
              price {
                amount
                currencyCode
              }
              compareAtPrice {
                amount
                currencyCode
              }
              availableForSale
              image {
                url
                altText
              }
              selectedOptions {
                name
                value
              }
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
        options {
          name
          values
        }
      }
    }
  }
}
`;

/**
 * Build a responsive srcset for a Shopify CDN image.
 *
 * `forceJpegForGmc` pins width=1500 because Google Merchant Center and
 * schema.org consume those URLs and require a large, stable JPEG. That is
 * correct for structured data but wrong for visible markup: the prerendered
 * grid cards render at 400-600 CSS px, so every card was downloading a
 * 1500px asset (~275 KB) to paint a 400px image (~64 KB).
 *
 * This helper is display-only. It never touches the schema/feed URLs.
 * Returns null for non-Shopify hosts so callers fall back to a plain src.
 */
function buildResponsiveImageAttrs(url, widths, sizes) {
  if (!url) return null;
  if (!url.includes('cdn.shopify.com') && !url.includes('myshopify.com')) return null;
  const clean = url.replace(/[&?]format=\w+/g, '').replace(/[&?]width=\d+/g, '');
  const sep = clean.includes('?') ? '&' : '?';
  const at = (w) => `${clean}${sep}format=jpg&width=${w}`;
  const srcset = widths.map((w) => `${at(w)} ${w}w`).join(', ');
  return { src: at(widths[widths.length - 1]), srcset, sizes };
}

function forceJpegForGmc(url) {
  if (!url) return url;
  const shopifyWebp = url.match(
    /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0746\/4707\/7035\/files\/([A-Za-z0-9][A-Za-z0-9._-]{0,200})\.webp(?:\?(.*))?$/i
  );
  if (shopifyWebp && !shopifyWebp[1].includes('..')) {
    const versionMatch = (shopifyWebp[2] || '').match(/(?:^|&)v=(\d{1,15})(?:&|$)/);
    const versionSuffix = versionMatch ? `?v=${versionMatch[1]}` : '';
    return `${SITE_URL}/gmc-images/${shopifyWebp[1]}.jpg${versionSuffix}`;
  }
  if (url.includes('cdn.shopify.com') || url.includes('myshopify.com')) {
    const clean = url.replace(/[&?]format=\w+/g, '');
    const sep = clean.includes('?') ? '&' : '?';
    return `${clean}${sep}format=jpg&width=1500`;
  }
  if (url.includes('kesimg.b-cdn.net')) {
    const clean = url.replace(/[&?]format=\w+/g, '');
    const sep = clean.includes('?') ? '&' : '?';
    return `${clean}${sep}format=jpg`;
  }
  if (!url.match(/\.(jpg|jpeg|png|gif)(\?|$)/i) && !url.includes('format=')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}format=jpg`;
  }
  return url;
}

async function fetchAllShopifyProducts() {
  const products = await fetchCompleteStorefrontCatalog({
    url: SHOPIFY_STOREFRONT_URL,
    token: SHOPIFY_STOREFRONT_TOKEN,
    query: ALL_PRODUCTS_QUERY,
    pageSize: 100,
    variantQuery: productVariantsPageQuery(),
    completeVariants: true,
    fetchImpl: fetch,
  });
  const map = new Map(products
    .filter(product => !HIDDEN_BILLING_PRODUCT_HANDLES.has(product.handle))
    .map(product => [product.handle, applyCustomizableProductDetails(product)]));
  console.log(`[prerender] Loaded ${map.size} products from a complete Shopify Storefront response`);
  return map;
}

// ─── Collection page product injection ───────────────────────────────────────
// Mirrors the client-side filtering logic in src/hooks/useShopifyProducts.ts.
// Kept in sync manually — the prerender script runs in Node and cannot import
// the browser hook. If you add a productType to CATEGORY_PRODUCT_TYPES here,
// also add it to src/hooks/useShopifyProducts.ts (and vice versa).
const CATEGORY_PRODUCT_TYPES = {
  suits: ['Pakistani Suit', 'Salwar Suit', 'Sharara', 'Anarkali', 'Plazzo Suit', 'Palazzo Suit', 'Pakistani Readymade Suit', 'Salwar Kameez', 'Sharara Suit', 'Wedding Suit', 'Designer Suit', 'Gharara Suit', 'Anarkali Suit', 'Gown', 'Salwar', 'Kurti', 'Kurti Set', 'Palazzo', 'Readymade Suit', 'Churidar Suit', 'Patiala Suit', 'Straight Suit', 'Suit'],
  sarees: ['Saree', 'Ready-to-Wear Saree', 'Wedding Saree', 'Sarees', 'Silk Saree', 'Banarasi Saree', 'Cotton Saree', 'Georgette Saree', 'Bridal Saree', 'Designer Saree', 'Fancy Saree', 'Party Wear Saree', 'Kanjivaram Saree', 'Kanchipuram Saree', 'Tissue Saree', 'Net Saree', 'Sari'],
  lehengas: ['Lehenga', 'Lehenga Choli', 'Bridal Lehenga Choli', 'Lehnga', 'Lehnga Choli', 'Bridal Lehnga', 'Bridal Lehnga Choli', 'Lehenga Set', 'Lehenga Choli Set', 'Bridal Lehenga', 'Party Wear Lehenga', 'Wedding Lehenga', 'Designer Lehenga', 'Fancy Lehenga'],
  menswear: ["Men's Ethnic Wear", 'Kurta Pajama', 'Sherwani', "Men's Indian Wear", 'Modi Jacket Kurta Pajama', 'Menswear', "Men's Suit", 'Kurta Set', 'Kurta', 'Dhoti Kurta', 'Nehru Jacket Set'],
  indowestern: ['Indo Western', 'Indo-Western', 'Fusion Wear', 'Fusion', 'Indo Western Dress', 'Indo-Western Set', 'Jumpsuit', 'Cape Set', 'Coord Set', 'Co-Ords', 'Co-ord Set', 'Indo-Western Dress'],
  jewelry: ['Kundan Necklace Set', 'Kundan Jewelry', 'Bridal Jewelry', 'Necklace Set', 'Kundan', 'Polki', 'Uncut Polki', 'Jewelry', 'Jewelry Set', 'Jewellery Set', 'Kundan Set', 'Polki Set', 'Bridal Set', 'Full Bridal Set', 'Kundan Bridal Set', 'Kundan Necklace', 'Choker Necklace', 'Necklace', 'Earrings', 'Bangles', 'Maang Tikka', 'Bridal Jewelry Set', 'Kundan Earrings', 'Kundan Bangles'],
  kids: ['Girls Ethnic Set', 'Kids Salwar Set', 'Kids Lehenga', 'Girls Salwar Suit', 'Kids Ethnic Wear', 'Girls Lehenga Set'],
};

const MENSWEAR_KEYWORDS_REGEX = /\b(sherwani|kurta\s?pajama|kurta\s?set|jodhpuri|modi\s?jacket|nehru\s?jacket|groom|menswear|men's|dhoti|bandi|pathani|achkan|angarakha|men\s?suit|men\s?kurta|men\s?shirt|men\s?trouser|men\s?jacket|\bmale\b|for\s?men|\bboys\b)\b/i;
const MENSWEAR_TAGS_EXACT = new Set(['mens', "men's", 'groom', 'groomsmen', 'groomsman', 'boys', 'male', 'menswear', 'indian-menswear', 'men', 'man', 'gender:male', 'gender:men']);
const EXCLUDED_TITLE_KEYWORDS = /\b(turban|sunglasses?)\b/i;
const SAREE_TITLE_KEYWORDS = /\b(saree|sari)\b/i;
const STANDALONE_BLOUSE_TITLE_KEYWORDS = /\b(blouse|choli)\b/i;
const OBSOLETE_POLICY_TAG_PATTERN = /\b(canada|australia)\b|\b(worldwide|international|global)\s+(shipping|delivery)\b|\bfree\s+(worldwide\s+)?shipping\b|\bshipping\b.{0,30}(\$|usd|over|above|below|under)/i;
// Keep crawler and shopper collection inventories aligned. The storefront
// disabled the April-batch cutoff on 2026-07-10, so the prerender must not
// silently discard products that the hydrated commercial landing displays.
const HIDE_OLD_PRODUCTS = false;
const HIDE_PRODUCTS_BEFORE_DATE = new Date('2026-04-09T00:00:00Z');

function isOldBatchProduct(p) {
  if (!HIDE_OLD_PRODUCTS) return false;
  const createdAt = p.createdAt;
  if (!createdAt) return false;
  return new Date(createdAt) < HIDE_PRODUCTS_BEFORE_DATE;
}

function isMenswearProduct(p) {
  const pt = (p.productType ?? '').toLowerCase();
  const title = (p.title ?? '').toLowerCase();
  const tags = (p.tags ?? []).map(t => t.toLowerCase());
  const menswearTypes = CATEGORY_PRODUCT_TYPES.menswear.map(t => t.toLowerCase());
  if (menswearTypes.some(t => pt === t || pt.includes(t))) return true;
  if (/\bmen\b/.test(pt) || /\bmen's\b/.test(pt) || /\bmenswear\b/.test(pt) || /\bmale\b/.test(pt)) return true;
  if (MENSWEAR_KEYWORDS_REGEX.test(title)) return true;
  if (tags.some(t => MENSWEAR_TAGS_EXACT.has(t) || MENSWEAR_TAGS_EXACT.has(t.replace(/wear$/, '')))) return true;
  return false;
}

function isStandaloneBlouseProduct(product) {
  const title = product?.title ?? '';
  return STANDALONE_BLOUSE_TITLE_KEYWORDS.test(title) && !SAREE_TITLE_KEYWORDS.test(title);
}

function getCrawlerSafeTags(tags) {
  return (tags ?? []).filter(tag => !OBSOLETE_POLICY_TAG_PATTERN.test(String(tag)));
}

const getDisplayCategory = getCatalogDisplayCategory;

// Server-side mirror of filterByCategory() from useShopifyProducts.ts.
// Returns up to MAX_COLLECTION_PRODUCTS for the prerendered HTML payload.
const MAX_COLLECTION_PRODUCTS = 50;
let applyCommercialLandingSubcategory = null;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesOccasionProduct(product, occasion) {
  const signals = OCCASION_SIGNALS[occasion];
  if (!signals || product.availableForSale === false) return false;

  const searchableValues = [
    product.title || '',
    product.productType || '',
    ...(product.tags || []),
  ].map((value) => String(value).toLowerCase());

  return signals.some((signal) => {
    const pattern = new RegExp(`\\b${escapeRegex(String(signal).toLowerCase())}\\b`, 'i');
    return searchableValues.some((value) => pattern.test(value));
  });
}

function filterProductsForCategory(allProducts, category, newestFirst = false, maxProducts = MAX_COLLECTION_PRODUCTS) {
  if (category === 'ready-to-ship') {
    return allProducts
      .filter((product) => product.availableForSale !== false)
      .filter((product) => !isMadeToOrderProduct(product))
      .slice(0, MAX_COLLECTION_PRODUCTS);
  }
  if (category === 'customizable') {
    return allProducts
      .filter((product) => product.availableForSale !== false)
      .filter((product) => isMadeToOrderProduct(product))
      .slice(0, maxProducts);
  }

  if (category.startsWith('occasion:')) {
    const occasion = category.slice('occasion:'.length);
    return allProducts
      .filter((product) => !EXCLUDED_TITLE_KEYWORDS.test(product.title ?? ''))
      .filter((product) => matchesOccasionProduct(product, occasion))
      .slice(0, maxProducts);
  }

  if (category.startsWith('collection:')) {
    const handle = category.slice('collection:'.length);
    if (handle === 'organza-lehengas' || handle === 'mirror-work-lehengas') {
      return filterReviewedLehengaProducts(handle, allProducts)
        .filter(product => !EXCLUDED_TITLE_KEYWORDS.test(product.title ?? ''))
        .slice(0, maxProducts);
    }
    const tagsFor = (product) => new Set((product.tags ?? []).map((tag) => tag.toLowerCase().trim()));
    const matches = allProducts.filter((product) => {
      if (EXCLUDED_TITLE_KEYWORDS.test(product.title ?? '')) return false;
      const productType = (product.productType ?? '').toLowerCase();
      const title = (product.title ?? '').toLowerCase();
      const tags = tagsFor(product);

      if (handle === 'banarasi-sarees') {
        return productType === 'saree' && tags.has('collection:banarasi-sarees') && product.availableForSale !== false;
      }
      if (handle === 'ready-to-wear-palazzo-suits') {
        return ['gid://shopify/Product/9095467860139', 'gid://shopify/Product/9095467663531', 'gid://shopify/Product/9095467106475', 'gid://shopify/Product/9095468056747', 'gid://shopify/Product/9095465337003'].includes(product.id) && product.availableForSale !== false;
      }
      if (handle === 'silk-sarees') {
        return productType.includes('saree') && title.includes('silk') && !isStandaloneBlouseProduct(product);
      }
      if (handle === 'kanchipuram-sarees') {
        return ['kanchipuram', 'kanjivaram', 'kanjeevaram'].some((tag) => tags.has(tag));
      }
      if (handle === 'manthrakodi-sarees') {
        return ['manthrakodi', 'manthrokodi', 'kerala-christian-bridal-saree'].some((tag) => tags.has(tag));
      }
      if (handle === 'bridal-party-outfits') {
        // Catalog role tags are shared by many bridal, guest, and jewelry
        // products, so require an explicit attendant role in the title.
        return /\b(bridesmaids?|maid of hono(?:u)?r|matron of hono(?:u)?r)\b/i.test(product.title ?? '');
      }
      if (handle === 'bollywood-inspired-indian-outfits') {
        return tags.has('bollywood inspired');
      }
      return false;
    });

    return matches.slice(0, maxProducts);
  }

  // Global exclusions: old batch + banned titles
  const allowed = allProducts.filter(p => {
    if (isOldBatchProduct(p)) return false;
    if (EXCLUDED_TITLE_KEYWORDS.test(p.title ?? '')) return false;
    return true;
  });

  if (newestFirst) return selectLatestArrivalsAcrossCategories(allowed, Date.now(), maxProducts, NEW_ARRIVALS_PER_CATEGORY);

  if (category === 'all') return allowed.slice(0, maxProducts);

  if (category === 'blouses' || category === 'couple-outfits') {
    return allowed.filter(p => getPrimaryCategory(p) === category).slice(0, maxProducts);
  }

  if (Object.prototype.hasOwnProperty.call(CATEGORY_PRODUCT_TYPES, category) && allowed.every(p => getPrimaryCategory(p))) {
    return allowed.filter(p => getPrimaryCategory(p) === category).slice(0, maxProducts);
  }

  const types = CATEGORY_PRODUCT_TYPES[category];
  if (!types) return allowed.slice(0, maxProducts);

  // Menswear: include only men's products, exclude women's wear
  if (category === 'menswear') {
    const womensKeywords = /\b(saree|sari|lehenga|lehenga|anarkali|salwar|palazzo|plazzo|sharara|gharara|gown|dupatta|blouse|petticoat|choli|women|women's|female|ladies|bridal|pakistani suit)\b/i;
    return allowed.filter(p => {
      if (!isMenswearProduct(p)) return false;
      if (EXCLUDED_TITLE_KEYWORDS.test(p.title ?? '')) return false;
      const title = (p.title ?? '').toLowerCase();
      const tags = (p.tags ?? []).map(t => t.toLowerCase());
      if (womensKeywords.test(title)) return false;
      if (tags.some(t => t === 'women' || t === 'womens' || t === 'female' || t === 'ladies' || t === 'gender:female' || t === 'gender:women')) return false;
      return true;
    }).slice(0, maxProducts);
  }

  // Women's categories: exclude menswear first
  const filtered = allowed.filter(p => !isMenswearProduct(p));

  if (category === 'indowestern') {
    // Sharara/anarkali/palazzo suits belong to /suits — the fallback list must
    // match useShopifyProducts.ts and not re-admit them by product type.
    const womensFusionTypes = types.map(t => t.toLowerCase());
    return filtered.filter(p => {
      const pt = (p.productType ?? '').toLowerCase();
      const tags = (p.tags ?? []).map(t => t.toLowerCase());
      return womensFusionTypes.some(t => pt.includes(t)) ||
        tags.some(t => t.includes('indo') || t.includes('fusion') || t === 'contemporary' || t === 'western');
    }).slice(0, maxProducts);
  }

  if (category === 'suits') {
    const suitTags = ['salwar kameez', 'salwar-kameez', 'sharara suit', 'plazzo suit', 'pakistani suit',
      'anarkali suit', 'gharara suit', 'designer suit', 'wedding suit', 'boutique salwar suit'];
    const womensIndicators = /salwar|kameez|anarkali|sharara|palazzo|plazzo|gharara|pakistani|lehenga|dupatta|churidar|women|ladies|female/i;
    return filtered.filter(p => {
      const pt = (p.productType ?? '').toLowerCase();
      const tags = (p.tags ?? []).map(t => t.toLowerCase());
      const title = (p.title ?? '').toLowerCase();
      if (tags.some(t => t === 'men' || t === 'mens' || t === 'male' || t === 'boys' || t === 'menswear' || t === 'groom')) return false;
      if (title.includes('sherwani') || title.includes('kurta pajama') || title.includes('for men')) return false;
      if (types.some(t => t.toLowerCase() === pt)) {
        if (pt === 'wedding suit' || pt === 'designer suit' || pt === 'suit') {
          if (!womensIndicators.test(title) && !womensIndicators.test(pt)) return false;
        }
        return true;
      }
      if (suitTags.some(st => tags.some(t => t === st || t.includes(st)))) {
        const hasMensSignals = tags.some(t => t === 'men' || t === 'mens' || t === 'male' || t === 'boys' || t === 'menswear' || t === 'groom' || t === 'gender:male');
        const titleLooksMens = title.includes('sherwani') || title.includes('kurta pajama') || title.includes('for men');
        if (!hasMensSignals && !titleLooksMens) return true;
      }
      if (/salwar|kameez|anarkali|sharara|palazzo|plazzo|gharara|pakistani\s+suit|kurti|churidar|patiala/.test(pt)) return true;
      return false;
    }).slice(0, maxProducts);
  }

  if (category === 'kids') {
    const kidsTypes = types.map(t => t.toLowerCase());
    return filtered.filter(p => {
      const pt = (p.productType ?? '').toLowerCase();
      const tags = (p.tags ?? []).map(t => t.toLowerCase());
      const title = (p.title ?? '').toLowerCase();
      if (tags.some(t => t === 'boys' || t === 'boy' || t === 'mens' || t === 'menswear')) return false;
      if (title.includes('for boys') || title.includes('boys ')) return false;
      if (kidsTypes.some(t => pt === t)) return true;
      return tags.some(t => t === 'kids' || t.startsWith('kids ') || t.includes('girls ethnic')) ||
        /\b(kids|girls?)\b/.test(pt);
    }).slice(0, maxProducts);
  }

  // Lehengas + Sarees + Jewelry: match by productType with keyword fallback
  return filtered.filter(p => {
    const pt = (p.productType ?? '').toLowerCase();
    const tags = (p.tags ?? []).map(t => t.toLowerCase());
    const title = (p.title ?? '').toLowerCase();
    if (tags.some(t => t === 'men' || t === 'mens' || t === 'male' || t === 'boys' || t === 'menswear')) return false;
    if (title.includes('sherwani') || title.includes('kurta pajama') || title.includes('for men')) return false;
    if (category === 'sarees' && isStandaloneBlouseProduct(p)) return false;
    if (types.some(t => t.toLowerCase() === pt)) return true;
    if (category === 'lehengas') return /lehenga|lehnga|lehena/.test(pt);
    if (category === 'sarees') return /saree|sari/.test(pt);
    // Jewelry fallback — Shopify products often have productType "Jewelry Set",
    // "Bridal Jewelry Set", etc. Also tag-match for products whose productType
    // is generic but whose tags identify them as jewelry. Mirrors the same fix
    // in src/hooks/useShopifyProducts.ts filterByCategory().
    if (category === 'jewelry') {
      if (/\bjewel|jewell|kundan|polki|necklace|choker|bangle|earring|maang\s?tikka|bridal\s?set/.test(pt)) {
        return true;
      }
      const jewelryTagPattern = /\bjewel|jewell|kundan|polki|necklace|choker|bangle|earring|maang|bridal\s?set|bridal\s?jewelry/;
      if (tags.some(t => jewelryTagPattern.test(t))) {
        return true;
      }
      return false;
    }
    return false;
  }).slice(0, maxProducts);
}

function filterProductsForCollectionRoute(allProducts, route, maxProducts = MAX_COLLECTION_PRODUCTS) {
  let candidates = allProducts;

  if (route.prerenderSubcategory) {
    if (typeof applyCommercialLandingSubcategory !== 'function') {
      throw new Error(`Commercial landing matcher was not initialized for ${route.path}`);
    }
    // Match the exact normalized product representation that React receives
    // from window.__INITIAL_DATA__. Matching raw supplier copy here can admit
    // cards that disappear immediately after hydration when verified copy or
    // crawler-safe tags differ. Keep the original records for HTML/schema once
    // the stable set of matching handles has been resolved.
    const matchingHandles = new Set(
      applyCommercialLandingSubcategory(
        allProducts.map((node) => ({ node: buildHydrationProductNode(node) })),
        route.prerenderSubcategory,
      ).map((product) => product.node.handle),
    );
    candidates = allProducts.filter((product) => matchingHandles.has(product.handle));
  }

  const selectedProducts = filterProductsForCategory(
    candidates,
    route.category,
    route.path === '/new-arrivals',
    route.path === '/new-arrivals' ? Number.POSITIVE_INFINITY : maxProducts,
  );

  if (route.prerenderSubcategory) {
    const hydrationMatchedHandles = new Set(
      applyCommercialLandingSubcategory(
        selectedProducts.map((node) => ({ node: buildHydrationProductNode(node) })),
        route.prerenderSubcategory,
      ).map((product) => product.node.handle),
    );
    const unstableHandles = selectedProducts
      .map((product) => product.handle)
      .filter((handle) => !hydrationMatchedHandles.has(handle));
    if (unstableHandles.length > 0) {
      throw new Error(
        `${route.path} contains ${unstableHandles.length} product(s) that would disappear after hydration: ${unstableHandles.join(', ')}`,
      );
    }
  }

  return selectedProducts;
}

// Build the compact JSON payload that gets injected as window.__INITIAL_DATA__.
// React's useShopifyProducts hook reads this on hydration to skip the client-side
// Shopify fetch entirely on first paint.
function toSafeInlineJson(value) {
  // Prevent a product title or description from closing the inline script tag.
  return serializeJsonLd(value);
}

function buildHydrationProductNode(product) {
  return {
    id: product.id,
    title: sanitizeProductTitle(product.title),
    createdAt: product.createdAt,
    publishedAt: product.publishedAt,
    status: product.status,
    description: buildVerifiedProductCopy(product),
    handle: product.handle,
    vendor: product.vendor,
    productType: product.productType,
    // Keep merchandising attributes needed by client-side filters, while
    // preventing obsolete shipping regions and thresholds from being
    // republished inside the crawlable hydration payload.
    tags: getCrawlerSafeTags(product.tags),
    availableForSale: product.availableForSale,
    includedComponentsMetafield: product.includedComponentsMetafield || null,
    priceRange: product.priceRange,
    compareAtPriceRange: product.compareAtPriceRange,
    images: product.images,
    variants: product.variants,
    options: product.options ?? [],
  };
}

function buildInitialDataPayload(products, category, routePath) {
  // Slim each product down to the fields the hook actually consumes.
  const slim = products.map((product) => ({
    node: buildHydrationProductNode(product),
  }));
  return toSafeInlineJson({ category: category || 'all', path: routePath, products: slim });
}

// Product pages have materially higher purchase intent than category pages. Give
// each prerendered route its own initial product record so a direct shopper
// visit can render and add to bag before a slow Storefront API refresh finishes.
function buildInitialProductPayload(product) {
  const slim = {
    ...buildHydrationProductNode(product),
    description: appendReviewedFitCopy(buildVerifiedProductCopy(product), product),
    seo: product.seo || { title: null, description: null },
    // Visible product details come directly from the current Shopify record;
    // renderReviewedProductHtml strips unsafe markup and link protocols.
    descriptionHtml: product.descriptionHtml
      ? renderReviewedProductHtml(sanitizeProductCopy(product.descriptionHtml))
      : undefined,
    media: product.media,
  };
  return toSafeInlineJson({ handle: product.handle, product: slim });
}

// Visible HTML product cards for crawlers. Removed by the existing MutationObserver
// once React hydrates. Mirrors the inline-styling pattern used for /product/* pages.
function generateCollectionProductHtml(products) {
  if (!products || products.length === 0) {
    return '<p>New arrivals are being added to this collection. Please check back shortly.</p>';
  }
  const cards = products.map((p, index) => {
    const price = p.priceRange?.minVariantPrice?.amount;
    const currency = p.priceRange?.minVariantPrice?.currencyCode || 'USD';
    const comparePrice = p.compareAtPriceRange?.maxVariantPrice?.amount;
    const isAvailable = p.availableForSale !== false;
    const firstImage = p.images?.edges?.[0]?.node;
    // Grid cards paint at ~400 CSS px. Serve a responsive ladder instead of a
    // single 1500px asset, and let the first row load eagerly so the LCP
    // candidate is not deprioritised by lazy-loading.
    const cardImage = firstImage
      ? buildResponsiveImageAttrs(firstImage.url, [200, 400, 600, 800], '(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 400px')
      : null;
    const isAboveFold = index < 4;
    const loadingAttrs = isAboveFold
      ? 'loading="eager" fetchpriority="high" decoding="async"'
      : 'loading="lazy" decoding="async"';
    const imgHtml = firstImage
      ? (cardImage
        ? `<img src="${escapeHtml(cardImage.src)}" srcset="${escapeHtml(cardImage.srcset)}" sizes="${escapeHtml(cardImage.sizes)}" alt="${escapeHtml(firstImage.altText || sanitizeProductTitle(p.title) || '')}" width="400" height="500" ${loadingAttrs} style="max-width:100%;height:auto;display:block;margin:0 0 8px 0">`
        : `<img src="${escapeHtml(forceJpegForGmc(firstImage.url))}" alt="${escapeHtml(firstImage.altText || sanitizeProductTitle(p.title) || '')}" width="400" height="500" ${loadingAttrs} style="max-width:100%;height:auto;display:block;margin:0 0 8px 0">`)
      : '';

    let priceHtml = '';
    if (price) {
      priceHtml = `<strong>${currency} ${parseFloat(price).toFixed(2)}</strong>`;
      if (comparePrice && parseFloat(comparePrice) > parseFloat(price)) {
        priceHtml += ` <s style="color:#888">${currency} ${parseFloat(comparePrice).toFixed(2)}</s>`;
      }
    }

    const availability = isAvailable ? 'In Stock' : 'Currently Unavailable';
    const title = escapeHtml(sanitizeProductTitle(p.title || p.handle));
    const handle = escapeHtml(p.handle);

    return `<div style="display:inline-block;vertical-align:top;width:30%;margin:0 1.5% 24px;min-width:240px">
      <a href="/product/${handle}" style="text-decoration:none;color:inherit">
        ${imgHtml}
        <h3 style="font-size:14px;margin:0 0 4px 0;font-weight:600">${title}</h3>
      </a>
      <p style="margin:0 0 2px 0;font-size:13px">${priceHtml}</p>
      <p style="margin:0;font-size:12px;color:#666">${availability}</p>
    </div>`;
  }).join('\n        ');

  return `<div style="margin:24px 0">${cards}</div>`;
}

function generateApprovedOverflowProductLinks(allProducts, displayedProducts, maxLinks = Number.POSITIVE_INFINITY) {
  const displayedHandles = new Set((displayedProducts || []).map((product) => product.handle));
  const overflowProducts = (allProducts || [])
    .filter((product) => APPROVED_SITEMAP_PATHS.has(`/product/${product.handle}`))
    .filter((product) => !displayedHandles.has(product.handle));
  if (overflowProducts.length === 0) return '';

  const links = overflowProducts
    .slice(0, maxLinks)
    .map((product) => `<li><a href="/product/${escapeHtml(product.handle)}">${escapeHtml(sanitizeProductTitle(product.title || product.handle))}</a></li>`)
    .join('');
  return `<nav aria-label="More products in this category"><h2>More Products in This Category</h2><ul>${links}</ul></nav>`;
}

function isAvailableForSiblingLinks(product) {
  return product?.availableForSale === true
    || product?.variants?.edges?.some((variant) => variant?.node?.availableForSale === true);
}

function generateApprovedSiblingProductLinks(product, allShopifyProducts, limit = 4) {
  if (!product || !allShopifyProducts || allShopifyProducts.size === 0) return '';

  const categoryLink = getProductCategoryInfo(product.productType || '', product.title || '').link;
  const siblings = Array.from(allShopifyProducts.values())
    .filter((candidate) => candidate.handle !== product.handle)
    .filter((candidate) => APPROVED_SITEMAP_PATHS.has(`/product/${candidate.handle}`))
    .filter(isAvailableForSiblingLinks)
    .filter((candidate) => getProductCategoryInfo(candidate.productType || '', candidate.title || '').link === categoryLink)
    .sort((left, right) => left.handle.localeCompare(right.handle, 'en', { sensitivity: 'base' }));
  if (siblings.length === 0) return '';

  const insertionIndex = siblings.findIndex((candidate) => candidate.handle.localeCompare(product.handle, 'en', { sensitivity: 'base' }) > 0);
  const ringStart = insertionIndex === -1 ? 0 : insertionIndex;
  const selected = [];
  const seenHandles = new Set();
  for (let step = 0; step < siblings.length && selected.length < limit; step += 1) {
    const offsets = step === 0 ? [0] : [step, -step];
    for (const offset of offsets) {
      const index = (ringStart + offset + siblings.length) % siblings.length;
      const candidate = siblings[index];
      if (!candidate || seenHandles.has(candidate.handle)) continue;
      seenHandles.add(candidate.handle);
      selected.push(candidate);
      if (selected.length >= limit) break;
    }
  }

  const links = selected
    .map((candidate) => `<li><a href="/product/${escapeHtml(candidate.handle)}">${escapeHtml(sanitizeProductTitle(candidate.title || candidate.handle))}</a></li>`)
    .join('');
  return `<nav aria-label="Related products"><h2>Related Products</h2><ul>${links}</ul></nav>`;
}

// Build-time HTML directory for every approved, live sitemap product. This is
// intentionally simple text navigation: it creates a durable crawl path without
// showing a 700-card merchandising grid or linking to products outside the
// approved sitemap inventory.
function formatDirectoryPathLabel(routePath) {
  const labels = {
    '/': 'Home',
    '/collections': 'All Collections',
    '/about': 'About LuxeMia',
    '/sitemap': 'Product Directory',
    '/nri': 'Indian Ethnic Wear for U.S. Shoppers',
    '/indian-ethnic-wear-usa': 'Indian Ethnic Wear in the USA',
    '/pages/shipping-customs': 'Shipping and Customs',
  };
  if (labels[routePath]) return labels[routePath];
  return routePath
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' '))
    .join(' — ');
}

function generateApprovedStaticDirectoryHtml() {
  const nonProductPaths = [...APPROVED_SITEMAP_PATHS]
    .filter((routePath) => routePath !== '/' && routePath !== '/sitemap' && !routePath.startsWith('/product/') && !EMPTY_CATALOG_ROUTES.has(routePath))
    .sort((left, right) => formatDirectoryPathLabel(left).localeCompare(formatDirectoryPathLabel(right), 'en', { sensitivity: 'base' }));
  const links = nonProductPaths
    .map((routePath) => `<li><a href="${escapeHtml(routePath)}">${escapeHtml(formatDirectoryPathLabel(routePath))}</a></li>`)
    .join('');
  return `<section><h2>Collections, Guides and Store Information</h2><ul>${links}</ul></section>`;
}

function generateApprovedProductDirectoryHtml(products) {
  const grouped = new Map();
  const approvedProducts = products
    .filter((product) => APPROVED_SITEMAP_PATHS.has(`/product/${product.handle}`))
    .sort((left, right) => sanitizeProductTitle(left.title || left.handle).localeCompare(
      sanitizeProductTitle(right.title || right.handle),
      'en',
      { sensitivity: 'base' },
    ));

  for (const product of approvedProducts) {
    const category = getDisplayCategory(product.productType || 'Designer Wear');
    const entries = grouped.get(category) || [];
    entries.push(product);
    grouped.set(category, entries);
  }

  const categoryOrder = ['Lehengas', 'Sarees', 'Salwar Kameez', 'Menswear', 'Indo Western', 'Jewelry'];
  const categories = [...grouped.keys()].sort((left, right) => {
    const leftIndex = categoryOrder.indexOf(left);
    const rightIndex = categoryOrder.indexOf(right);
    return (leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex) -
      (rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex) ||
      left.localeCompare(right);
  });

  const sections = categories.map((category) => {
    const links = grouped.get(category)
      .map((product) => `<li><a href="/product/${escapeHtml(product.handle)}">${escapeHtml(sanitizeProductTitle(product.title || product.handle))}</a></li>`)
      .join('');
    return `<section><h2>${escapeHtml(category)}</h2><ul>${links}</ul></section>`;
  }).join('\n');

  return `<p>Browse all ${approvedProducts.length} current product listings by category. Open an individual listing for its exact fabric, included pieces, sizing, price and availability.</p>${sections}`;
}

// Offers reference the shared Organization shipping policies without duplicating
// order-total thresholds or inventing delivery estimates.

function normalizeBrand(vendor) {
  const raw = (vendor || '').trim();
  if (!raw) return 'LuxeMia';
  return /^luxemi(?:a|ashop)$/i.test(raw.replace(/[^a-z0-9]/gi, '')) ? 'LuxeMia' : raw;
}

function getGtinSchemaProperty(value) {
  const digits = (value || '').replace(/[\s-]/g, '');
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(digits)) return {};

  const body = digits.slice(0, -1);
  let sum = 0;
  let weight = 3;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  if ((10 - (sum % 10)) % 10 !== Number(digits.at(-1))) return {};
  return { [`gtin${digits.length}`]: digits };
}

// schema.org ItemList JSON-LD for collection pages. Each ListItem wraps a Product
// with url/image/name/offers — what Google Merchant Center reads for rich results.
function generateItemListJsonLd(products, category, routePath) {
  const canonical = SITE_URL + routePath;
  const items = products.map((p, i) => {
    const price = p.priceRange?.minVariantPrice?.amount || FALLBACK_PRICE;
    const currency = p.priceRange?.minVariantPrice?.currencyCode || FALLBACK_CURRENCY;
    const image = p.images?.edges?.[0]?.node?.url
      ? forceJpegForGmc(p.images.edges[0].node.url)
      : FALLBACK_OG_IMAGE;
    const availability = p.availableForSale === true || p.variants?.edges?.some((variant) => variant.node.availableForSale)
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';
    const productUrl = `${SITE_URL}/product/${p.handle}`;
    return {
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: sanitizeProductTitle(p.title),
        image,
        url: productUrl,
        description: buildVerifiedProductCopy(p).slice(0, 5000),
        sku: (p.id || '').split('/').pop() || p.handle,
        brand: { '@type': 'Brand', name: 'LuxeMia' },
        offers: {
          '@type': 'Offer',
          url: productUrl,
          price,
          priceCurrency: currency,
          availability,
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@id': `${SITE_URL}/#organization` },
          shippingDetails: generateOfferShippingReferences(),
        },
      },
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${canonical}#products`,
    name: category === 'all' ? 'LuxeMia Collection' : `LuxeMia ${category.charAt(0).toUpperCase() + category.slice(1)}`,
    url: canonical,
    numberOfItems: items.length,
    itemListElement: items,
  };
}

const FAQ_PAGE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Where does LuxeMia ship?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
      },
    },
    {
      '@type': 'Question',
      name: 'How long does LuxeMia shipping take?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: SHIPPING_TIMING_NOTICE,
      },
    },
    {
      '@type': 'Question',
      name: 'How should I choose a LuxeMia size?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Take current body measurements and compare them with the size options and details on the exact product page. Contact LuxeMia before ordering if the listing is unclear.',
      },
    },
    {
      '@type': 'Question',
      name: 'What is LuxeMia’s return policy?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: RETURN_POLICY_FAQ_ANSWER,
      },
    },
    {
      '@type': 'Question',
      name: 'Can I cancel a LuxeMia order?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Email hello@luxemia.shop with your order number as soon as possible. Cancellations within 24 hours of ordering receive a full refund. After 24 hours, requests are considered case by case and cancellation may not be possible. If cancellation is possible, the refund is reduced only by non-recoverable supplier costs, which will be disclosed before proceeding. This policy does not limit rights or remedies that cannot legally be excluded.',
      },
    },
  ],
};

const ALTERATIONS_FAQ_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  '@id': 'https://luxemia.shop/alterations#faq',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'How much internal seam allowance do LuxeMia custom-stitched outfits include?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Custom-stitched LuxeMia blouses, cholis, and suit tops include a 2-inch (5 cm) internal seam allowance on both side seams where garment construction permits, giving any local tailor up to 4 inches of total let-out margin.',
      },
    },
    {
      '@type': 'Question',
      name: 'How does the $20 Local Alteration Credit work?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'If your custom-stitched blouse, choli, or suit needs a minor local fit adjustment after delivery, email your LuxeMia order number and a clear photo of your local tailor’s itemized receipt to hello@luxemia.shop within 14 calendar days of delivery to receive up to $20 USD in LuxeMia store credit.',
      },
    },
    {
      '@type': 'Question',
      name: 'How long do Custom Tailored outfits take to arrive compared with Ready-to-Ship?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: SHIPPING_TIMING_NOTICE,
      },
    },
  ],
};

const MEASUREMENT_HOW_TO_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'HowTo',
  name: 'How to take body measurements for Indian clothing',
  description: 'Record the body measurements commonly used when comparing the fit of saree blouses, lehengas, suits, kurtas and sherwanis.',
  totalTime: 'PT10M',
  supply: [
    { '@type': 'HowToSupply', name: 'Measurement worksheet' },
    { '@type': 'HowToSupply', name: 'Pen or pencil' },
    { '@type': 'HowToSupply', name: 'A helper, if available' },
  ],
  tool: [{ '@type': 'HowToTool', name: 'Soft measuring tape' }],
  step: [
    { '@type': 'HowToStep', position: 1, name: 'Prepare to measure', text: 'Wear the undergarments and shoes planned for the outfit. Stand naturally and ask someone to help with back and length measurements when possible.' },
    { '@type': 'HowToStep', position: 2, name: 'Measure the upper body', text: 'Measure the bust or chest, underbust, shoulder, armhole, upper arm and sleeve length. Keep the tape level without compressing the body.' },
    { '@type': 'HowToStep', position: 3, name: 'Measure the waist and hips', text: 'Measure the natural waist, the position where the garment waistband will sit, and the fullest part of the hips.' },
    { '@type': 'HowToStep', position: 4, name: 'Measure garment lengths', text: 'Measure from the intended starting point to the preferred hem. Wear the planned shoes for floor-length garments.' },
    { '@type': 'HowToStep', position: 5, name: 'Check the selected product', text: 'Record every measurement twice, then compare the results with the size and construction details on the exact product listing.' },
  ],
};

const semanticCommerceRoutes = [
  {
    path: '/us-support',
    title: 'U.S.-Based Online Customer Support | LuxeMia',
    description: 'Contact LuxeMia for product, sizing, order and issue-reporting support from its U.S.-based online retail team.',
    h1: 'U.S.-Based Online Customer Support',
    content: '<p>LuxeMia is an online-only retailer. Contact support by email, phone, WhatsApp or the contact form for product, sizing and order questions.</p><h2>Before ordering</h2><p>Share the product link, destination, selected option, measurements and event date. Support can clarify published details but cannot guarantee event-date delivery.</p><h2>Issue escalation</h2><p>' + escapeHtml(SUPPORT_CLAIM_SUMMARY) + '</p><p><a href="/returns">Returns policy</a></p>',
  },
  {
    path: '/editorial-policy',
    title: 'Editorial Policy and Product-Fact Standards | LuxeMia',
    description: 'How LuxeMia sources, reviews, dates and corrects product information and Indian attire guides.',
    h1: 'Editorial Policy and Product-Fact Standards',
    content: '<p>LuxeMia separates supplier-provided product facts from general educational guidance. Missing optional facts are omitted rather than guessed.</p><h2>Product-fact verification</h2><p>Included pieces require explicit evidence. Availability, price and selected options come from current commerce data.</p><h2>Corrections</h2><p>Send the page URL and supporting source to hello@luxemia.shop.</p>',
  },
  {
    path: '/review-policy',
    title: 'Customer Review Policy | LuxeMia',
    description: 'How LuxeMia requests, labels, moderates and publishes customer reviews without inventing or selectively rewriting them.',
    h1: 'Customer Review Policy',
    content: '<p>LuxeMia does not invent reviews or alter a customer’s meaning. Verified-purchase labels require a connection to a completed order.</p><h2>Moderation</h2><p>Privacy violations, unlawful content, abuse and spam may be removed. Critical reviews are not rejected simply because they are negative.</p>',
  },
  ...[
    ['/shipping/united-states', 'Shipping Indian Clothing to the United States', '$14.99 USD below $150 USD; orders at $150+ USD after discounts may qualify for free standard shipping, with eligibility confirmed at checkout'],
    ['/shipping/canada', 'Shipping Indian Clothing to Canada', '$24.99 USD below $299 USD; orders at $299+ USD after discounts may qualify for free standard shipping, with eligibility confirmed at checkout'],
    ['/shipping/united-kingdom', 'Shipping Indian Clothing to the United Kingdom', '$24.99 USD below $299 USD; orders at $299+ USD after discounts may qualify for free standard shipping, with eligibility confirmed at checkout'],
    ['/shipping/australia', 'Shipping Indian Clothing to Australia', '$29.99 USD below $349 USD; orders at $349+ USD after discounts may qualify for free standard shipping, with eligibility confirmed at checkout'],
  ].map(([path, h1, rate]) => ({
    path,
    title: `${h1} | LuxeMia`,
    description: `Current LuxeMia rate, processing, tracking, duties, returns and event-date guidance for ${h1.replace('Shipping Indian Clothing to ', '')}.`,
    h1,
    content: `<p>LuxeMia currently offers tracked standard shipping: ${rate}. The final checkout amount is the source of truth.</p><h2>Processing and carrier transit</h2><p>Processing occurs before dispatch. Carrier transit begins after dispatch, and estimates do not guarantee event-date delivery.</p><h2>Duties, taxes and fees</h2><p>${escapeHtml(path === '/shipping/united-states' ? US_IMPORT_COVERAGE_NOTICE : 'Destination-country duties, taxes, brokerage or carrier fees may apply unless checkout expressly states otherwise.')}</p>`,
  })),
  {
    path: '/festive-wear', title: 'Indian Festive Wear | LuxeMia', h1: 'Indian Festive Wear',
    description: 'Shop Indian festive outfits for Diwali and other celebrations.',
    content: '<p>Browse celebration-focused outfits separately from bridal shopping. Use the inventory-backed Diwali and menswear destinations, then confirm each item’s exact included pieces, stitching, size, processing and availability.</p><p><a href="/collections/diwali-outfits">Diwali outfits</a> and <a href="/menswear">Festive menswear</a>.</p>',
  },
  {
    path: '/indian-wedding-guest-outfits', title: 'Indian Wedding Guest Outfits | LuxeMia', h1: 'Indian Wedding Guest Outfits',
    description: 'Compare sarees, lehengas, suits and menswear for Indian wedding guests.',
    content: '<p>Choose by event, venue, dress guidance and comfort rather than one universal rule. Confirm expectations with the hosts when possible.</p><h2>Shop wedding guest styles</h2><p><a href="/collections/wedding-guest-outfits">Browse the wedding guest collection</a>.</p>',
  },
  {
    path: '/wedding-events', title: 'Shop Outfits by Indian Wedding Event | LuxeMia', h1: 'Shop Outfits by Indian Wedding Event',
    description: 'Find outfit guidance and collections for Mehendi, Haldi, Sangeet and reception events.',
    content: '<p>Event pages organize current products by shopping intent, not universal dress rules. Hosts, region, religion, venue and family preferences can change what is appropriate.</p><h2>Browse events</h2><p><a href="/collections/mehendi-outfits">Mehendi</a>, <a href="/collections/haldi-outfits">Haldi</a>, and <a href="/collections/wedding-guest-outfits">Sangeet and reception</a>.</p>',
  },
  {
    path: '/shop-by-fulfillment', title: 'Shop Indian Outfits by Fulfillment | LuxeMia', h1: 'Shop Indian Outfits by Fulfillment',
    description: 'Review supplied construction, fit requests and processing before ordering.',
    content: '<p>Fulfillment describes what happens before dispatch. Availability for sale alone does not prove immediate stock.</p><h2>Choose a fulfillment path</h2><p><a href="/shop-by-fulfillment/ready-to-ship">Ready to ship</a>, <a href="/shop-by-fulfillment/made-to-order">fit requests</a>, or <a href="/shop-by-fulfillment/customizable-outfits">customizable outfits</a>.</p>',
  },
  {
    path: '/shop-by-fulfillment/ready-to-ship', title: 'Ready-to-Ship Indian Outfits | LuxeMia', h1: 'Ready-to-Ship Indian Outfits',
    description: 'Shop items classified as stocked while confirming selected-variant availability and processing.',
    content: '<p>A listed item still requires order processing before carrier transit; requested alterations or finishing add processing time.</p><h2>Confirm the selected variant</h2><p>Review product-level processing and destination details before ordering for an event.</p>',
  },
];

// Route definitions with SEO metadata
const routes = [
  ...semanticCommerceRoutes,
  ...getFulfillmentGuidanceRoutes(),
  {
    path: '/',
    title: getIndexableRouteSeo('/').title,
    description: getIndexableRouteSeo('/').description,
    h1: HOMEPAGE_HEADLINE,
    content: `
      <p>${escapeHtml(HOMEPAGE_VALUE_PROPOSITION)}</p>
      <p><a href="/collections/wedding-guest-outfits">Shop Wedding Guest Outfits</a> | <a href="/wedding-party-orders">Custom Group &amp; Bridal Party Orders</a></p>
      <section aria-label="LuxeMia shopping promises">${HOMEPAGE_TRUST_ITEMS.map(item => `<h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.body)}</p>`).join('')}</section>
      <aside aria-label="Destination wedding coordination"><p>${escapeHtml(HOMEPAGE_WEDDING_COPY)}</p><a href="${HOMEPAGE_WEDDING_LINK}">Explore CeremonyVerse India Wedding Sourcing</a></aside>
      <h2>What can I shop at LuxeMia?</h2>
      <p>LuxeMia offers lehengas, sarees, salwar kameez, and menswear for weddings, festivals, and special occasions.</p>
      <p><a href="/indian-ethnic-wear-usa">Indian ethnic wear in the USA — sarees, lehengas, shararas and USA delivery details</a></p>
      <nav>
        <ul>
          <li><a href="/lehengas">Lehengas</a> — Bridal & wedding lehenga choli collections</li>
          <li><a href="/sarees">Sarees</a> — Browse by fabric and occasion</li>
          <li><a href="/suits">Salwar Kameez</a> — Anarkali, sharara & palazzo suits</li>
          <li><a href="/menswear">Menswear</a> — Sherwanis, kurta sets & Indo-western</li>
        </ul>
      </nav>
      <h2>Which LuxeMia collections are best for weddings?</h2>
      <p>Wedding shoppers can browse bridal lehengas, wedding sarees, reception outfits, and festive wear for every ceremony.</p>
      <ul>
        <li><a href="/lehengas">Bridal Lehengas</a></li>
        <li><a href="/sarees">Wedding Sarees</a></li>
        <li><a href="/collections">Reception Outfits</a></li>
        <li><a href="/collections">Festive Wear</a></li>
      </ul>
      <h2>How much is LuxeMia shipping?</h2>
      <p>Tracked shipping to seven supported countries. $14.99 below $150. Tracking details are emailed when the shipping label is created for dispatch.</p>
      <h2>Frequently Asked Questions</h2>
      <h3>Where does LuxeMia ship Indian ethnic wear?</h3>
      <p>LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Canada and the UK are $24.99 below $299; orders at $299+ may qualify for free standard shipping, with eligibility confirmed at checkout. Australia and New Zealand are $29.99 below $349; orders at $349+ may qualify for free standard shipping, with eligibility confirmed at checkout. South Africa is $49.99 and Mauritius is $59.99 per order.</p>
      <h3>Why shop wedding guest outfits at LuxeMia?</h3>
      <p>${escapeHtml(HOMEPAGE_VALUE_PROPOSITION)}</p>
      <h3>Where can I confirm a product's materials and details?</h3>
      <p>Product pages state the available fabric, embroidery or embellishment work, stitching status, sizes, and package contents when those details are supplied. Contact LuxeMia before ordering if an important detail is not listed.</p>
      <h3>Can I get custom sizing or alterations for my outfit?</h3>
      <p>Sizing, stitching, and made-to-measure options vary by product. Use only the options shown on the selected product page, and contact LuxeMia before ordering if a size or stitching detail is unclear.</p>
      <h3>How can I ensure the color of the outfit is accurate when viewing online?</h3>
      <p>We strive for accurate color representation in our product photography. However, slight color variations may occur due to screen settings and lighting. We recommend reviewing all available product images and descriptions.</p>
      <h3>How can I get styling advice for a specific occasion?</h3>
      <p>Contact LuxeMia by WhatsApp with your occasion, date, preferred color, size, and budget. We can help you compare current listings, but the exact product page controls availability, included pieces, sizing, and stitching options.</p>
      <p><a href="/returns">Read the full Returns &amp; Cancellations policy</a></p>
    `,
  },
  {
    path: '/sitemap',
    htmlSitemap: true,
    title: 'Indian Ethnic Wear Product Directory | LuxeMia',
    description: 'Browse LuxeMia’s current Indian ethnic wear product directory, including lehengas, sarees, salwar suits, menswear and jewelry.',
    h1: 'LuxeMia Product Directory',
    content: '<p>Use this product directory to browse all current LuxeMia listings by category.</p>',
  },
  {
    path: '/suits',
    category: 'suits',
    title: getIndexableRouteSeo('/suits').title,
    description: getIndexableRouteSeo('/suits').description,
    h1: getIndexableRouteSeo('/suits').h1,
    content: `
      <p>Explore salwar kameez, anarkali, sharara and palazzo sets. Review each product page for the exact fabric, work, included pieces, stitching status, sizing and current availability.</p>
      <h2>Shop suits by style</h2>
      <p>Compare each listing’s included pieces, available sizes and current price.</p>
      <ul>${renderReviewedShoppingLinks('suits')}</ul>
      <h2>Shop Suits by Occasion</h2>
      <ul>
        <li><a href="/suits?sub=wedding">Wedding Suits</a> — Elegant salwar kameez for wedding celebrations</li>
        <li><a href="/suits?sub=party-wear">Party Wear Suits</a> — Stunning suits for festive occasions</li>
        <li><a href="/suits?sub=festive">Festive Suits</a> — Vibrant suits for Diwali & Eid</li>
        <li><a href="/suits?sub=casual">Casual Suits</a> — Everyday ethnic wear for women</li>
      </ul>
      <h2>Shop Suits by Style</h2>
      <ul>
        <li><a href="/suits">Anarkali Suits for Wedding Guests</a> — Compare current flared-kurta styles</li>
        <li><a href="/suits">Anarkali Suits for the Mother of the Bride</a> — Occasion and fit considerations</li>
        <li><a href="/suits">Sharara Sets for the Bride's Sister</a> — Compare current wide-leg styles</li>
        <li><strong>Gharara Suits</strong> — Review the style filters and exact listing for the supplied bottom silhouette</li>
        <li><a href="/suits?sub=palazzo">Palazzo Suits</a> — Modern wide-leg pants with kurta</li>
        <li><a href="/suits?sub=pakistani">Pakistani-Style Suits</a> — Straight-cut options</li>
        <li><a href="/suits?sub=straight-cut">Straight Cut Suits</a> — Classic everyday salwar kameez</li>
      </ul>
      <h2>Shop Suits by Fabric</h2>
      <ul>
        <li><a href="/suits?sub=georgette-suit">Georgette Suits</a> — Lightweight & flowy</li>
        <li><a href="/suits?sub=chinon-suit">Chinon Suits</a> — Premium crepe-like fabric</li>
        <li><a href="/suits?sub=silk-suit">Silk Suits</a> — Luxurious & traditional</li>
        <li><a href="/suits?sub=cotton-suit">Cotton Suits</a> — Breathable & comfortable</li>
        <li><a href="/suits?sub=velvet-suit">Velvet Suits</a> — Rich & regal for winter weddings</li>
      </ul>
      <h2>Shop Suits by Color</h2>
      <ul>
        <li><a href="/suits?sub=pink">Pink Suits</a></li>
        <li><a href="/suits?sub=red">Red Suits</a></li>
        <li><a href="/suits?sub=green">Green Suits</a></li>
        <li><a href="/suits?sub=blue">Blue Suits</a></li>
        <li><a href="/suits?sub=maroon">Maroon Suits</a></li>
        <li><a href="/suits?sub=purple">Purple Suits</a></li>
      </ul>
      <h2>Wedding Party & NRI Suits</h2>
      <ul>
        <li><a href="/suits?sub=bridesmaid">Bridesmaid Suits</a> — Coordinated looks for the bridal party</li>
        <li><a href="/suits?sub=mother-of-bride">Mother of Bride Suits</a> — Elegant suits for mothers</li>
        <li><a href="/suits?sub=nri-wedding">NRI Wedding Suits</a> — Destination wedding appropriate</li>
      </ul>
      <h2>Shop Suits by Price</h2>
      <ul>
        <li><a href="/suits?sub=under-200">Suits Under $200</a> — Indian ethnic wear</li>
        <li><a href="/suits?sub=premium-300-plus">Premium Suits $300+</a> — Higher-priced and embellished options</li>
      </ul>
    `,
  },
  {
    path: '/lehengas',
    faqs: CATEGORY_CONFIGS.lehengas.faqs,
    category: 'lehengas',
    title: getIndexableRouteSeo('/lehengas').title,
    description: getIndexableRouteSeo('/lehengas').description,
    h1: getIndexableRouteSeo('/lehengas').h1,
    content: `
      <p>Discover bridal, wedding guest, reception and festive lehengas for U.S. delivery. Use the Ready to Ship filter for stocked non-custom products, then review the exact fabric, included pieces, sizing and product-specific shipping estimate.</p>
      <h2>Ready-to-Ship Bridal Lehengas in the USA</h2>
      <p>The Ready to Ship availability filter shows stocked, purchasable styles unless Shopify identifies them as Made to Order or Made to Measure. It reflects availability only: it does not promise same-day dispatch, and it does not mean the outfit arrives finished and wearable. Stitching status is stated on each listing, and dispatch timing is shown separately. Confirm the selected size, included pieces and shipping estimate before ordering for a fixed wedding date.</p>
      <h2>Adjustable-Waist and Cape-Dupatta Sangeet Lehengas</h2>
      <p>Select active listings state an adjustable waist or a cape-style pre-draped dupatta. If you are comparing an adjustable-waist lehenga choli for sangeet dancing or a cape-dupatta lehenga for a sangeet or reception, open the exact product page to confirm the waist allowance, stitching status, included pieces and dispatch timing.</p>
      <h2>Explore Lehenga and Occasion Collections</h2>
      <ul>${renderReviewedShoppingLinks('lehengas')}</ul>
      <h2>Choose by Color, Fabric, Work and Price</h2>
      <p>Use the collection filters to narrow the available products. Open each listing to check its stated fabric, work, included pieces, sizing and price.</p>
    `,
  },
  {
    path: '/sarees',
    faqs: CATEGORY_CONFIGS.sarees.faqs,
    category: 'sarees',
    title: getIndexableRouteSeo('/sarees').title,
    description: getIndexableRouteSeo('/sarees').description,
    h1: getIndexableRouteSeo('/sarees').h1,
    content: `
      <p>Explore wedding, silk and festive sarees for U.S. delivery. Review each product page for the exact fabric, weave or work, blouse details, dimensions and availability; a style name is not treated as proof of fiber, weaving method or origin.</p>
      <h2>Explore Saree Collections</h2>
      <ul>${renderReviewedShoppingLinks('sarees')}</ul>
      <h2>Shop Sarees by Occasion</h2>
      <ul>
        <li><a href="/sarees?sub=reception">Reception Sarees</a> — Glamorous sarees for the reception</li>
        <li><a href="/sarees?sub=party-wear">Party Wear Sarees</a> — Statement sarees for parties</li>
        <li><a href="/sarees?sub=festive">Festive Sarees</a> — Vibrant sarees for Diwali & Eid</li>
      </ul>
      <h2>Shop Sarees by Fabric</h2>
      <ul>
        <li><a href="/collections/silk-sarees">Silk Sarees</a> — Check each listing for exact fiber and weave details</li>
        <li><a href="/sarees?sub=banarasi">Banarasi Sarees</a> — Check each listing for exact weave and origin details</li>

        <li><a href="/sarees">Kanjivaram Wedding Saree Guide</a> — Compare wedding-shopping considerations</li>
        <li><a href="/sarees?sub=georgette">Georgette Sarees</a> — Lightweight & elegant</li>
        <li><a href="/sarees?sub=chiffon">Chiffon Sarees</a> — Flowy & comfortable</li>
        <li><a href="/sarees?sub=organza">Organza Sarees</a> — Modern sheer fabric</li>
      </ul>
      <h2>Shop Sarees by Style</h2>
      <ul>
        <li><a href="/sarees?sub=embroidered">Embroidered Sarees</a> — Review each listing for its stated work details</li>
        <li><a href="/sarees?sub=printed">Printed Sarees</a> — In-stock and easy to wear</li>
        <li><a href="/sarees?sub=designer">Saree Styles</a> — Browse current listed designs</li>
        <li><a href="/sarees?sub=traditional">Traditional Sarees</a> — Heritage weaves</li>
      </ul>
      <h2>Shop Sarees by Color</h2>
      <ul>
        <li><a href="/sarees?sub=red">Red Sarees</a></li>
        <li><a href="/sarees?sub=maroon">Maroon Sarees</a></li>
        <li><a href="/sarees?sub=pink">Pink Sarees</a></li>
        <li><a href="/sarees?sub=blue">Blue Sarees</a></li>
        <li><a href="/sarees?sub=green">Green Sarees</a></li>
        <li><a href="/sarees?sub=pastel">Pastel Sarees</a></li>
      </ul>
      <h2>Wedding Party & NRI Sarees</h2>
      <ul>
        <li><a href="/sarees?sub=bridesmaid">Bridesmaid Sarees</a> — Coordinated looks for the bridal party</li>
        <li><a href="/sarees?sub=mother-of-bride">Mother of Bride Sarees</a> — Elegant sarees for mothers</li>
        <li><a href="/sarees?sub=nri-wedding">NRI Wedding Sarees</a> — Destination wedding appropriate</li>
      </ul>
      <h2>Shop Sarees by Price</h2>
      <ul>
        <li><a href="/sarees?sub=under-200">Sarees Under $200</a> — Current styles priced below $200</li>
        <li><a href="/sarees?sub=premium-300-plus">Premium Sarees $300+</a> — Higher-priced and embellished options</li>
      </ul>
    `,
  },
  {
    path: '/collections/blouses', category: 'blouses',
    title: 'Saree & Lehenga Blouses Online USA | LuxeMia',
    description: 'Shop embroidered saree and lehenga blouses in art silk with mirror & bead work. Multiple size options & U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'Embroidered Saree & Lehenga Blouses',
    content: '<p>Pair your favorite saree or lehenga skirt with richly embroidered blouses featuring mirror work, bead detailing, and festive borders. Review each listing for stated fabric, size options, and current availability. U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p><p><a href="/sarees">Wedding &amp; Party Sarees</a> · <a href="/collections/banarasi-sarees">Banarasi Sarees</a> · <a href="/lehengas">Lehengas</a> · <a href="/size-guide">Size Guide</a> · <a href="/collections">All Collections</a></p>',
  },
  {
    path: '/collections/couple-outfits', category: 'couple-outfits',
    title: 'Indian Couple Outfits USA | Wedding Sets | LuxeMia',
    description: 'Shop matching Indian couple outfits with saree and kurta pajama sets for weddings, receptions & festivals. Orders at $150+ may qualify for free standard shipping.',
    h1: 'Indian Couple Outfits — Saree & Kurta Pajama Sets',
    content: '<p>Explore coordinated Indian couple sets pairing a woven or embroidered saree with a matching men’s kurta pajama for wedding receptions, engagements, pujas, and festive celebrations. Open each listing to confirm exact included pieces, blouse details, and men’s sizing. Tracked shipping to seven supported countries.</p><p><a href="/sarees">Wedding &amp; Party Sarees</a> · <a href="/menswear">Menswear &amp; Sherwanis</a> · <a href="/collections/wedding-guest-outfits">Wedding Guest Outfits</a> · <a href="/shipping">Shipping &amp; Timing</a> · <a href="/collections">All Collections</a></p>',
  },
  ...Object.values(reviewedLehengaCollections).map((config) => ({
    path: `/collections/${config.handle}`,
    category: `collection:${config.handle}`,
    title: config.title,
    description: config.description,
    h1: config.name,
    image: config.image,
    content: `<p>${escapeHtml(config.intro)}</p><h2>${escapeHtml(config.editorialTitle)}</h2>` +
      config.editorial.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('') +
      config.faqs.map(faq => `<h2>${escapeHtml(faq.question)}</h2><p>${escapeHtml(faq.answer)}</p>`).join('') +
      '<p><a href="/lehengas">All Lehengas</a> · <a href="/size-guide">Size guide</a> · <a href="/shipping">Shipping and timing</a></p>',
  })),
  {
    path: '/collections/banarasi-sarees',
    category: 'collection:banarasi-sarees',
    title: 'Banarasi Sarees Online USA | Silk & Zari Styles | LuxeMia',
    description: 'Shop Banarasi sarees in silk blends & georgette with woven zari borders and blouse fabric for separate tailoring. U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'Banarasi Sarees',
    content: '<p>Shop satin silk blends, Mashru silk blends and other clearly labelled fabrics, with zari work and matching blouse fabric supplied for separate tailoring. Open each design to compare its color, current price and woven details.</p><h2>Choosing Your Banarasi Saree</h2><p>Compare the drape, color and zari details across the collection, then review the stated fabric composition and weaving method on your chosen product page.</p><p>Each saree includes matching blouse fabric supplied for separate tailoring. If you need blouse stitching, contact LuxeMia before ordering to confirm fabric suitability for your measurements and chosen design.</p><p><a href="/sarees">Browse all sarees</a> · <a href="/contact">Ask about blouse tailoring</a> · <a href="/shipping">Shipping rates and timing</a></p>',
  },
  {
    path: '/collections/ready-to-wear-palazzo-suits',
    image: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/luxemia-4584171319-1.jpg?v=1791590961',
    category: 'collection:ready-to-wear-palazzo-suits',
    title: 'Ready-to-Wear Palazzo Suits | Stitched 3-Piece | LuxeMia',
    description: 'Shop ready-to-wear palazzo suit sets: stitched 3-piece with embroidered top, trousers and dupatta. Ready-made sizes dispatch promptly after quality checks; review U.S. transit options at checkout.',
    h1: 'Ready-to-Wear Palazzo Suits',
    content: '<p>Explore embroidered three-piece sets in blush pink, aqua blue, lavender purple, green and rani pink. Each selected listing includes a stitched top, palazzo trousers and dupatta.</p><p>Compare current prices and listed sizes on each product page. Ready-to-Ship ready-made sizes dispatch promptly after the 3-Point Quality Assurance Check. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Other shipping methods and rates, if available, are confirmed at checkout.</p><p><a href="/size-guide">Check your measurements</a> · <a href="/shipping">Shipping rates and timing</a> · <a href="/ready-to-ship">All ready-to-ship outfits</a></p>',
  },
  {
    path: '/collections/silk-sarees',
    category: 'collection:silk-sarees',
    title: 'Silk Sarees Online USA | Wedding & Festive | LuxeMia',
    description: 'Shop silk & silk-blend sarees for Indian weddings, receptions and pujas. Optional blouse stitching & U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'Silk Sarees',
    content: `
      <p>Browse silk sarees listed for weddings, receptions, pujas and festive celebrations. Each product page states the supplied fabric details so you can compare drape, finish, work and blouse options before ordering.</p>
      <h2>How should I choose a silk saree online?</h2>
      <p>Compare the exact fabric composition, weight, border, embellishment and blouse details on each listing. Silk sarees vary in fiber composition, so LuxeMia states the information supplied for each product.</p>
      <p><a href="/sarees">Browse all sarees</a> or <a href="/contact">contact LuxeMia</a> for help choosing a wedding saree.</p>
    `,
  },
  {
    path: '/collections/kanchipuram-sarees',
    category: 'collection:kanchipuram-sarees',
    title: 'Kanchipuram Sarees Online | Wedding Sarees | LuxeMia',
    description: 'Explore Kanchipuram and Kanjivaram sarees for South Indian weddings. Review each product listing for its stated fabric, weave, zari, blouse and availability details.',
    h1: 'Kanchipuram Sarees',
    content: `
      <p>This collection shows sarees whose current product information identifies them as Kanchipuram, Kanjivaram or Kanjeevaram. Review the exact listing before ordering.</p>
      <h2>How does LuxeMia describe Kanchipuram sarees?</h2>
      <p>We only describe fiber, weaving or embellishment details when the supplied product information supports those statements. Each listing will state the known fabric, blouse inclusion and work details.</p>
      <p><a href="/sarees">Browse all sarees</a> or <a href="/contact">tell us what you need</a>.</p>
    `,
  },
  {
    path: '/collections/manthrakodi-sarees',
    category: 'collection:manthrakodi-sarees',
    title: 'Manthrakodi Sarees for Kerala Christian Weddings | LuxeMia',
    description: 'Shop Manthrakodi sarees for Kerala Christian weddings. Browse bridal sarees with clearly stated fabric, border, blouse and product details for U.S. delivery.',
    h1: 'Manthrakodi Sarees',
    content: `
      <p>This collection shows current listings identified for Manthrakodi sarees associated with Kerala Christian wedding traditions. Review each product page for the exact fabric, border, blouse and availability details.</p>
      <h2>What is a Manthrakodi?</h2>
      <p>In many Kerala Christian wedding traditions, the Manthrakodi is the saree presented to the bride by the groom or his family and blessed as part of the ceremony. Customs differ, so shoppers should follow their own family and church requirements.</p>
      <p><a href="/sarees">Browse all sarees</a> or <a href="/contact">ask for help comparing current listings</a>.</p>
    `,
  },
  {
    path: '/collections/bridal-party-outfits',
    category: 'collection:bridal-party-outfits',
    title: 'Indian Bridesmaid & Maid of Honor Outfits | LuxeMia',
    description: 'Shop Indian bridesmaid and maid of honor outfits. Explore coordinated lehengas, sarees and suits for the bride’s attendants, with styling support.',
    h1: 'Bridesmaid & Maid of Honor Outfits',
    content: `
      <p>Coordinate the women standing with the bride without requiring everyone to wear the identical outfit. Browse lehengas, sarees and suits selected for bridesmaids and the maid or matron of honor.</p>
      <h2>How should Indian bridesmaid outfits coordinate?</h2>
      <p>Start with a shared color family, fabric weight or embroidery detail, then choose silhouettes suited to each bridesmaid. The maid or matron of honor can wear a deeper shade or more detailed border within the same palette.</p>
      <p><a href="/wedding-party-orders">Plan a wedding party order</a> or <a href="/contact">contact LuxeMia</a> for help.</p>
    `,
  },
  {
    path: '/collections/bollywood-inspired-indian-outfits',
    category: 'collection:bollywood-inspired-indian-outfits',
    title: 'Bollywood-Inspired Indian Outfits & Sarees | LuxeMia',
    description: 'Shop Bollywood-inspired Indian outfits, sarees and lehengas influenced by memorable celebrity style moments for weddings, receptions and parties.',
    h1: 'Bollywood-Inspired Indian Outfits',
    content: `
      <p>Discover sarees, lehengas and festive Indian outfits selected for cinematic glamour and contemporary occasion style.</p>
      <h2>Are these outfits endorsed by Bollywood celebrities?</h2>
      <p>No. LuxeMia offers independent fashion interpretations inspired by broader Bollywood and red-carpet style directions. Celebrity names describe style inspiration only; no affiliation or endorsement is implied.</p>
      <p><a href="/sarees">Browse sarees</a>, <a href="/lehengas">browse lehengas</a> or <a href="/contact">contact LuxeMia</a>.</p>
    `,
  },
  {
    path: '/menswear',
    category: 'menswear',
    title: getIndexableRouteSeo('/menswear').title,
    description: getIndexableRouteSeo('/menswear').description,
    h1: getIndexableRouteSeo('/menswear').h1,
    content: `
      <p>Discover sherwanis, kurta sets and Indo-Western menswear. Review each product page for the exact fabric, work, included pieces, sizes, tailoring options and current availability.</p>
      <h2>Custom Plus-Size Kurta Pajama and Nehru-Jacket Sets</h2>
      <p>Select active listings state plus-size custom stitching and include a kurta, pajama and Nehru jacket. When comparing a men's plus-size kurta pajama with matching jacket for a wedding guest or cocktail night, or a big-and-tall Nehru-jacket look, confirm the exact fabric, measurement process, set contents and event timing on the product page before ordering.</p>
      <h2>Shop Menswear by Style</h2>
      <ul>
        <li><a href="/menswear?sub=sherwani">Sherwanis</a> — Regal wedding sherwanis for the groom</li>
        <li><a href="/menswear?sub=kurta-pajama">Kurta Pajama Sets</a> — Classic & comfortable ethnic wear</li>
        <li><a href="/menswear?sub=modi-jacket">Modi Jackets</a> — Tailored Nehru-style jackets</li>
        <li><a href="/menswear?sub=indo-western">Indo Western</a> — Modern fusion silhouettes</li>
        <li><a href="/menswear?sub=bandhgala">Bandhgala Suits</a> — Tailored formal jackets</li>
      </ul>
      <h2>Shop Menswear by Fabric</h2>
      <ul>
        <li><a href="/menswear?sub=silk-menswear">Silk Sherwanis</a> — Luxurious & traditional</li>
        <li><a href="/menswear?sub=raw-silk">Raw Silk Sherwanis</a> — Premium & textured</li>
        <li><a href="/menswear?sub=jacquard">Jacquard Sherwanis</a> — Woven patterns</li>
        <li><a href="/menswear?sub=velvet-menswear">Velvet Sherwanis</a> — Rich & regal for winter weddings</li>
        <li><a href="/menswear?sub=cotton-menswear">Cotton Kurtas</a> — Breathable & comfortable</li>
        <li><a href="/menswear?sub=brocade">Brocade Sherwanis</a> — Ornate & traditional</li>
      </ul>
      <h2>Shop Menswear by Occasion</h2>
      <ul>
        <li><a href="/menswear?sub=wedding">Wedding Sherwanis</a> — Groom & groomsmen</li>
        <li><a href="/menswear?sub=engagement">Engagement Sherwanis</a> — Statement pieces</li>
        <li><a href="/menswear?sub=reception">Reception Sherwanis</a> — Glamorous evening looks</li>
        <li><a href="/menswear?sub=festive">Festive Menswear</a> — Diwali, Eid & celebrations</li>
      </ul>
      <h2>Shop Menswear by Color</h2>
      <ul>
        <li><a href="/menswear?sub=cream">Cream Sherwanis</a></li>
        <li><a href="/menswear?sub=beige">Beige Sherwanis</a></li>
        <li><a href="/menswear?sub=gold">Gold Sherwanis</a></li>
        <li><a href="/menswear?sub=black">Black Sherwanis</a></li>
        <li><a href="/menswear?sub=navy">Navy Sherwanis</a></li>
        <li><a href="/menswear?sub=maroon">Maroon Sherwanis</a></li>
        <li><a href="/menswear?sub=wine">Wine Sherwanis</a></li>
      </ul>
      <h2>Wedding Party & NRI Menswear</h2>
      <ul>
        <li><a href="/menswear?sub=groom">Groom Sherwanis</a> — The main character of the day</li>
        <li><a href="/menswear?sub=groomsmen">Groomsmen Sherwanis</a> — Coordinated looks for the wedding party</li>
        <li><a href="/menswear?sub=nri-wedding">NRI Wedding Menswear</a> — Destination wedding appropriate</li>
      </ul>
      <h2>Shop Menswear by Price</h2>
      <ul>
        <li><a href="/menswear?sub=under-200">Menswear Under $200</a> — Indian ethnic wear</li>
        <li><a href="/menswear?sub=premium-300-plus">Premium Menswear $300+</a> — Designer & heavily embellished</li>
      </ul>
      <h2>Sherwanis for Grooms</h2>
      <p>Browse sherwanis for grooms and wedding guests. Fabric, embroidery, set contents and sizing vary by product, so review the exact listing before ordering.</p>
      <h2>Kurta Sets & Indo-Western</h2>
      <p>Explore kurta pajama sets and Indo-Western styles for festive gatherings and wedding events. Check the exact material, set contents, measurements and availability on each product page.</p>
    `,
  },
  {
    path: '/jewelry',
    category: 'jewelry',
    title: getIndexableRouteSeo('/jewelry').title,
    description: getIndexableRouteSeo('/jewelry').description,
    h1: getIndexableRouteSeo('/jewelry').h1,
    content: `
      <p>Discover Kundan-style, polki-style and bridal necklace sets. Review each product page for the exact materials, finish, stones or accents, included pieces, closure and measurements.</p>
      <h2>Shop Jewelry by Type</h2>
      <ul>
        <li><a href="/jewelry?sub=necklace-set">Necklace Sets</a> — Review each listing for exact set contents</li>
        <li><a href="/jewelry?sub=choker">Chokers</a> — Close-fitting statement necklaces</li>
        <li><a href="/jewelry?sub=bridal-set">Bridal Sets</a> — Included pieces vary by product</li>
      </ul>
      <h2>Shop Jewelry by Price</h2>
      <ul>
        <li><a href="/jewelry?sub=under-100">Jewelry Under $100</a></li>
        <li><a href="/jewelry?sub=premium-100-plus">Jewelry $100+</a></li>
      </ul>
      <h2>Why Choose Kundan Jewelry for Your Wedding?</h2>
      <p>Kundan and polki are design terms that may be used for different materials and finishes. Do not assume a listing contains diamonds, precious metal, hand-set stones or a particular technique unless the product page states it.</p>
    `,
  },
  {
    path: '/kids',
    category: 'kids',
    title: getIndexableRouteSeo('/kids').title,
    description: getIndexableRouteSeo('/kids').description,
    h1: getIndexableRouteSeo('/kids').h1,
    content: `
      <p>Indian ethnic outfits for boys and girls — kurta pajama and salwar sets. Review each listing for fabric, included pieces, size options and current availability.</p>
      <h2>Shop Kids by Style</h2>
      <ul>
        <li><a href="/kids?sub=salwar-set">Salwar Sets</a> — Review the listing for included pieces and size options</li>
        <li><a href="/kids?sub=kurta-pajama">Kurta Pajama Sets</a> — Review the listing for included pieces and size options</li>
      </ul>
      <h2>Shop Kids by Occasion</h2>
      <ul>
        <li><a href="/kids?sub=festive">Festive Outfits</a> — Diwali and celebration wear</li>
        <li><a href="/kids?sub=wedding">Wedding Outfits</a> — Ceremonies and wedding-guest looks for kids</li>
      </ul>
      <h2>Kids' Sizing and Fit</h2>
      <p>Check the size options and any measurements on the selected product page against your child's current measurements. Contact LuxeMia before ordering if sizing is unclear or your child is between sizes.</p>
    `,
  },
  {
    path: '/videos',
    title: getIndexableRouteSeo('/videos').title,
    description: getIndexableRouteSeo('/videos').description,
    h1: getIndexableRouteSeo('/videos').h1,
    content: `
      <p>Every LuxeMia listing with a video, in one place. Watch the drape, flair and embroidery in motion, then shop the exact piece from its product page.</p>
      <h2>Why Shop by Video?</h2>
      <p>Photos flatten drape and movement. Product videos show how a lehenga flares in a twirl, how a saree pallu falls, and how embroidery catches the light — the details that matter before you order.</p>
    `,
  },
  {
    path: '/blog',
    title: 'Fact-Checked Indian Ethnic Wear Guides | LuxeMia',
    description: 'Source-based guides to Indian clothing terms, sizing, textiles, cultural context and occasionwear for shoppers in LuxeMia’s supported countries.',
    h1: 'Fact-Checked Indian Ethnic Wear Guides',
    content: `
      <p>Source-reviewed guides to Indian clothing terms, measurements, textiles, cultural context and occasionwear for shoppers in LuxeMia’s supported countries.</p>
      <p>The current article and topic lists are generated from the same published data used by the site.</p>
    `,
  },







  {
    path: '/collections',
    category: 'all',
    title: 'Shop Indian Wedding & Festive Collections | LuxeMia',
    description: 'Shop Indian bridal lehengas, Banarasi sarees, Anarkali & sharara suits, menswear and couple sets online. Orders at $150+ may qualify for free standard shipping.',
    h1: 'All Collections',
    content: `
      <p>Browse our curated collections of Indian ethnic wear, thoughtfully organized for every occasion.</p>
      <h2>Shop Suits by Style</h2>
      <ul>${renderReviewedShoppingLinks('suits')}</ul>
      <h2>Explore Saree Collections</h2>
      <ul>${renderReviewedShoppingLinks('sarees')}</ul>
      <ul>
        <li><a href="/lehengas">Bridal Lehengas</a> — Bridal wear for your special day</li>
        <li><a href="/sarees">Wedding Sarees</a> — Elegant sarees for wedding celebrations</li>
        <li><a href="/suits">Salwar Kameez</a> — Anarkali, sharara & palazzo suits</li>
        <li><a href="/menswear">Menswear</a> — Sherwanis, kurta sets & Indo-western</li>
        <li><a href="/collections/sharara-suits">Sharara Suits</a> — Wedding and festive sharara sets</li>

        <li><a href="/collections/anarkali-suits">Anarkali Suits</a> — Anarkali styles for weddings and party wear</li>
        <li><a href="/collections/bridal-lehengas">Bridal Lehengas</a> — Indian wedding lehenga styles</li>
        <li><a href="/collections/party-wear-lehengas">Party-Wear Lehengas</a> — Festive lehenga choli styles</li>
      </ul>
    `,
  },
  {
    path: '/collections/customizable-indian-outfits',
    category: 'customizable',
    title: 'Customizable Indian Outfits & Custom Colors | LuxeMia',
    description: 'Review listed fit and color choices. Custom stitching delivery takes 15–18 business days total after complete details are confirmed; additional colors require written confirmation.',
    h1: 'Customizable Indian Outfits',
    content: `
      <p>Review supplied construction and available options on each listing. Fit adjustments and additional colors are requests requiring confirmation, not guaranteed unlisted options.</p>
      <h2>How does a LuxeMia custom order work?</h2>
      <ol>
        <li>Send the exact product link, requested color, event date, and delivery country.</li>
        <li>LuxeMia confirms fabric availability, timing, and the measurements required for that design.</li>
        <li>${escapeHtml(ALTERATION_TIMING_NOTICE)}</li>
      </ol>
      <p>Other design changes are not included unless LuxeMia confirms them in writing. Rush delivery is not guaranteed. ${CUSTOM_RETURN_SUMMARY}</p>
      <h2>Current shipping availability</h2>
      <p>Checkout accepts addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Applicable taxes are calculated at checkout.</p>
      <p><a href="/contact">Contact LuxeMia</a> | <a href="/sizing-measurements-guide">Measurement guide</a> | <a href="/returns">Returns policy</a></p>
    `,
  },
  {
    path: '/products',
    title: 'All Products | Shop Indian Ethnic Wear Online | LuxeMia',
    description: 'Browse all products at LuxeMia. Designer lehengas, silk sarees, salwar suits, sherwanis & more. Tracked shipping to seven supported countries.',
    h1: 'All Products',
    content: `
      <p>Explore our complete collection of Indian ethnic wear. Designer lehengas, silk sarees, salwar suits, sherwanis and more — all with U.S. standard shipping at $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>
      <h2>Shop by Category</h2>
      <p>Browse our full catalog organized by type: <a href="/lehengas">Lehengas</a>, <a href="/sarees">Sarees</a>, <a href="/suits">Salwar Kameez</a>, and <a href="/menswear">Menswear</a>. Use filters to sort by price, color, fabric, and occasion.</p>
      <p>Pieces ship with tracking to addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>
    `,
  },
  {
    path: '/collections/bridal-lehengas',
    commercialLanding: 'bridal-lehengas',
    title: getIndexableRouteSeo('/collections/bridal-lehengas').title,
    description: getIndexableRouteSeo('/collections/bridal-lehengas').description,
    h1: getIndexableRouteSeo('/collections/bridal-lehengas').h1,
    content: `<p>Browse current bridal lehengas for Indian wedding celebrations. Each listed design can differ in color, fabric, embroidery, included choli or dupatta pieces, size options and availability.</p>
      <h2>Compare Bridal Lehenga Details Before Ordering</h2>
      <p>Use the product grid to compare current styles, then open the exact listing to confirm the supplied fabric, work, included pieces, measurements and selected option. A category label does not confirm the construction or contents of every design.</p>
      <h3>Plan for a Wedding Date</h3>
      <p>For an event with a fixed date, review the selected product details and current policy information before ordering. Use the <a href="/size-guide">size guide</a> to compare measurements and <a href="/shipping">U.S. shipping information</a> for planning details.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>`,
  },
  {
    path: '/collections/sharara-suits',
    commercialLanding: 'sharara-suits',
    title: getIndexableRouteSeo('/collections/sharara-suits').title,
    description: getIndexableRouteSeo('/collections/sharara-suits').description,
    h1: getIndexableRouteSeo('/collections/sharara-suits').h1,
    content: `
      <h2>${escapeHtml(BUYING_GUIDES.sharara.heading)}</h2>
      ${renderShararaBuyingGuideHtml()}
      <p>Shop sharara suits online for mehendi, sangeet, wedding-guest looks and festive celebrations, and open each listing for its exact included pieces, size options and current availability.</p>
    `,
  },
  {
    path: '/collections/gharara-suits',
    commercialLanding: 'gharara-suits',
    title: getIndexableRouteSeo('/collections/gharara-suits').title,
    description: getIndexableRouteSeo('/collections/gharara-suits').description,
    h1: getIndexableRouteSeo('/collections/gharara-suits').h1,
    content: `<p>Find a gharara suit set online for wedding celebrations, festive gatherings and evening events. Compare embellished styles by color, fabric and size, then confirm the kurti, bottoms and dupatta included in your chosen design. U.S. orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>
      <h2>Choose a Gharara Set by Color, Work and Included Pieces</h2>
      <p>Compare currently listed colors, fabrics, work and price, then confirm the supplied included pieces, size options and availability on the individual product page. Product details—not a style name alone—are the reliable specification for every outfit.</p>
      <h3>Size and Delivery Planning</h3>
      <p>For a fixed event date, compare your measurements with the selected listing before ordering. Review the <a href="/size-guide">size guide</a>, <a href="/shipping">U.S. shipping information</a> and <a href="/suits">all current suits</a> for planning and comparison.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>`,
  },
  {
    path: '/collections/anarkali-suits',
    commercialLanding: 'anarkali-suits',
    title: getIndexableRouteSeo('/collections/anarkali-suits').title,
    description: getIndexableRouteSeo('/collections/anarkali-suits').description,
    h1: getIndexableRouteSeo('/collections/anarkali-suits').h1,
    content: `<p>Browse current Anarkali suits for wedding events, festive gatherings and party wear. The available sets can differ in fabric, embroidery, length and included pieces, so use the exact product page to compare the supplied specifications before ordering.</p>
      <h2>Compare Anarkali Suit Fabric, Work and Fit</h2>
      <p>Compare current colors, stated fabric, embroidery or work, price and available options in the product grid. Confirm whether the selected set includes a dupatta, bottoms or lining, plus the listed size and current availability.</p>
      <h3>Plan for a Wedding or Celebration</h3>
      <p>For an event with a fixed date, review the selected listing and <a href="/shipping">U.S. shipping information</a> before ordering. Use the <a href="/size-guide">size guide</a> to compare measurements and browse <a href="/suits">all current suits</a> for additional styles.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>`,
  },
  {
    path: '/collections/party-wear-lehengas',
    commercialLanding: 'party-wear-lehengas',
    title: getIndexableRouteSeo('/collections/party-wear-lehengas').title,
    description: getIndexableRouteSeo('/collections/party-wear-lehengas').description,
    h1: getIndexableRouteSeo('/collections/party-wear-lehengas').h1,
    content: `<p>Browse current party-wear lehengas for receptions, festive events and celebrations. Available designs can differ in silhouette, color, fabric, work, included choli or dupatta pieces, size options and availability.</p>
      <h2>Compare Party-Wear Lehenga Details Before Ordering</h2>
      <p>Use the product grid to compare currently listed styles, then open the selected product page to confirm its supplied fabric, embroidery or work, included pieces, measurements and available option. Do not assume construction or package contents from the category alone.</p>
      <h3>Plan for a Reception or Festive Event</h3>
      <p>For a time-sensitive event, review the selected listing and <a href="/shipping">U.S. shipping information</a> before ordering. Use the <a href="/size-guide">size guide</a> and browse <a href="/lehengas">all current lehengas</a> to compare styles.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>`,
  },
  {
    path: '/collections/wedding-sarees',
    commercialLanding: 'wedding-sarees',
    title: getIndexableRouteSeo('/collections/wedding-sarees').title,
    description: getIndexableRouteSeo('/collections/wedding-sarees').description,
    h1: getIndexableRouteSeo('/collections/wedding-sarees').h1,
    content: `<p>Explore sarees for wedding guests and receptions. Compare the listed fabric, weave or work, blouse details and current availability. Open your chosen design to check its exact included pieces and options.</p>
      <h2>Sarees for Wedding Guests and Receptions</h2>
      <p>Use the current product grid to compare designs, then verify the selected listing’s fabric wording, blouse details and available options. A category label does not confirm that every saree has the same construction or included pieces.</p>
      <h3>Plan Size and Delivery for a Wedding Event</h3>
      <p>Read the <a href="/size-guide">size guide</a> and the selected product details before ordering for a fixed date. Review <a href="/shipping">U.S. shipping information</a> and browse <a href="/sarees">all current sarees</a> for additional comparison.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>`,
  },
  {
    path: '/collections/designer-sarees',
    commercialLanding: 'designer-sarees',
    title: getIndexableRouteSeo('/collections/designer-sarees').title,
    description: getIndexableRouteSeo('/collections/designer-sarees').description,
    h1: getIndexableRouteSeo('/collections/designer-sarees').h1,
    content: `<p>Browse current designer saree listings for receptions, parties and celebrations. The word “designer” describes a category or style label; it does not by itself confirm a particular maker, fabric, production method or included piece. Use the exact product page as the source of truth.</p>
      <h2>Compare Designer Saree Fabric, Work and Blouse Details</h2>
      <p>Use the product grid to compare currently listed colors, stated fabric, embroidery or work, price and available options. Open the selected listing to verify its blouse details, dimensions, included pieces and current availability before ordering.</p>
      <h3>Plan for a Reception or Celebration</h3>
      <p>For a fixed event date, review the selected listing and <a href="/shipping">U.S. shipping information</a> before ordering. Use the <a href="/size-guide">size guide</a> and browse <a href="/sarees">all current sarees</a> to compare styles.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>`,
  },
  {
    path: '/collections/reception-outfits',
    title: 'Reception Outfits | Glamorous Party Wear | LuxeMia',
    description: 'Shop reception outfits at LuxeMia. Glamorous gowns, designer lehengas & contemporary ethnic wear for wedding receptions. Stand out at every event.',
    h1: 'Reception Outfits Collection',
    content: '<p>Make a statement at wedding receptions with our glamorous collection. Designer lehengas, contemporary gowns, and elegant ethnic wear for the modern woman.</p>',
  },
  {
    path: '/collections/festive-wear',
    title: 'Festive Wear | Diwali, Eid & Celebration Outfits | LuxeMia',
    description: 'Shop festive wear at LuxeMia. Beautiful Indian outfits for Diwali, Eid & celebrations. Sarees, lehengas, suits & more.',
    h1: 'Festive Wear Collection',
    content: '<p>Celebrate every occasion in style with our festive wear collection. Beautiful sarees, lehengas, and suits perfect for Diwali, Eid, and all your special celebrations.</p>',
  },

  {
    path: '/size-guide',
    title: sizeGuideTitle,
    description: sizeGuideDescription,
    h1: 'Indian Clothing Size Guide',
    content: '<p>Indian clothing does not follow one reliable universal conversion. Take current body measurements, then compare every relevant number with the size, stitching and construction details on the exact product page.</p><p><a href="/sizing-measurements-guide">Use the printable measurement worksheet</a> and contact LuxeMia before ordering if the listing is unclear.</p>',
  },
  {
    path: '/sizing-measurements-guide',
    title: measurementTitle,
    titleMaxLength: 60,
    description: measurementDescription,
    h1: 'Indian Clothing Measurement Guide',
    contentIncludesH1: true,
    schemas: [MEASUREMENT_HOW_TO_SCHEMA],
    content: measurementHtml,
  },
  {
    path: '/care-guide',
    title: 'Indian Clothing Care Guide: Silk & Zari Care | LuxeMia',
    description: 'Care for sarees, lehengas, suits and embellished Indian clothing without one-size-fits-all washing claims. Start with the exact label and product instructions.',
    h1: 'Indian Clothing Care Guide',
    content: '<p>Fabric names alone do not reveal every fiber, dye, lining, adhesive or embellishment. Begin with the care label and exact product instructions.</p><p>If instructions are missing or conflict, ask a qualified cleaner to inspect the garment before treatment. Store items clean and completely dry, away from direct light, heat and damp.</p>',
  },
  {
    path: '/faq',
    title: 'Frequently Asked Questions | LuxeMia',
    description: 'Find answers to common questions about LuxeMia shipping, U.S. return deadlines and costs, covered order issues, cancellations, sizing, product details and payment.',
    h1: 'Frequently Asked Questions',
    schemas: [FAQ_PAGE_SCHEMA],
    content: `<p>Find answers to common questions about LuxeMia orders, shipping, U.S. return deadlines and costs, covered order issues, sizing, product details and payment.</p>
      <h2>Where does LuxeMia ship?</h2>
      <p>LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.</p>
      <h2>How long does LuxeMia shipping take?</h2>
      <p>${escapeHtml(SHIPPING_TIMING_NOTICE)}</p>
      <h2>How should I choose a LuxeMia size?</h2>
      <p>Take current body measurements and compare them with the size options and details on the exact product page. Contact LuxeMia before ordering if the listing is unclear.</p>
      <h2>What is LuxeMia’s return policy?</h2>
      <p>${escapeHtml(RETURN_POLICY_FAQ_ANSWER)}</p>
      <h2>Can I cancel a LuxeMia order?</h2>
      <p>Email hello@luxemia.shop with your order number as soon as possible. Cancellations within 24 hours of ordering receive a full refund. After 24 hours, requests are considered case by case and cancellation may not be possible. If cancellation is possible, the refund is reduced only by non-recoverable supplier costs, which will be disclosed before proceeding. This policy does not limit rights or remedies that cannot legally be excluded.</p>
`,
  },
  {
    path: '/shipping',
    title: 'Shipping Policy & International Rates | LuxeMia',
    description: 'Review tracked shipping rates for seven countries, plus processing, carrier transit, customs, duties, tracking and event-date guidance.',
    h1: 'Shipping Policy & International Rates',
    content: `
      <p>LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa and Mauritius. Processing time happens before carrier transit, and checkout shows the final available service and converted amount where supported.</p>
      <h2>Standard shipping rates</h2>
      <h3>United States</h3>
      <ul><li>$14.99 below $150</li><li>Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility</li></ul>
      <h3>Canada and the United Kingdom</h3>
      <ul><li>$24.99 below $299</li><li>Orders at $299+ may qualify for free standard shipping; checkout confirms eligibility</li></ul>
      <h3>Australia and New Zealand</h3>
      <ul><li>$29.99 below $349</li><li>Orders at $349+ may qualify for free standard shipping; checkout confirms eligibility</li></ul>
      <h3>South Africa</h3><p>$49.99 per order.</p>
      <h3>Mauritius</h3><p>$59.99 per order.</p>
      <h2>U.S. delivery timing</h2>
      <p>${escapeHtml(SHIPPING_TIMING_NOTICE)}</p>
      <h2>Processing and carrier transit</h2>
      <p>${escapeHtml(SHIPPING_PROCESSING_NOTICE)}</p>
      <p>${escapeHtml(SHIPPING_TIMING_NOTICE)} Review the exact product page for any requested alterations or finishing, or see our <a href="/alterations">Alterations &amp; $20 Fit Credit Policy</a>.</p>
      <h2>Carriers and order consolidation</h2>
      <p>Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Other shipping methods and rates, if available, are confirmed at checkout. Multi-item orders are normally consolidated; contact LuxeMia before ordering if you need a separately quoted split shipment.</p>
      <h2>Customs and duties</h2>
      <p>${escapeHtml(DESTINATION_IMPORT_NOTICE)}</p>
    `,
  },
  {
    path: '/ready-to-ship',
    category: 'ready-to-ship',
    title: 'Ready-to-Ship Indian Ethnic Wear | LuxeMia',
    description: 'Shop stocked Indian sarees, lehengas, suits and menswear. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Check available shipping methods and rates at checkout.',
    h1: 'Ready-to-Ship Indian Ethnic Wear',
    content: `
      <p>Ready to Ship means the style is stocked and currently purchasable; it does not mean same-day dispatch or a finished, wearable outfit. Orders ship from India. Ready-to-Ship means the item is stocked; ready-made sizes dispatch promptly after our 3-Point Quality Assurance Check. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. Other shipping methods and rates, if available for your address and order, are shown at checkout. Timing is an estimate, not a guarantee. Each listing states the supplied construction and included pieces; fabric-only selections require separate local tailoring before wearing.</p>
      <h2>Stocked selections and custom selections</h2>
      <p>Some stocked products also offer a Custom Size, Custom Stitching or Made-to-Measure selection. Requested fit changes require additional processing and use the timing stated on the product page; no new garment production is promised.</p>
      <h2>Processing and carrier transit are separate</h2>
      <p>Order processing happens before dispatch. Carrier transit begins after the parcel is accepted by the carrier. Confirm the selected size, included pieces and any custom option before ordering for a fixed event date.</p>
      <h2>Shipping rates and timing</h2>
      <p><a href="/shipping">View route-based rates</a> for the United States, Canada, United Kingdom, Australia, New Zealand, South Africa and Mauritius.</p>
    `,
  },
  {
    path: '/pages/shipping-customs',
    title: 'International Shipping, Duties & Customs | LuxeMia',
    description: 'Review international shipping, duties, customs, brokerage and tracking guidance for all seven LuxeMia destination countries.',
    h1: 'International Shipping, Duties & Customs',
    content: `
      <p>${escapeHtml(SHIPPING_ORIGIN_NOTICE)} Tracked shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa and Mauritius.</p>
      <h2>Duties, taxes and brokerage</h2>
      <p>${escapeHtml(DESTINATION_IMPORT_NOTICE)}</p>
      <h2>Carrier routing</h2>
      <p>LuxeMia may compare qualified carriers and consolidation services by destination, parcel weight, dimensions, customs requirements and cost. A standard rate does not guarantee a particular carrier.</p>
      <h2>Processing and delivery</h2>
      <p>${escapeHtml(SHIPPING_TIMING_NOTICE)} Review the product page for requested alterations or finishing.</p>
      <h2>Questions?</h2>
      <p>Contact <a href="mailto:hello@luxemia.shop">hello@luxemia.shop</a> before ordering if a customs, timing or checkout detail is unclear, or review the <a href="/shipping">Shipping Policy</a>.</p>
    `,
  },
  {
    path: '/returns',
    schemas: [generateReturnPolicySchema()],
    title: 'Returns, Quality Guarantee & Cancellations | LuxeMia',
    description: RETURN_POLICY_SEO_DESCRIPTION,
    h1: 'Returns, Quality Guarantee & Cancellations',
    content: `<p>Last updated: ${escapeHtml(RETURN_POLICY_UPDATED)}</p>
      <p>Orders ship from India after our 3-Point Quality Assurance Check. ${escapeHtml(US_RETURNS_SHORT_SUMMARY)}</p>
      ${RETURN_POLICY_SECTIONS.map(({ heading, paragraphs }) => `<h2>${escapeHtml(heading)}</h2>${paragraphs.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')}`).join('')}
      <h2>Our 3-Point Quality Assurance Check</h2><p>${escapeHtml(QUALITY_ASSURANCE_SUMMARY)}</p>
      <h2>Covered Order Issues, Including Custom Items</h2><p>${escapeHtml(COVERED_ORDER_ISSUE_ANSWER)}</p>
      <h2>Fit Adjustments &amp; $20 Local Alteration Credit</h2><p>${escapeHtml(ALTERATION_CREDIT_SUMMARY)}</p>
      <h2>Order cancellations</h2><p>Email hello@luxemia.shop with your order number as soon as possible. Cancellations within 24 hours of ordering receive a full refund. After 24 hours, requests are considered case by case and cancellation may not be possible. If cancellation is possible, the refund is reduced only by non-recoverable supplier costs, which will be disclosed before proceeding. This policy does not limit rights or remedies that cannot legally be excluded.</p>`,
  },
  {
    path: '/alterations',
    title: 'Alterations, Fit Guarantee & $20 Credit | LuxeMia',
    description: 'Learn about the 2-inch internal seam allowance, eligible $20 USD Local Alteration Credit, up-to-3-business-day handling for requested finishing, and U.S. carrier transit estimates.',
    h1: 'Alterations, Seam Allowance & $20 Fit Credit',
    schemas: [ALTERATIONS_FAQ_SCHEMA],
    content: `<p>Every custom-stitched LuxeMia blouse, choli, and suit top includes a <strong>2-inch (5 cm) internal seam allowance on both side seams</strong> where garment construction permits so any local tailor in the US, UK, or Canada can easily let out or take in the fit.</p><h2>$20 Local Alteration Credit</h2><p>If your custom-stitched blouse or suit needs a minor local posture or fit adjustment after delivery, LuxeMia reimburses up to <strong>$20 USD in store credit</strong> when you email your LuxeMia order number and a clear photo of your local tailor’s receipt to <a href="mailto:hello@luxemia.shop">hello@luxemia.shop</a> within 14 days of delivery.</p><h2>Tailoring &amp; Delivery Windows</h2><p>${escapeHtml(SHIPPING_TIMING_NOTICE)}</p><p>For an event date, compare the available shipping methods at checkout and confirm the selected product option before ordering. Read our <a href="/shipping">Shipping Policy</a> and <a href="/returns">Returns &amp; Quality Guarantee</a>, or contact our Philadelphia, PA support desk at <a href="tel:+12153419990">+1-215-341-9990</a>.</p><h2>Alterations &amp; Fit Guarantee FAQs</h2><h3>How much internal seam allowance do LuxeMia custom-stitched outfits include?</h3><p>Custom-stitched LuxeMia blouses, cholis, and suit tops include a 2-inch (5 cm) internal seam allowance on both side seams where garment construction permits, giving any local tailor up to 4 inches of total let-out margin.</p><h3>How does the $20 Local Alteration Credit work?</h3><p>If your custom-stitched blouse, choli, or suit needs a minor local fit adjustment after delivery, email your LuxeMia order number and a clear photo of your local tailor’s itemized receipt to hello@luxemia.shop within 14 calendar days of delivery to receive up to $20 USD in LuxeMia store credit.</p><h3>How long do Custom Tailored outfits take to arrive compared with Ready-to-Ship?</h3><p>${escapeHtml(SHIPPING_TIMING_NOTICE)}</p>`,
  },
  {
    path: '/contact',
    title: 'Contact Us | LuxeMia',
    description: 'Contact LuxeMia with questions about orders, sizing or a product listing. Reach U.S.-based support by email, phone, WhatsApp or the contact form.',
    h1: 'Contact Us',
    content: '<p>Have questions about an order, sizing or a product listing? Reach U.S.-based support by email, phone, WhatsApp or the contact form.</p>',
  },
  // --- Additional routes previously missing from prerender ---
  {
    path: '/lookbook',
    title: 'Lookbook 2026: Indian Ethnic Wear Edits | LuxeMia',
    description: 'Explore the LuxeMia 2026 Lookbook — curated styling stories with wedding lehengas & festive ethnic wear. Editorial inspiration for the modern Indian wardrobe.',
    h1: 'Lookbook 2026',
    content: `
      <p>The LuxeMia 2026 Lookbook is a series of styling chapters that celebrate the modern Indian wardrobe — from intimate haldi mornings to grand reception nights.</p>
      <h2>Wedding Season</h2>
      <p>From the bride's grand lehenga to the groom's regal sherwani — curated ensembles for every wedding ceremony, from mehendi to reception.</p>
      <h2>Eid Collection</h2>
      <p>Celebrate in style with flowing shararas and elegant palazzo suits — graceful silhouettes in luxurious georgette, chinon, and net fabrics.</p>
      <h2>Festive Favorites</h2>
      <p>A curated mix of featured pieces across categories — versatile outfits for festive gatherings and celebrations.</p>
      <h2>His & Hers</h2>
      <p>Perfectly paired looks for couples — elegant kurta pajamas and jodhpuri suits alongside complementing lehengas and sharara sets.</p>
    `,
  },
  {
    path: '/about',
    title: 'About Our Indian Ethnic Wear Store | LuxeMia',
    description: 'Learn about LuxeMia, an online Indian ethnic wear store with clear product details, U.S.-based support, and tracked U.S. shipping.',
    h1: 'About LuxeMia',
    content: '<p>LuxeMia is an online Indian ethnic wear store shipping to addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. Product pages explain the available fabric, work, stitching status, sizing, and package contents for each listing.</p><p>USA-based customer support: hello@luxemia.shop or +1 215-341-9990.</p>',
  },

  {
    path: '/new-arrivals',
    category: 'all',
    title: 'New Arrivals | Latest Indian Wedding Wear | LuxeMia',
    description: 'Shop new Indian wedding lehengas, Banarasi sarees, Anarkali suits & groom menswear at LuxeMia. U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'New Arrivals',
    content: `
      <p>Browse recently added Indian ethnic wear, including lehengas, sarees, sharara sets, salwar suits, menswear, and jewelry with shipping to addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius.</p>
      <h2>What is new at LuxeMia?</h2>
      <p>This collection brings together LuxeMia's latest wedding, reception, festival, and special-occasion styles so shoppers can find newly added pieces in one place.</p>
      <p>U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is provided after dispatch.</p>
    `,
  },
  {
    path: '/indowestern',
    category: 'indowestern',
    title: getIndexableRouteSeo('/indowestern').title,
    description: getIndexableRouteSeo('/indowestern').description,
    h1: getIndexableRouteSeo('/indowestern').h1,
    content: `
      <h2>${escapeHtml(BUYING_GUIDES.indowestern.heading)}</h2>
      ${renderIndowesternBuyingGuideHtml()}
      <p>Explore fusion silhouettes, contemporary cuts, and ethnic embellishments across the current collection. Compare Indo-Western dresses and fusion wedding-guest outfits for receptions, sangeet, mehendi, and office Diwali parties, then open the exact listing for its fabric, embellishment, included pieces, sizes, and availability.</p>
    `,
  },
  {
    path: '/nri',
    title: 'Indian Ethnic Wear Online for U.S. Shoppers | LuxeMia',
    description: 'Shop Indian ethnic wear online for delivery to United States addresses. Compare exact product details, sizing and availability. Tracked shipping to seven supported countries.',
    h1: 'Indian Ethnic Wear Online for U.S. Shoppers',
    content: `
      <p>Browse lehengas, sarees, salwar kameez, menswear and jewelry available online for delivery to United States addresses.</p>
      <p><a href="/indian-ethnic-wear-usa">Shopping in the USA? Compare sarees, lehengas, shararas and USA delivery details.</a></p>
      <h2>Shipping to the United States</h2>
      <p>Shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is provided after dispatch. Review each product page for exact sizing, tailoring options and availability.</p>
    `,
  },
  {
    path: '/indian-ethnic-wear-usa',
    faqs: USA_LANDING_FAQS,
    category: 'all',
    title: USA_LANDING.title,
    description: USA_LANDING.description,
    h1: USA_LANDING.heading,
    content: `
      <p>${escapeHtml(USA_LANDING.intro)}</p>
      <h2>Before you order for USA delivery</h2>
      ${USA_LANDING.buyerDetails.map((detail) => `<h3>${escapeHtml(detail.heading)}</h3><p>${escapeHtml(detail.copy)}</p><p><a href="${detail.href}">${escapeHtml(detail.linkText)}</a></p>`).join('\n')}
      <h2>Shop Indian outfits for USA delivery</h2>
      <ul>${USA_LANDING.categories.map((category) => `<li><a href="${category.href}">${escapeHtml(category.label)}</a></li>`).join('')}</ul>
      <p><a href="/nri">NRI shopping guide: sizing, tailoring and international shopping questions</a></p>
    `,
  },


  {
    path: '/collections/diwali-outfits',
    category: 'occasion:diwali',
    title: 'Diwali Outfits — Current Festive Listings | LuxeMia',
    description: 'Shop festive Diwali sarees, embroidered lehengas, salwar suits & menswear for celebrations and pujas. U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'Diwali Outfits',
    content: `
      <p>This collection shows currently available products whose catalog title, product type, or tags explicitly mention Diwali, festive, or festival.</p>
      <h2>How to Choose</h2>
      <p>Use the guidance for your specific gathering, family, or community because customs and dress expectations vary. Open the exact listing to confirm fabric, work, included pieces, size options, price, and availability.</p>
      <h2>Browse Related Categories</h2>
      <ul>
        <li><a href="/lehengas">Lehengas</a></li>
        <li><a href="/sarees">Sarees</a></li>
        <li><a href="/suits">Suits</a></li>
        <li><a href="/indowestern">Indo-Western</a></li>
      </ul>
      <p>U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is emailed after dispatch.</p>
    `,
  },
  {
    path: '/collections/wedding-guest-outfits',
    faqs: WEDDING_GUEST_FAQS,
    // This description is 155 characters; the default 154 clamp would cut it to its first sentence.
    descriptionMaxLength: 160,
    category: 'occasion:wedding-guest',
    title: getIndexableRouteSeo('/collections/wedding-guest-outfits').title,
    description: getIndexableRouteSeo('/collections/wedding-guest-outfits').description,
    h1: 'Indian Wedding Guest Outfits',
    content: `
      <h2>Quick Answer</h2>
      <p>For an Indian wedding in the USA, choose a lehenga choli or Anarkali suit for the Sangeet and Mehendi, and a draped saree or Indo-Western gown for the ceremony or Reception. Check each listing for its available sizes and stitching options. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility.</p>
      <p>This collection shows currently available products whose catalog title, product type, or tags explicitly mention a wedding-guest role, bridesmaid role, sangeet, or reception.</p>
      <h2>How to Choose</h2>
      <p>Use the invitation and host guidance for dress code, color, and formality because wedding customs vary. Open the exact listing to confirm fabric, work, included pieces, size options, price, and availability.</p>
      <h2>Browse Related Categories</h2>
      <ul>
        <li><a href="/lehengas">Lehengas</a></li>
        <li><a href="/sarees">Sarees</a></li>
        <li><a href="/suits">Suits</a></li>
        <li><a href="/collections/mehendi-outfits">Mehendi Outfits</a></li>
      </ul>
      <p>U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is emailed after dispatch.</p>
    `,
  },
  {
    path: '/collections/mehendi-outfits',
    category: 'occasion:mehendi',
    title: 'Mehendi Ceremony Outfits — Current Listings | LuxeMia',
    description: 'Shop green, lime & festive mehendi outfits—lehengas, sharara suits and sarees for Indian wedding celebrations. Orders at $150+ may qualify for free standard shipping.',
    h1: 'Mehendi Ceremony Outfits',
    content: `
      <p>This collection shows currently available products whose catalog title, product type, or tags explicitly mention mehendi or mehndi.</p>
      <h2>How to Choose</h2>
      <p>Use the invitation and host guidance for dress code, color, and formality because event formats vary. Open the exact listing to confirm fabric, work, included pieces, size options, price, and availability.</p>
      <ul>
        <li><a href="/lehengas">Lehengas</a></li>
        <li><a href="/suits">Suits</a></li>
        <li><a href="/collections/wedding-guest-outfits">Wedding Guest Outfits</a></li>
      </ul>
      <p>U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is emailed after dispatch.</p>
    `,
  },
  {
    path: '/collections/haldi-outfits',
    category: 'occasion:haldi',
    title: 'Haldi Ceremony Outfits — Current Listings | LuxeMia',
    description: 'Shop yellow, mustard & marigold haldi ceremony outfits—sarees, lehengas and suits for Indian weddings. U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'Haldi Ceremony Outfits',
    content: `
      <p>This collection shows currently available products whose catalog title, product type, or tags explicitly mention haldi or turmeric.</p>
      <h2>How to Choose</h2>
      <p>Use the invitation and host guidance for dress code, color, and formality because event formats vary. Open the exact listing to confirm fabric, work, included pieces, size options, price, and availability.</p>
      <ul>
        <li><a href="/lehengas">Lehengas</a></li>
        <li><a href="/suits">Suits</a></li>
        <li><a href="/collections/mehendi-outfits">Mehendi Outfits</a></li>
      </ul>
      <p>U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is emailed after dispatch.</p>
    `,
  },
  {
    path: '/collections/eid-outfits',
    category: 'occasion:eid',
    title: 'Eid Outfits — Current Listings | LuxeMia',
    description: 'Shop embroidered Eid salwar suits, Anarkalis, sharara sets & chikankari styles for festive gatherings. U.S. orders at $150+ may qualify for free standard shipping; checkout confirms eligibility.',
    h1: 'Eid Outfits',
    content: `
      <p>This collection shows currently available products whose catalog title, product type, or tags explicitly mention Eid, Ramadan, or chikankari.</p>
      <h2>How to Choose</h2>
      <p>Use the guidance for your specific gathering, mosque, family, or community because dress expectations vary. Open the exact listing to confirm fabric, work, included pieces, size options, price, and availability.</p>
      <ul>
        <li><a href="/suits">Suits</a></li>
        <li><a href="/lehengas">Lehengas</a></li>
        <li><a href="/collections/wedding-guest-outfits">Wedding Guest Outfits</a></li>
      </ul>
      <p>U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Confirm timing before ordering for a fixed date.</p>
    `,
  },
  {
    path: '/wedding-party-orders',
    title: 'Indian Wedding Party & Group Outfit Orders | LuxeMia',
    description: 'Coordinate Indian wedding outfits for bridesmaids, groomsmen and family groups. Tell LuxeMia your event date, palette, sizes and budget.',
    h1: 'Wedding Party & Group Orders',
    content: '<p>Coordinate Indian wedding outfits for bridesmaids, groomsmen and family groups across multiple sizes, colors and events. Send LuxeMia your wedding date, group size, palette and budget for personalized help.</p>',
  },
  {
    path: '/style-quiz',
    title: 'Style Quiz — Find Your Perfect Indian Outfit | LuxeMia',
    description: 'Take the LuxeMia style quiz to discover your perfect Indian outfit. Personalized recommendations based on your taste, occasion & budget.',
    h1: 'Style Quiz',
    content: '<p>Discover your signature ethnic style. Answer a few questions and we\'ll recommend the perfect lehenga, saree, or suit for you.</p>',
    noIndex: true,
  },


  {
    path: '/privacy',
    title: 'Privacy Policy | LuxeMia',
    description: 'LuxeMia privacy policy. How we collect, use, and protect your personal information when you shop with us.',
    h1: 'Privacy Policy',
    content: '<p>Your privacy matters to us. Read our full privacy policy to understand how we collect, use, and protect your personal information.</p>',
  },
  {
    path: '/terms',
    title: 'Terms of Service | LuxeMia',
    description: 'LuxeMia terms of service. Our policies for orders, shipping, returns, and use of the LuxeMia website.',
    h1: 'Terms of Service',
    content: '<p>Read our terms of service for information about orders, shipping, returns, and use of the LuxeMia website.</p>' + '<h2>Returns and covered order issues</h2><p>' + escapeHtml(RETURN_POLICY_FAQ_ANSWER) + '</p><p>For verified covered order issues, the Returns Policy provides a full refund or replacement, your choice, without a restocking fee. Approved return postage is reimbursed against your receipt. Rights and remedies that cannot legally be excluded remain unaffected. <a href="/returns">Read the complete Returns Policy</a>.</p><h2>Order cancellations</h2><p>Email hello@luxemia.shop with your order number as soon as possible. Cancellations within 24 hours of ordering receive a full refund. After 24 hours, requests are considered case by case and cancellation may not be possible. If cancellation is possible, the refund is reduced only by non-recoverable supplier costs, which will be disclosed before proceeding. This policy does not limit rights or remedies that cannot legally be excluded.</p>',
  },
  {
    path: '/press',
    title: 'Press & Media Features | Indian Ethnic Wear | LuxeMia',
    description: 'Contact LuxeMia for press, media, brand asset and partnership inquiries.',
    h1: 'Press',
    content: '<p>For press, media, brand asset or partnership inquiries, contact LuxeMia through the details on this page.</p>',
  },
  // --- Missing blog posts ---


















  {
    path: '/authors/luxemia-editorial-team',
    title: 'LuxeMia Editorial Team | Product & Shopping Guides',
    description: 'Meet the LuxeMia Editorial Team behind our product, sizing, care, shipping and occasion-shopping guides for shoppers in supported countries.',
    h1: 'LuxeMia Editorial Team',
    content: '<p>The LuxeMia Editorial Team creates practical guides for shopping Indian ethnic wear online. Articles cover garment terminology, sizing, care, shipping and occasion planning for shoppers in LuxeMia’s supported countries.</p><p>Product and policy details are reviewed by the LuxeMia team. Time-sensitive customs and delivery guidance should be confirmed with the relevant carrier or government authority.</p>',
  },












  {
    path: '/404',
    title: 'Page Not Found | LuxeMia',
    description: 'The page you are looking for could not be found.',
    h1: 'Page Not Found',
    content: '<p>The page you are looking for may have been removed, had its name changed, or is temporarily unavailable. Please visit our <a href="/">homepage</a> to browse our collection.</p>',
    noIndex: true,
  },
  {
    path: '/order-confirmation',
    title: 'Order Confirmation | LuxeMia',
    description: 'LuxeMia order confirmation.',
    h1: 'Thank You for Your Order',
    content: '<p>If your order was completed successfully, confirmation details will be sent to the email used at checkout. Tracking is provided after dispatch.</p>',
    noIndex: true,
  },

























];

/**
 * Generate pre-rendered HTML for a route by injecting SEO content
 * into the index.html template.
 *
 * allShopifyProducts is a Map<handle, productNode> fetched once at the start
 * of main(). It is only consumed by collection routes (route.category set) —
 * product detail routes already receive their product via route.product.
 */
function renderRouteFaqHtml(faqs) {
  return `<section aria-label="Frequently asked questions"><h2>Frequently Asked Questions</h2>${faqs.map((faq) => `<h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p>`).join('')}</section>`;
}

function generateHtml(template, route, allShopifyProducts) {
  route = { ...route, ...(INDEXABLE_ROUTE_SEO[route.path] || {}) };
  // Reviewed collection landing pages become noindex/follow when their current
  // catalog result is empty, sold out, or mismatched. This avoids publishing a
  // thin/empty crawl result while keeping the canonical and navigation links.
  if (route.category && isReviewedLehengaCollection(route.category.replace(/^collection:/, '')) && allShopifyProducts) {
    const liveCollectionProducts = filterProductsForCollectionRoute(
      Array.from(allShopifyProducts.values()), route, Number.POSITIVE_INFINITY,
    );
    if (liveCollectionProducts.length === 0) route.noIndexFollow = true;
  }
  if (EMPTY_CATALOG_ROUTES.has(route.path)) {
    route.image = `${SITE_URL}/images/social/luxemia-brand-preview-2026.jpg`;
    route.noIndexFollow = true;
  }
  let html = template;
  const canonical = getCanonicalUrl(route.product?.handle ? `/product/${route.product.handle}` : route.path);
  const seoTitle = clampTitle(route.title, undefined, route.path.startsWith('/product/') ? Infinity : route.titleMaxLength);
  const seoDescription = clampDescription(route.description, route.descriptionMaxLength);
  const routeContent = renderToStaticMarkup(createElement(CommercialCollectionIntro, { pathname: route.path })) +
    (route.quickAnswer ? `<section aria-label="Quick answer"><h2>Quick Answer</h2><p>${escapeHtml(route.quickAnswer)}</p></section>` : '') +
    normalizeInternalNavigationHtml(route.content) +
    (route.faqs?.length ? renderRouteFaqHtml(route.faqs) : '') +
    (['/lehengas', '/collections'].includes(route.path)
      ? '<nav aria-label="Lehenga fabrics and details">' + Object.values(reviewedLehengaCollections)
        .filter(config => !EMPTY_CATALOG_ROUTES.has(`/collections/${config.handle}`))
        .map(config => `<a href="/collections/${config.handle}">${escapeHtml(config.name)}</a>`).join(' · ') + '</nav>'
      : '');

  // Replace title
  html = html.replace(
    /<title>.*?<\/title>/,
    () => `<title>${escapeHtml(seoTitle)}</title>`
  );

  // Keep the legacy meta name="title" in sync with the real title. Without
  // this, product pages carry the homepage title in meta name="title" — a
  // small conflicting signal flagged in the Sept 2026 SEO audit.
  html = html.replace(
    /<meta name="title" content="[^"]*" \/>/i,
    () => `<meta name="title" content="${escapeHtml(seoTitle)}" />`
  );

  // Replace meta description
  html = html.replace(
    /<meta name="description" content="[^"]*" \/>/,
    () => `<meta name="description" content="${escapeHtml(seoDescription)}" />`
  );

  // Match the hydrated category page's noindex/follow directive while serving
  // a real page and retaining its canonical and product links.
  if (route.noIndexFollow) {
    html = html.replace(
      /<meta name="(robots|googlebot|bingbot)" content="[^"]*" \/>/g,
      '<meta name="$1" content="noindex, follow" />',
    );
  }

  // Handle noIndex for 404 pages
  if (route.noIndex) {
    html = html.replace(
      /<meta name="robots" content="[^"]*" \/>/,
      () => `<meta name="robots" content="noindex, nofollow" />`
    );
    // Also remove canonical for noIndex pages
    html = html.replace(
      /<link rel="canonical" href="[^"]*" \/>/,
      ''
    );
    // Also remove hreflang tags for noIndex pages
    html = html.replace(
      /<link rel="alternate" hreflang="en-US" href="[^"]*"\s*\/?>/,
      ''
    );
    html = html.replace(
      /<link rel="alternate" hreflang="x-default" href="[^"]*"\s*\/?>/,
      ''
    );
  } else {
    // Replace canonical URL
    html = html.replace(
      /<link rel="canonical" href="[^"]*" \/>/,
      () => `<link rel="canonical" href="${canonical}" />`
    );

    // Replace OG tags
    html = html.replace(
      /<meta property="og:url" content="[^"]*" \/>/,
      () => `<meta property="og:url" content="${canonical}" />`
    );

    // Replace hreflang alternate tags to point to the route's canonical URL
    html = html.replace(
      /<link rel="alternate" hreflang="en-US" href="[^"]*"\s*\/?>/,
      () => `<link rel="alternate" hreflang="en-US" href="${canonical}" />`
    );
    html = html.replace(
      /<link rel="alternate" hreflang="x-default" href="[^"]*"\s*\/?>/,
      () => `<link rel="alternate" hreflang="x-default" href="${canonical}" />`
    );
  }

  // Replace OG title and description
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    () => `<meta property="og:title" content="${escapeHtml(seoTitle)}" />`
  );
  html = html.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    () => `<meta property="og:description" content="${escapeHtml(seoDescription)}" />`
  );

  // Replace Twitter tags
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    () => `<meta name="twitter:title" content="${escapeHtml(seoTitle)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/,
    () => `<meta name="twitter:description" content="${escapeHtml(seoDescription)}" />`
  );

  // Route-specific social imagery must also be present before React hydrates.
  if (route.image) {
    html = html.replace(
      /<meta property="og:image" content="[^"]*" \/>/,
      () => `<meta property="og:image" content="${escapeHtml(route.image)}" />`
    );
    html = html.replace(
      /<meta name="twitter:image" content="[^"]*" \/>/,
      () => `<meta name="twitter:image" content="${escapeHtml(route.image)}" />`
    );
  }

  // Every prerendered route gets one route-specific WebPage schema. The global
  // Organization/OnlineStore/WebSite graph remains in index.html; React removes
  // this route-scoped copy before Helmet mounts the hydrated equivalent.
  if (!route.noIndex) {
    const webPageSchema = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: seoTitle,
      description: seoDescription,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      inLanguage: 'en-US',
    };
    html = html.replace(
      '</head>',
      () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(webPageSchema)}</script>\n</head>`
    );
  }

  if (Array.isArray(route.schemas) && route.schemas.length > 0) {
    const routeSchemas = route.schemas
      .map((schema) => `<script type="application/ld+json" data-prerender-schema>${serializeJsonLd(schema)}</script>`)
      .join('\n    ');
    html = html.replace('</head>', () => `    ${routeSchemas}\n</head>`);
  }

  if (!route.noIndex && route.faqs?.length) {
    const routeFaqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${SITE_URL}${route.path}#faq`,
      mainEntity: route.faqs.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    };
    html = html.replace(
      '</head>',
      () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(routeFaqSchema)}</script>\n</head>`
    );
  }

  // CollectionPage references below must resolve to this complete breadcrumb.
  // Include top-level catalogs as well as collection landings; an unresolved
  // #breadcrumb reference is reported by Google as missing itemListElement.
  if (!route.noIndex && (route.category || route.path.startsWith('/collections/'))) {
    const collectionCanonical = `${SITE_URL}${route.path}`;
    const collectionBreadcrumbItems = [
      { '@type': 'ListItem', name: 'Home', item: `${SITE_URL}/` },
      ...(route.path.startsWith('/collections/')
        ? [{ '@type': 'ListItem', name: 'Collections', item: `${SITE_URL}/collections` }]
        : []),
      { '@type': 'ListItem', name: route.h1, item: collectionCanonical },
    ];
    const collectionBreadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      '@id': `${collectionCanonical}#breadcrumb`,
      itemListElement: collectionBreadcrumbItems.map((item, index) => ({
        ...item,
        position: index + 1,
      })),
    };
    html = html.replace(
      '</head>',
      () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(collectionBreadcrumbSchema)}</script>\n</head>`
    );
  }

  // Inject structured data (JSON-LD) for product pages
  if (route.path.startsWith('/product/')) {
    const handle = route.path.slice('/product/'.length);

    // Look up live product data (image, price, description) from Shopify map.
    // Fall back to the route's own metadata when Shopify lookup misses, so the
    // emitted Product schema is ALWAYS valid (Google Merchant Listings rejects
    // products missing image / offers.price / description).
    const live = route.product || null;
    const liveImages = live?.images?.edges?.map(e => forceJpegForGmc(e.node.url)).filter(Boolean) || [];
    const productImages = liveImages.length > 0 ? liveImages : [FALLBACK_OG_IMAGE];
    const productDescription = (live ? buildVerifiedProductCopy(live) : route.description || '').slice(0, 5000);
    const productPrice = live?.priceRange?.minVariantPrice?.amount || FALLBACK_PRICE;
    const productCurrency = live?.priceRange?.minVariantPrice?.currencyCode || FALLBACK_CURRENCY;
    const productVariant = live?.variants?.edges?.find((variant) => variant.node.availableForSale)?.node
      || live?.variants?.edges?.[0]?.node;
    const productSku = productVariant?.sku || '';
    const productGtin = productVariant?.barcode || '';
    const productAvailability = live?.availableForSale === true || live?.variants?.edges?.some((variant) => variant.node.availableForSale)
      ? 'InStock'
      : 'OutOfStock';
    const productBrand = normalizeBrand(live?.vendor);
    const productGtinSchema = getGtinSchemaProperty(productGtin);
    const productMpn = productBrand === 'LuxeMia' && productSku && !Object.keys(productGtinSchema).length
      ? productSku
      : '';
    const productAttributes = getListedProductAttributes(live);
    const productCategory = isMadeToOrderProduct(live)
      ? { label: 'Indian Outfits & Fit Requests', link: '/shop-by-fulfillment/customizable-outfits', schemaCategory: 'Apparel & Accessories > Clothing' }
      : getProductCategoryInfo(live?.productType || '', live?.title || route.h1);

    // Product schema must mirror Merchant Center's product grouping. Google
    // recommends ProductGroup + hasVariant for a single page where customers
    // switch variants with query parameters. This preserves a direct, current
    // offer for every source-backed Shopify variant rather than exposing only
    // the initially selected option in static HTML.
    const schemaVariants = live?.variants?.edges?.map((edge) => edge.node).filter(Boolean) || [];
    const productId = live?.id?.split('/').pop() || '';
    const productGroupId = (live?.handle || '').length <= 50
      ? (live?.handle || '')
      : (productId ? `p${productId}` : (live?.handle || ''));
    const offerForVariant = (variant, variantUrl) => ({
      '@type': 'Offer',
      '@id': `${variantUrl}#offer`,
      url: variantUrl,
      // Active price only; compare-at values never create unsupported sale windows.
      price: variant?.price?.amount || productPrice,
      priceCurrency: variant?.price?.currencyCode || productCurrency,
      availability: `https://schema.org/${variant?.availableForSale === false ? 'OutOfStock' : 'InStock'}`,
      itemCondition: 'https://schema.org/NewCondition',
      seller: { '@id': `${SITE_URL}/#organization` },
      shippingDetails: generateOfferShippingReferences(),
    });
    const schemaVariantProduct = (variant) => {
      const variantId = variant?.id?.split('/').pop() || '';
      const selectedOptions = variant?.selectedOptions || [];
      const color = selectedOptions.find((option) => ['color', 'colour'].includes((option?.name || '').toLowerCase()))?.value || '';
      const size = selectedOptions.find((option) =>
        getActualProductSizeValues([{ name: option.name, values: [option.value] }]).includes(option.value),
      )?.value || productAttributes.sizes.find(value => selectedOptions.some(option => option.value === value)) || '';
      const visibleOptions = selectedOptions
        .filter((option) => option?.value && (option?.name || '').toLowerCase() !== 'title' && option.value.toLowerCase() !== 'default title')
        .map((option) => option.value);
      const variantLabel = [...new Set(visibleOptions)].join(' / ');
      const variantUrl = variantId ? `${canonical}?variant=${encodeURIComponent(variantId)}` : canonical;
      const variantImages = variant?.image?.url ? [forceJpegForGmc(variant.image.url)] : productImages;
      const variantSku = variant?.sku || '';
      const variantGtin = variant?.barcode || '';
      const variantGtinSchema = getGtinSchemaProperty(variantGtin);
      const variantMpn = productBrand === 'LuxeMia' && variantSku && !Object.keys(variantGtinSchema).length
        ? variantSku
        : '';
      return {
        '@type': 'Product',
        '@id': `${variantUrl}#product`,
        isVariantOf: { '@id': `${canonical}#productgroup` },
        name: variantLabel ? `${route.h1} — ${variantLabel}` : route.h1,
        image: variantImages,
        description: productDescription,
        ...(variantSku ? { sku: variantSku } : {}),
        ...(variantMpn ? { mpn: variantMpn } : {}),
        ...variantGtinSchema,
        url: variantUrl,
        brand: { '@type': 'Brand', name: productBrand },
        category: productCategory.schemaCategory,
        ...(color ? { color } : {}),
        ...(productAttributes.material ? { material: productAttributes.material } : {}),
        ...(size ? { size } : {}),
        offers: offerForVariant(variant, variantUrl),
      };
    };
    const emittedSchemaVariants = schemaVariants.map(schemaVariantProduct);
    const schemaVariesBy = [
      ...(emittedSchemaVariants.some((variant) => Boolean(variant.color)) ? ['https://schema.org/color'] : []),
      ...(emittedSchemaVariants.some((variant) => Boolean(variant.size)) ? ['https://schema.org/size'] : []),
    ];
    const productSchema = schemaVariants.length > 1
      ? {
          '@context': 'https://schema.org',
          '@type': 'ProductGroup',
          '@id': `${canonical}#productgroup`,
          name: route.h1,
          image: productImages,
          description: productDescription,
          url: canonical,
          brand: { '@type': 'Brand', name: productBrand },
          category: productCategory.schemaCategory,
          ...(productAttributes.material ? { material: productAttributes.material } : {}),
          ...(productGroupId ? { productGroupID: productGroupId } : {}),
          ...(schemaVariesBy.length > 0 ? { variesBy: schemaVariesBy } : {}),
          hasVariant: emittedSchemaVariants,
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'Product',
          '@id': `${canonical}#product`,
          name: route.h1,
          image: productImages,
          description: productDescription,
          ...(productSku ? { sku: productSku } : {}),
          ...(productMpn ? { mpn: productMpn } : {}),
          ...productGtinSchema,
          url: canonical,
          brand: { '@type': 'Brand', name: productBrand },
          category: productCategory.schemaCategory,
          ...(productAttributes.color ? { color: productAttributes.color } : {}),
          ...(productAttributes.material ? { material: productAttributes.material } : {}),
          ...(productAttributes.sizes.length > 0 ? { size: productAttributes.sizes } : {}),
          itemCondition: 'https://schema.org/NewCondition',
          offers: offerForVariant(productVariant, canonical),
        };

    // Breadcrumb schema for product pages
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL + '/' },
        { '@type': 'ListItem', position: 2, name: productCategory.label, item: SITE_URL + productCategory.link },
        { '@type': 'ListItem', position: 3, name: sanitizeProductTitle(live?.title || route.h1), item: canonical },
      ],
    };

    const productOgImage = productImages[0];
    html = setProductSocialMetadata(html, {
      image: productOgImage,
      name: sanitizeProductTitle(live?.title || route.h1),
      imageAlt: live?.images?.edges?.[0]?.node?.altText || '',
    });
    html = html.replace(
      /<meta name="twitter:image" content="[^"]*" \/>/,
      () => `<meta name="twitter:image" content="${escapeHtml(productOgImage)}" />`
    );

    // NOTE: FAQPage JSON-LD for product pages is emitted by the product-body
    // section below, built from the same `productQuestions` array as the
    // visible "Product Questions" markup (per Google's requirement that
    // structured data mirror visible content). A second, hardcoded FAQPage
    // block here would duplicate it on every PDP — do not re-add.

    const structuredDataScripts = `
    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(productSchema)}</script>
    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(breadcrumbSchema)}</script>`;

    // Inject before </head>
    html = html.replace('</head>', () => `${structuredDataScripts}\n</head>`);
  }

  // Blog routes need article-specific schema in the initial HTML. The author
  // is the real editorial team; individual credentials are not implied.
  if (route.blogPost) {
    const { publishedAt, updatedAt, factCheckedAt, sources = [] } = route.blogPost;
    const articleSchema = {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: route.h1,
      description: route.description,
      url: SITE_URL + route.path,
      mainEntityOfPage: SITE_URL + route.path,
      datePublished: publishedAt,
      dateModified: updatedAt,
      author: { '@type': 'Organization', name: 'LuxeMia Editorial Team', url: SITE_URL + '/authors/luxemia-editorial-team' },
      publisher: { '@type': 'Organization', name: 'LuxeMia', url: SITE_URL },
      citation: sources.map(source => source.url),
      isBasedOn: sources.map(source => ({
        '@type': 'CreativeWork',
        name: source.title,
        publisher: { '@type': 'Organization', name: source.publisher },
        url: source.url,
      })),
    };
    const reviewMeta = `
    <meta property="article:published_time" content="${escapeHtml(publishedAt)}" />
    <meta property="article:modified_time" content="${escapeHtml(updatedAt)}" />
    <meta name="last-reviewed" content="${escapeHtml(factCheckedAt)}" />`;
    html = html.replace('</head>', () => `${reviewMeta}\n    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(articleSchema)}</script>\n</head>`);
  }

  // Inject SEO content into the body. This content is visible to search engine crawlers
  // and accessible to screen readers. JavaScript removes it once React has mounted
  // so regular users see only the React-rendered UI (no duplicate content).

  // For product pages with live Shopify data, generate rich visible content:
  // price, image, full description, product details, shipping info.
  // This is the key fix for Google's "thin content" / "crawled but not indexed" signal.
  let mainBodyContent;
  if (route.path.startsWith('/product/') && route.product) {
    const p = route.product;
    const initialProductPayload = buildInitialProductPayload(p);
    html = html.replace('</head>', () => `    <script>window.__INITIAL_PRODUCT_DATA__ = ${initialProductPayload};</script>\n</head>`);
    const isCustomizable = CUSTOMIZABLE_PRODUCTS_BY_HANDLE.has(p.handle);
    const price = p.priceRange?.minVariantPrice?.amount || FALLBACK_PRICE;
    const currency = p.priceRange?.minVariantPrice?.currencyCode || FALLBACK_CURRENCY;
    const comparePrice = p.compareAtPriceRange?.maxVariantPrice?.amount;
    const isAvailable = p.availableForSale === true || p.variants?.edges?.some((variant) => variant.node.availableForSale);
    const images = p.images?.edges?.map(e => e.node) || [];
    const description = buildVerifiedProductCopy(p);
    const productType = (p.productType || '').trim();
    const vendor = (p.vendor || '').trim();
    const brandName = (!vendor || vendor.toLowerCase() === 'luxemia') ? 'LuxeMia' : vendor;
    const productAttributes = getListedProductAttributes(p);
    const styleReference = getVerifiedPrimaryStyleReference(p);
    const productCategory = isMadeToOrderProduct(p)
      ? { label: 'Indian Outfits & Fit Requests', link: '/shop-by-fulfillment/customizable-outfits', schemaCategory: 'Apparel & Accessories > Clothing' }
      : getProductCategoryInfo(productType, p.title || route.h1);

    let priceHtml = `<strong>${currency} ${parseFloat(price).toFixed(2)}</strong>`;
    if (comparePrice && parseFloat(comparePrice) > parseFloat(price)) {
      priceHtml += ` <s style="color:#888">${currency} ${parseFloat(comparePrice).toFixed(2)}</s>`;
    }

    // Category link and schema category use the same product classification.
    const categoryLink = productCategory.link;
    const categoryLabel = productCategory.label;

    const firstImage = images[0];
    const imgHtml = firstImage
      ? (() => {
          // Display-only responsive ladder; schema/feed URLs stay at 1500px.
          const hero = buildResponsiveImageAttrs(firstImage.url, [400, 600, 900, 1200], '(max-width: 640px) 92vw, 600px');
          return hero
            ? `<img src="${escapeHtml(hero.src)}" srcset="${escapeHtml(hero.srcset)}" sizes="${escapeHtml(hero.sizes)}" alt="${escapeHtml(firstImage.altText || route.h1)}" width="600" height="750" loading="eager" fetchpriority="high" decoding="async" style="max-width:100%;height:auto;display:block;margin:12px 0">`
            : `<img src="${escapeHtml(forceJpegForGmc(firstImage.url))}" alt="${escapeHtml(firstImage.altText || route.h1)}" width="600" loading="eager" fetchpriority="high" decoding="async" style="max-width:100%;height:auto;display:block;margin:12px 0">`;
        })()
      : '';

    const productDescriptionHtml = p.descriptionHtml
      ? renderReviewedProductHtml(sanitizeProductCopy(p.descriptionHtml))
      : '';
    const descHtml = (productDescriptionHtml
      ? `<h2>Product Description</h2>${productDescriptionHtml}`
      : description ? `<h2>Product Description</h2><p>${escapeHtml(description.slice(0, 2000))}</p>` : '')
      + renderReviewedFitCopy(p);

    const fabricDetails = productAttributes.material
      || 'Review the product description for the fabric or material supplied with this listing.';
    const includedPieces = productAttributes.includedPieces;
    const sizingDetails = productAttributes.sizes.length === 0
      ? NO_FINISHED_GARMENT_SIZE_NOTICE
      : requiresTailoringEnquiry(p.handle)
      ? `${TAILORING_CATALOG_SIZE_NOTICE} ${TAILORING_ENQUIRY_NOTICE}`
      : isCustomizable
      ? 'Any requested alterations use measurements confirmed with LuxeMia. Contact LuxeMia before ordering if you need help taking or submitting them.'
      : productAttributes.sizes.length > 0
      ? `Listed garment sizes: ${productAttributes.sizes.join(', ')}. Review ${SIZING_GUIDANCE_LABEL.toLowerCase()} before ordering.`
      : NO_FINISHED_GARMENT_SIZE_NOTICE;
    const nativeStitching = hasNativeFullStitchingOptions(p);
    const customTimingApplies = isMadeToOrderProduct(p)
      || nativeStitching
      || p.tags?.includes('construction:Unstitched')
      || p.tags?.includes('availability:Confirm before ordering');
    const shippingEstimate = (customTimingApplies
      ? alterationShippingTimingNotice()
      : productShippingTimingNotice()) + (nativeStitching
      ? ' The Fabric Only selection is supplied as fabric for separate tailoring before wearing. The handling allowance is counted once per outfit.'
      : p.tags?.includes('construction:Unstitched')
      ? ' This listing requires separate local tailoring before wearing. That work is outside this shipping estimate.'
      : '') + (p.tags?.includes('availability:Confirm before ordering')
      ? ' Confirm the selected size and current availability before ordering.'
      : '');
    // Specification rows render as a real <table> (th/td) so answer engines and
    // AI crawlers can lift fabric, sizing, and shipping facts as structured
    // key-value pairs instead of parsing prose.
    const detailRows = [
      ['Fabric Details', fabricDetails],
      ...(includedPieces ? [['Included Pieces', includedPieces]] : []),
      ['Sizing & Measurements', sizingDetails],
      ['Shipping Estimate', shippingEstimate],
      ['Ships from', 'India'],
      ...(productType ? [['Type', productType]] : []),
      ...(styleReference ? [['Style Reference', styleReference]] : []),
      ['Brand', brandName],
      ...(productAttributes.color ? [['Color', productAttributes.color]] : []),
      ['Availability', isAvailable ? 'In Stock' : 'Currently Unavailable'],
      ['Ships to', 'United States, Canada, United Kingdom, Australia, New Zealand, South Africa, Mauritius'],
      ...(!productAttributes.jewelry ? [['Alteration Guarantee', '2-inch internal seam allowance on custom-stitched blouses/suits where construction permits + up to $20 USD Local Alteration Credit']] : []),
    ];

    const sizeAnswer = productAttributes.sizes.length === 0
      ? NO_FINISHED_GARMENT_SIZE_NOTICE
      : requiresTailoringEnquiry(p.handle)
      ? `${TAILORING_CATALOG_SIZE_NOTICE} ${TAILORING_ENQUIRY_NOTICE}`
      : isCustomizable
      ? 'Any requested alterations use measurements confirmed with LuxeMia. Contact LuxeMia before ordering if you need help taking or submitting them.'
      : productAttributes.sizes.length > 0
      ? `Listed garment sizes: ${productAttributes.sizes.join(', ')}. Review ${SIZING_GUIDANCE_LABEL.toLowerCase()} before ordering.`
      : NO_FINISHED_GARMENT_SIZE_NOTICE;
    const careAnswer = productAttributes.jewelry
      ? 'Keep jewelry away from water, perfume, lotion, and household chemicals. Wipe gently after wear and store pieces separately in a soft pouch.'
      : nativeStitching
      ? p.careInstructionsMetafield?.value || 'Care instructions are not specified for this design. Check the garment care label and contact LuxeMia before cleaning.'
      : 'Follow any product-specific care instructions. Dry cleaning is recommended for embroidered or embellished ethnic wear.';
    const deliveryAnswer = shippingEstimate;
    // Questions/answers are plain strings so the same array feeds BOTH the
    // visible HTML and the FAQPage JSON-LD — the markup always mirrors what
    // shoppers can see, per Google's structured data guidelines.
    const productQuestions = [
      productAttributes.jewelry
        ? {
            question: `What is included with the ${p.title || route.h1}?`,
            answer: 'The included pieces, finish, colors, and measurements are the ones stated in Product Details and shown in the product images. Contact LuxeMia before ordering if the set contents are unclear.',
          }
        : {
            question: 'What sizes are available?',
            answer: sizeAnswer,
          },
      ...(isCustomizable ? [{
        question: 'Can I request another color?',
        answer: 'A different color is a request, not a guaranteed option; LuxeMia must confirm availability in writing. Contact LuxeMia with the product link and requested color before ordering. Other design changes are not promised unless confirmed in writing.',
      }] : []),
      {
        question: 'How is this product shipped?',
        answer: deliveryAnswer,
      },
      ...(!productAttributes.jewelry ? [{
        question: 'Does this outfit include inner lining and alteration seam margin?',
        answer: 'Lined bodices and embroidered panels pair with breathable soft cotton or crepe inner lining where applicable (fabric pieces are supplied in their listed construction). Custom-stitched blouses, cholis, and suit tops include a 2-inch (5 cm) internal seam allowance on both side seams where construction permits, backed by up to $20 USD in Local Alteration Credit.',
      }] : []),
      {
        question: 'What is the return policy?',
        answer: RETURN_POLICY_FAQ_ANSWER,
      },
      {
        question: 'How should I care for this product?',
        answer: careAnswer,
      },
    ];
    const productQuestionsHtml = `
      <h2>Product Questions</h2>
      ${productQuestions.map(({ question, answer }) => `<h3>${escapeHtml(question)}</h3>\n      <p>${escapeHtml(answer)}</p>`).join('\n      ')}`;
    const faqPageSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      '@id': `${SITE_URL}${route.path}#faq`,
      mainEntity: productQuestions.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    };
    html = html.replace('</head>', () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(faqPageSchema)}</script>\n</head>`);
    const siblingProductLinksHtml = generateApprovedSiblingProductLinks(p, allShopifyProducts);

    mainBodyContent = `
      <h1>${escapeHtml(route.h1)}</h1>
      <!--variant-price-start--><p>Price: ${priceHtml} | ${isAvailable ? 'In Stock' : 'Out of Stock'}</p><!--variant-price-end-->
      <!--variant-image-start-->${imgHtml}<!--variant-image-end-->
      ${descHtml}
      <h2>Product Specifications</h2>
      <table>
        <tbody>
          ${detailRows.map(([label, value]) => {
            const marker = label === 'Availability' ? 'availability' : label === 'Color' ? 'color' : null;
            const content = marker ? `<!--variant-${marker}-start-->${escapeHtml(value)}<!--variant-${marker}-end-->` : escapeHtml(value);
            return `<tr><th scope="row">${escapeHtml(label)}</th><td>${content}</td></tr>`;
          }).join('\n          ')}
        </tbody>
      </table>
      ${productQuestionsHtml}
      ${siblingProductLinksHtml}
      <h2>Shipping &amp; Delivery</h2>
      <p>Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking details are emailed when the shipping label is created for dispatch.</p>
      <p><a href="${escapeHtml(categoryLink)}">${escapeHtml(categoryLabel)}</a> | <a href="/collections">All Collections</a></p>`;
  } else if (route.htmlSitemap && allShopifyProducts && allShopifyProducts.size > 0) {
    const approvedProducts = Array.from(allShopifyProducts.values())
      .filter((product) => APPROVED_SITEMAP_PATHS.has(`/product/${product.handle}`));
    console.log(`[prerender] ${route.path}: linked ${approvedProducts.length} approved products in HTML directory`);
    mainBodyContent = `
      <h1>${escapeHtml(route.h1)}</h1>
      ${routeContent}
      ${generateApprovedStaticDirectoryHtml()}
      <h2>All Current Products</h2>
      ${generateApprovedProductDirectoryHtml(approvedProducts)}`;
  } else if (route.category && allShopifyProducts && (allShopifyProducts.size > 0 || isReviewedLehengaCollection(route.category.replace(/^collection:/, '')))) {
    // Collection route (sarees/lehengas/suits/menswear/indowestern/collections/new-arrivals)
    // Inject REAL Shopify products so Googlebot sees a fully populated category page on
    // first byte instead of an empty marketing shell. This is the SEO fix for the
    // 100 -> 7 impression drop on collection pages.
    const allProducts = Array.from(allShopifyProducts.values());
    const isNewArrivalsRoute = route.path === '/new-arrivals';
    const matchedProducts = filterProductsForCollectionRoute(
      allProducts,
      route,
      Number.POSITIVE_INFINITY,
    );
    // New Arrivals is already category-balanced and newest-first. Preserve its
    // complete selected set; commercial merchandising and the ordinary cap
    // apply only to standard collection pages.
    const allCollectionProducts = isNewArrivalsRoute
      ? matchedProducts
      : rankCommercialProducts(matchedProducts);
    const productLimit = getPrerenderProductLimit(route.path, MAX_COLLECTION_PRODUCTS);
    const collectionProducts = isNewArrivalsRoute
      ? allCollectionProducts
      : allCollectionProducts.slice(0, productLimit);
    const matchLabel = route.prerenderSubcategory
      ? `${route.category}:${route.prerenderSubcategory.slug}`
      : route.category;
    console.log(`[prerender] ${route.path}: matched ${collectionProducts.length} products for '${matchLabel}'`);

    // Do not change canonical indexation based on a transient empty collection/API response.
    // Intentionally empty collection routes are governed solely by emptyCatalogRoutes.json.

    if (collectionProducts.length > 0) {
      // ItemList JSON-LD — Google Merchant Center reads this for collection rich results.
      const itemListJsonLd = generateItemListJsonLd(collectionProducts, route.category, route.path);
      html = html.replace('</head>', () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(itemListJsonLd)}</script>\n</head>`);

      const collectionPageJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': canonical,
        url: canonical,
        name: route.h1,
        description: route.description,
        inLanguage: 'en-US',
        mainEntity: { '@id': `${canonical}#products` },
        isPartOf: { '@id': `${SITE_URL}/#website` },
        breadcrumb: { '@id': `${canonical}#breadcrumb` },
      };
      // Remove the page reference with its prerendered breadcrumb at hydration;
      // React then supplies its own route metadata without a dangling @id.
      html = html.replace('</head>', () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(collectionPageJsonLd)}</script>\n</head>`);

      // Compact JSON payload for React hydration — useShopifyProducts reads this on mount
      // and skips the client-side Shopify fetch entirely on first paint.
    }

    const initialDataPayload = buildInitialDataPayload(collectionProducts, route.category, route.path);
    html = html.replace('</head>', () => `    <script>window.__INITIAL_DATA__ = ${initialDataPayload};</script>\n</head>`);

    // Visible product cards for crawlers (removed by MutationObserver once React hydrates)
    const productCardsHtml = collectionProducts.length === 0 && isReviewedLehengaCollection(route.category.replace(/^collection:/, ''))
      ? '<p>No qualifying products are currently available in this collection.</p><p><a href="/lehengas">Browse all lehengas</a> or <a href="/contact">ask LuxeMia for help</a>.</p>'
      : generateCollectionProductHtml(collectionProducts);
    const overflowProductLinksHtml = generateApprovedOverflowProductLinks(
      allCollectionProducts,
      collectionProducts,
      getPrerenderOverflowLinkLimit(route.path),
    );
    mainBodyContent = `
      <h1>${escapeHtml(route.h1)}</h1>
      ${route.path === '/collections/party-wear-lehengas' ? renderToStaticMarkup(createElement(PartyWearIntro)) : routeContent}
      <h2>Products in this Collection</h2>
      ${productCardsHtml}
      ${overflowProductLinksHtml}
      ${route.path === '/collections/party-wear-lehengas' ? routeContent + '<p><a href="/returns">Read the return policy</a> before ordering.</p>' : ''}`;
  } else if (route.path === '/' && allShopifyProducts && allShopifyProducts.size > 0) {
    const homepageProducts = filterProductsForCategory(
      Array.from(allShopifyProducts.values()),
      'all',
      true,
    ).slice(0, 12);
    const homepagePayload = buildInitialDataPayload(homepageProducts, 'all', route.path);
    html = html.replace('</head>', () => `    <script>window.__INITIAL_DATA__ = ${homepagePayload};</script>\n</head>`);
    const itemListJsonLd = generateItemListJsonLd(homepageProducts, 'all', route.path);
    html = html.replace('</head>', () => `    <script type="application/ld+json" data-prerender-schema>${serializeJsonLd(itemListJsonLd)}</script>\n</head>`);
    mainBodyContent = `
      <h1>${escapeHtml(route.h1)}</h1>
      ${routeContent}
      <h2>Recently Added Indian Ethnic Wear</h2>
      ${generateCollectionProductHtml(homepageProducts)}`;
  } else {
    mainBodyContent = `
      ${route.contentIncludesH1 ? '' : `<h1>${escapeHtml(route.h1)}</h1>`}
      ${routeContent}`;
  }

  // The Product Directory is the permanent HTML link hub for the approved catalog.
  // It must remain in the rendered DOM after hydration so that both users and
  // JavaScript-capable crawlers can traverse the same complete product graph.
  // Other route-specific prerender blocks are replaced after React mounts to
  // avoid duplicating the application UI.
  const hydrationCleanupScript = route.htmlSitemap ? '' : `
    <script>
      (function(){
        var root = document.getElementById('root');
        // Select the static fallback, not a semantic ID reused by the React page.
        var seo = document.querySelector('main[data-prerender-fallback]');
        if (!root || !seo) return;
        // A Suspense fallback is not a usable page. Keep the server-rendered
        // products until the route chunk has mounted its interactive content.
        var obs = new MutationObserver(function() {
          if (!root.childElementCount || root.querySelector('[data-page-loading]')) return;
          obs.disconnect();
          seo.remove();
        });
        obs.observe(root, { childList: true, subtree: true });
      })();
    </script>`;

  const seoContent = `
    <main data-prerender-fallback id="${route.path === '/returns' ? 'merchant-return-policy' : 'seo-prerender'}"${route.htmlSitemap ? ' aria-label="Complete product directory"' : ''}>
      ${mainBodyContent}
      <nav aria-label="Site navigation">
        <a href="/">Home</a> |
        <a href="/lehengas">Lehengas</a> |
        <a href="/sarees">Sarees</a> |
        <a href="/suits">Suits</a> |
        <a href="/menswear">Menswear</a> |
        <a href="/shop-by-fulfillment/customizable-outfits">Customizable Outfits</a> |
        <a href="/blog">Blog</a> |
        <a href="/collections">Collections</a> |
        <a href="/sitemap">Product Directory</a> |
        <a href="/contact">Contact</a>
      </nav>
      <nav aria-label="Featured shopping guides">
        <a href="/blog/plus-size-indian-ethnic-wear-guide">Plus-Size Indian Ethnic Wear Guide</a> |
        <a href="/blog/manish-malhotra-bollywood-bridal-designer-profile">Manish Malhotra Designer Profile</a> |
        <a href="/blog/indian-wedding-terms-glossary-50-events-rituals-roles">Indian Wedding Terms Glossary</a>
      </nav>
    </main>${hydrationCleanupScript}`;

  html = html.replace(
    '<div id="root"></div>',
    () => `<div id="root"></div>${seoContent}`
  );

  html = stripPausedCustomizationLinks(html);
  return html;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function main() {
  const metaModule = await loadTsModule('src/lib/productDescriptionEnrichment.ts');
  generateProductMetaDescription = metaModule.generateMetaDescription;
  const rankingModule = await loadTsModule('src/lib/commercialProductRanking.ts');
  if (typeof rankingModule.rankCommercialProducts !== 'function') {
    throw new Error('[commercial-ranking] Shared ranking module did not export rankCommercialProducts.');
  }
  rankCommercialProducts = rankingModule.rankCommercialProducts;
  console.log('[commercial-ranking] Shared commercial-quality ranking loaded for collection prerenders.');

  const indexPath = path.join(DIST_DIR, 'index.html');

  if (!fs.existsSync(indexPath)) {
    console.error('Error: dist/index.html not found. Run `vite build` first.');
    process.exit(1);
  }

  const template = fs.readFileSync(indexPath, 'utf-8');
  const prerenderDir = path.join(DIST_DIR, '_prerender');

  // Clean previous prerender output
  if (fs.existsSync(prerenderDir)) {
    fs.rmSync(prerenderDir, { recursive: true });
  }
  fs.mkdirSync(prerenderDir, { recursive: true });

  // Auto-cover every published blog post and topic hub from source data.
  // This keeps bot-facing HTML synchronized with the routes registered by the
  // build and prevents missing prerender files from becoming bot-only 404s.
  const hardcodedBlogSlugs = new Set(
    routes
      .filter(r => r.path.startsWith('/blog/') && r.path.split('/').length === 3)
      .map(r => r.path.slice('/blog/'.length))
  );
  try {
    const [blogModule, categoryModule] = await Promise.all([
      loadTsModule('src/data/blogPosts.ts'),
      loadTsModule('src/data/blogCategories.ts'),
    ]);
    const allBlogPosts = blogModule.blogPosts || [];
    const allCategoryGroups = categoryModule.BLOG_CATEGORY_GROUPS || [];
    const categoryMap = categoryModule.BLOG_POST_CATEGORY_MAP || {};
    const publishedPaths = new Set(allBlogPosts.map(post => `/blog/${post.slug}`));
    const knownHubPaths = new Set(
      allCategoryGroups.map(group => `/blog/${group.slug}`)
    );

    // Remove manually maintained article and hub routes that are no longer
    // present in the published data. This prevents bot-only HTML from linking
    // to pruned articles or serving empty category hubs.
    for (let index = routes.length - 1; index >= 0; index--) {
      const routePath = routes[index].path;
      if (
        routePath.startsWith('/blog/') &&
        (knownHubPaths.has(routePath) || !publishedPaths.has(routePath))
      ) {
        routes.splice(index, 1);
      }
    }

    const blogIndex = routes.find(route => route.path === '/blog');
    if (blogIndex) {
      const guideLinks = allBlogPosts
        .map(post => `<li><a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a></li>`)
        .join('');
      const hubLinks = allCategoryGroups
        .map(group => `<li><a href="/blog/${escapeHtml(group.slug)}">${escapeHtml(group.name)}</a></li>`)
        .join('');
      blogIndex.content =
        '<p>Source-reviewed guides to Indian clothing terms, measurements, textiles, cultural context and occasionwear for shoppers in LuxeMia’s supported countries.</p>' +
        `<h2>Published Guides</h2><ul>${guideLinks}</ul>` +
        `<h2>Browse by Topic</h2><ul>${hubLinks}</ul>` +
        '<p>For exact fabric or materials, included pieces, stitching status, sizes, price and availability, use the individual product listing as the source of truth.</p>';
    }

    for (const group of allCategoryGroups) {
      const posts = allBlogPosts.filter(post => categoryMap[post.slug] === group.slug);
      if (posts.length === 0) continue;
      const postLinks = posts
        .map(post => `<li><a href="/blog/${escapeHtml(post.slug)}">${escapeHtml(post.title)}</a></li>`)
        .join('');
      routes.push({
        path: `/blog/${group.slug}`,
        title: group.metaTitle,
        description: group.metaDescription,
        h1: group.name,
        content:
          `<p>${escapeHtml(group.longDescription)}</p>` +
          `<h2>Published Guides</h2><ul>${postLinks}</ul>` +
          '<p><a href="/collections">Browse current collections</a> or use the category links inside each guide.</p>',
      });
    }

    let autoBlogCount = 0;
    for (const post of allBlogPosts) {
      if (!post.slug || routes.some(route => route.path === `/blog/${post.slug}`)) continue;
      const sourceItems = (post.sources || [])
        .map(source =>
          `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.title)}</a> — ${escapeHtml(source.publisher)}</li>`
        )
        .join('');
      const sourceReview = sourceItems
        ? `<section aria-labelledby="prerender-sources"><h2 id="prerender-sources">Sources and review basis</h2><p>Sources were checked on ${escapeHtml(post.factCheckedAt)}. Brand-owned sources are identified by publisher and attributed in the article.</p><ul>${sourceItems}</ul></section>`
        : '';
      const featuredProductsHtml = Array.isArray(post.featuredProducts) && post.featuredProducts.length > 0
        ? `<section aria-label="${escapeHtml(post.featuredProductsHeading || 'Shop These Featured Outfits')}"><h2>${escapeHtml(post.featuredProductsHeading || 'Shop These Featured Outfits')}</h2><ul>${post.featuredProducts.map((item) => `<li><img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" /><h3><a href="/product/${escapeHtml(item.handle)}">${escapeHtml(item.title)}</a></h3><p>$${Number(item.price).toFixed(2)}</p><p><a href="/product/${escapeHtml(item.handle)}">Shop This Outfit</a></p></li>`).join('')}</ul></section>`
        : '';
      const rawBody = post.content || `<p>${escapeHtml(post.excerpt || post.title)}</p>`;
      const hydratedBody = featuredProductsHtml && rawBody.includes('<div id="featured-shop-picks"></div>')
        ? rawBody.replace('<div id="featured-shop-picks"></div>', featuredProductsHtml)
        : `${rawBody}${featuredProductsHtml}`;
      routes.push({
        path: `/blog/${post.slug}`,
        // seoTitle/seoDescription override head metadata only; h1 and the
        // BlogPosting headline below keep post.title/post.excerpt.
        title: post.seoTitle || `${post.title} | LuxeMia`,
        description: post.seoDescription || post.excerpt || `${post.title} — read the full guide on the LuxeMia blog.`,
        h1: post.title,
        content: `${post.slug === 'indian-to-us-clothing-size-conversion-guide' ? sizingNextStepsHtml : ''}${hydratedBody}${SHOP_THE_LOOK_BLOG_SLUGS.has(post.slug) ? shopTheLookHtml() : ''}${sourceReview}`,
        blogPost: {
          publishedAt: post.publishedAt,
          updatedAt: post.updatedAt,
          factCheckedAt: post.factCheckedAt,
          sources: post.sources || [],
        },
      });
      autoBlogCount++;
    }
    console.log(`[prerender] Published ${allBlogPosts.length} blog articles, ${allCategoryGroups.length} active hubs, and auto-generated ${autoBlogCount} missing article routes`);
  } catch (err) {
    console.error(`[prerender] WARNING: Failed to load published blog data: ${err.message}`);
    console.error('[prerender] Blog output may be incomplete; coverage verification will fail if a registered route is missing.');
  }

  // Resolve dedicated commercial collection routes from the same category
  // configuration and subcategory matcher used by the hydrated storefront.
  // Filtering the complete catalog by subcategory before the 50-product
  // prerender cap keeps these high-intent pages from inheriting an unrelated
  // first page of their broader category.
  const [commercialLandingModule, productFiltersModule] = await Promise.all([
    loadTsModule('src/config/commercialLandingPages.tsx'),
    loadTsModule('src/lib/productFilters.ts'),
  ]);
  applyCommercialLandingSubcategory = productFiltersModule.applySubcategory;

  for (const route of routes.filter((candidate) => candidate.commercialLanding)) {
    const config = commercialLandingModule.getCommercialLandingConfig(route.commercialLanding);
    const subcategorySlug = commercialLandingModule.getCommercialLandingSubcategory(route.commercialLanding);
    const subcategory = config.subcategories.find((candidate) => candidate.slug === subcategorySlug);
    if (!subcategory) {
      throw new Error(`Missing subcategory '${subcategorySlug}' for ${route.path}`);
    }
    route.category = config.slug;
    route.prerenderSubcategory = subcategory;
  }

  // A product marked as permanently retired must never retain bot-facing
  // prerendered HTML or a manifest entry. Remove stale fixed-route entries
  // before loading current catalog data; the same handle is also excluded from
  // Shopify's broad catalog response below.
  const retiredFixedRouteCount = routes.length;
  for (let index = routes.length - 1; index >= 0; index--) {
    const routePath = routes[index].path;
    if (
      routePath.startsWith('/product/') &&
      (
        RETIRED_PRODUCT_HANDLES.has(routePath.slice('/product/'.length)) ||
        HIDDEN_BILLING_PRODUCT_HANDLES.has(routePath.slice('/product/'.length))
      )
    ) {
      routes.splice(index, 1);
    }
  }
  const retiredFixedRoutesRemoved = retiredFixedRouteCount - routes.length;
  if (retiredFixedRoutesRemoved > 0) {
    console.log(`[prerender] Removed ${retiredFixedRoutesRemoved} explicit 410 product route(s) from the fixed prerender inventory.`);
  }

  // Pre-fetch live Shopify product data so /product/* prerendered HTML
  // emits valid Product JSON-LD with image, description, and offers.price.
  const productMap = await fetchAllShopifyProducts();
  // A fixed route is presentation metadata, not proof that an archived or
  // unpublished product is still available. Only the complete current catalog
  // may authorize product HTML, schema, links, and manifest entries.
  const liveRoutes = retainLiveProductRoutes(routes, productMap);
  const unavailableCount = routes.length - liveRoutes.length;
  routes.splice(0, routes.length, ...liveRoutes);
  if (unavailableCount) console.log(`[prerender] Omitted ${unavailableCount} fixed product routes absent from the current catalog`);
  const hardcodedProductHandles = new Set();
  for (const route of routes) {
    if (route.path.startsWith('/product/')) {
      const handle = route.path.slice('/product/'.length);
      hardcodedProductHandles.add(handle);
      const live = productMap.get(handle);
      if (live) {
        route.product = live;
        // The hardcoded route inventory predates some Shopify title cleanups.
        // Keep static H1, schema, breadcrumb, and hydrated title parity by
        // normalizing the current live title before HTML is rendered.
        route.h1 = sanitizeProductTitle(live.title || route.h1) || route.h1;
        // Same for the bot-facing <title> and meta description: hardcoded
        // entries go stale the moment Shopify SEO fields change, so prefer
        // the live Search-engine listing whenever it is present and the
        // listing carries a reviewed-copy or source-verified tag.
        const liveSeoTitle = hasReviewedProductCopy(live.tags, live.id) ? (live.seo?.title || '').trim() : sanitizeProductTitle((live.seo?.title || '').trim());
        const liveSeoDescription = hasReviewedProductCopy(live.tags, live.id)
          ? (live.seo?.description || '')
          : '';
        if (liveSeoTitle) route.title = liveSeoTitle;
        if (liveSeoDescription) route.description = liveSeoDescription;
      }
    }
  }

  // Auto-generate a route entry for every Shopify product NOT already in the
  // hardcoded list. This guarantees a prerendered HTML file with valid Product
  // JSON-LD exists for every /product/<handle> on the live site (was previously
  // only ~73 of 360 products — the rest fell through to the empty SPA shell
  // with no Product schema, breaking GMC validation).
  for (const [handle, p] of productMap.entries()) {
    if (RETIRED_PRODUCT_HANDLES.has(handle) || HIDDEN_BILLING_PRODUCT_HANDLES.has(handle) || hardcodedProductHandles.has(handle)) continue;
    // Prefer Shopify admin "Search engine listing" (SEO) fields when set.
    // Falls back to plain product title + " | LuxeMia" suffix.
    // IMPORTANT: when seoTitle is set, use it VERBATIM. Shopify's SEO title
    // field is the complete title the user wants shown in search results —
    // Shopify itself often auto-populates it as "{productTitle} | {shopName}",
    // so appending " | LuxeMia" here would produce "... | LuxeMia | LuxeMia".
    const seoTitle = hasReviewedProductCopy(p.tags, p.id) ? (p.seo?.title || '').trim() : sanitizeProductTitle((p.seo?.title || '').trim());
    const seoDescription = hasReviewedProductCopy(p.tags, p.id) ? (p.seo?.description || '') : '';

    // ─── USP-enhanced title generation ──────────────────────────────────────
    // When no Shopify SEO title is set, inject fabric/color USP into the title
    // to carve out high-converting long-tail niches (e.g., "Maroon Raw Silk
    // Bridal Lehenga | Hand Embroidery | LuxeMia") that corporate catalogs lack.
    const desc = buildVerifiedProductCopy(p);
    const baseTitle = sanitizeProductTitle(p.title || handle);
    const productIsJewelry = isJewelryProduct(p.productType, baseTitle);
    const titleDescLower = `${baseTitle} ${desc}`.toLowerCase();

    // Fabric + color detection arrays (shared by title + description generation)
    const fabrics = ['raw silk', 'banarasi silk', 'kanchipuram silk', 'kanjivaram', 'georgette', 'chiffon', 'velvet', 'organza', 'chinnon', 'chinon', 'crepe', 'net', 'cotton', 'satin', 'taffeta', 'jacquard', 'tussar', 'brocade', 'silk', 'art silk'];
    const colors = ['maroon', 'wine', 'burgundy', 'red', 'pink', 'rani pink', 'baby pink', 'dusty rose', 'blue', 'navy', 'royal blue', 'sky blue', 'teal', 'green', 'emerald', 'olive', 'mint', 'sage', 'yellow', 'gold', 'mustard', 'orange', 'peach', 'coral', 'rust', 'purple', 'lavender', 'plum', 'mauve', 'lilac', 'white', 'ivory', 'cream', 'beige', 'black', 'grey', 'gray', 'champagne', 'copper', 'bronze'];
    const matchWord = (term) => new RegExp("\\b" + term.replace(/[^a-z0-9]/gi, "[^a-z0-9]") + "\\b", "i").test(titleDescLower);
    const longestFirst = (list) => [...list].sort((a, b) => b.length - a.length);
    const foundFabric = productIsJewelry ? undefined : longestFirst(fabrics).find(matchWord);
    const foundColor = longestFirst(colors).find(matchWord);

    let title;
    if (seoTitle) {
      title = seoTitle;
    } else {
      // Build USP suffix: "in Maroon Raw Silk" or "in Raw Silk" or ""
      let uspSuffix = '';
      if (foundFabric && foundColor) {
        uspSuffix = ` in ${foundColor.charAt(0).toUpperCase() + foundColor.slice(1)} ${foundFabric.charAt(0).toUpperCase() + foundFabric.slice(1)}`;
      } else if (foundFabric) {
        uspSuffix = ` in ${foundFabric.charAt(0).toUpperCase() + foundFabric.slice(1)}`;
      }

      // Keep title under 70 chars for SERP display
      const candidateTitle = `${baseTitle}${uspSuffix} | LuxeMia`;
      title = candidateTitle.length > 70
        ? `${baseTitle} | LuxeMia`
        : candidateTitle;
    }

    // ─── USP-enhanced fallback description ──────────────────────────────────
    // Injects fabric, color, and shipping turnaround into the fallback so even
    // products with thin Shopify descriptions get unique, keyword-rich meta.
    const fabricPhrase = foundFabric ? ` ${foundFabric.charAt(0).toUpperCase() + foundFabric.slice(1)}` : '';
    const colorPhrase = foundColor ? ` ${foundColor.charAt(0).toUpperCase() + foundColor.slice(1)}` : '';
    const fallbackDesc = productIsJewelry
      ? `Shop ${baseTitle} at LuxeMia. Indian jewelry with shipping to addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. Review the listing for exact materials, finish, stones, and included pieces.`
      : `Shop the${colorPhrase}${fabricPhrase} ${baseTitle} at LuxeMia. Indian ethnic wear with shipping to addresses in the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius; current rates are shown at checkout.`;
    const description = seoDescription || generateProductMetaDescription('', p.productType || '', baseTitle, undefined, foundColor, foundFabric);
    routes.push({
      path: `/product/${handle}`,
      title,
      description,
      h1: sanitizeProductTitle(p.title) || handle,
      content: `<p>${escapeHtml(desc || fallbackDesc).slice(0, 1200)}</p>`,
      product: p,
    });
  }
  console.log(`[prerender] Total /product/* routes after Shopify merge: ${routes.filter(r => r.path.startsWith('/product/')).length}`);
  // Clean supplier-title artifacts BEFORE duplicate-title handling: recover
  // titles stored pre-truncated (trailing ellipsis) by falling back to the
  // full product title, strip stale price suffixes ("- $146", "- $162 - $162")
  // and dangling trailing conjunctions ("... Blouse And", "... On The").
  for (const route of routes) {
    if (!route.path.startsWith('/product/')) continue;
    const fallback = (route.product && route.product.title) || route.h1 || '';
    const cleanedTitle = cleanProductDisplayTitle(route.title, fallback);
    if (cleanedTitle) route.title = cleanedTitle;
    if (route.h1) {
      const cleanedH1 = cleanProductDisplayTitle(route.h1, route.product && route.product.title);
      if (cleanedH1) route.h1 = cleanedH1;
    }
  }
  // Generate metadata from the same current catalog fields for fixed and
  // automatically discovered product routes, rather than stale SEO excerpts.
  for (const route of routes) {
    if (!route.path.startsWith('/product/') || !route.product) continue;
    const p = route.product;
    const attrs = getListedProductAttributes(p);
    const price = p.priceRange?.minVariantPrice;
    const reviewedSeoTitle = hasReviewedProductCopy(p.tags, p.id) ? (p.seo?.title || '').trim() : sanitizeProductTitle((p.seo?.title || '').trim());
    const reviewedSeoDescription = hasReviewedProductCopy(p.tags, p.id) ? (p.seo?.description || '').trim() : '';
    route.title = reviewedSeoTitle || `${sanitizeProductTitle(p.title)} | LuxeMia`;
    route.description = reviewedSeoDescription || generateProductMetaDescription('', p.productType || '', p.title,
      price?.currencyCode === 'USD' ? price.amount : undefined, attrs.color, attrs.material, attrs.includedPieces);
  }
  disambiguateDuplicateProductRouteTitles(routes);

  let count = 0;
  let productCount = 0;
  for (const route of routes) {
    const html = generateHtml(template, route, productMap);

    // Create directory structure: / -> _prerender/index.html, /suits -> _prerender/suits.html
    let outFile;
    if (route.path === '/') {
      outFile = path.join(prerenderDir, 'index.html');
    } else {
      // /blog/some-slug -> _prerender/blog/some-slug.html
      const parts = route.path.slice(1); // remove leading /
      const dir = path.dirname(parts);
      if (dir !== '.') {
        fs.mkdirSync(path.join(prerenderDir, dir), { recursive: true });
      }
      outFile = path.join(prerenderDir, `${parts}.html`);
    }

    fs.writeFileSync(outFile, html);
    count++;
    if (route.path.startsWith('/product/')) productCount++;
  }

  console.log(`[prerender] Pre-rendered ${count} total routes to ${prerenderDir}/`);
  console.log(`[prerender] Product pages: ${productCount}`);
  console.log(`[prerender] Static/blog pages: ${count - productCount}`);

  // Fail the build loudly if Shopify fetch returned no products.
  // This prevents deploying a site where every product page returns an empty SPA shell.
  if (SHOPIFY_STOREFRONT_TOKEN && productCount < 10) {
    console.error(`\n[prerender] CRITICAL BUILD FAILURE`);
    console.error(`[prerender] Only ${productCount} product HTML files generated but SHOPIFY_STOREFRONT_TOKEN is set.`);
    console.error(`[prerender] This means the Shopify Storefront API returned 0 products.`);
    console.error(`[prerender] Possible causes:`);
    console.error(`[prerender]   - SHOPIFY_STOREFRONT_TOKEN is set but invalid or expired`);
    console.error(`[prerender]   - Shopify store has no published products`);
    console.error(`[prerender]   - Shopify API rate limit hit`);
    console.error(`[prerender]   - Network error connecting to Shopify`);
    console.error(`[prerender] Fix: verify the token at Vercel → Project → Settings → Environment Variables`);
    process.exit(1);
  }

  // Write prerenderManifest.ts with the EXACT set of product handles that have
  // prerendered HTML files. Middleware imports this so it knows which handles to
  // rewrite without self-HTTP requests or mismatches with generate-routes output.
  const prerenderedHandles = routes
    .filter(r => r.path.startsWith('/product/'))
    .map(r => r.path.slice('/product/'.length));

  const manifestContent = `// AUTO-GENERATED by scripts/prerender.js — do not edit manually.
// Contains the exact set of product handles with a prerendered HTML file in dist/_prerender/product/.
// Regenerated on each build. Imported by middleware.ts to avoid self-HTTP HEAD requests.

export const PRERENDERED_PRODUCT_HANDLES: Set<string> = new Set([
${prerenderedHandles.map(h => `  '${h}',`).join('\n')}
]);
`;

  const manifestPath = path.resolve(__dirname, '../src/lib/prerenderManifest.ts');
  fs.writeFileSync(manifestPath, manifestContent, 'utf-8');
  console.log(`[prerender] Written src/lib/prerenderManifest.ts with ${prerenderedHandles.length} product handles`);

  const buildManifestPath = path.join(prerenderDir, 'manifest.json');
  fs.writeFileSync(
    buildManifestPath,
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      routes: routes.map((route) => route.path),
      productHandles: prerenderedHandles,
    }, null, 2),
    'utf-8'
  );
  console.log(`[prerender] Written ${buildManifestPath} with ${routes.length} routes`);
}

main().catch(err => {
  console.error('[prerender] Fatal error:', err);
  process.exit(1);
});
