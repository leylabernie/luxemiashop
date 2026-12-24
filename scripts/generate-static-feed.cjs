#!/usr/bin/env node
/**
 * Generate STATIC Google Merchant Center XML Product Feed at build time.
 *
 * WHY: Build a validated feed artifact that is available as a fallback and can be
 * validated against fresh Shopify catalog data during release verification.
 *
 * Feed URL: https://luxemia.shop/merchant-feed.xml
 * Compatibility route: https://luxemia.shop/api/merchant-feed redirects to this artifact.
 *
 * Run: node scripts/generate-static-feed.cjs
 * Automatically run during: npm run build
 */

const fs = require('fs');
const path = require('path');
const {
  fetchCompleteStorefrontCatalog,
  productVariantsPageQuery,
} = require('./storefront-catalog.cjs');
const { SHIPPING_TIMING_NOTICE } = require('../src/config/shippingTiming.cjs');
const esbuild = require('esbuild');
const {
  containsExactPhrase,
  inferColorFromText,
} = require('../merchant-feed-color.cjs');
const {
  getSizeOption,
  getMerchantAgeGroup,
  isSizeOptionName,
  normalizeOptionName,
} = require('../merchant-feed-size.cjs');

function loadTsModule(relativePath) {
  const result = esbuild.buildSync({
    entryPoints: [path.resolve(__dirname, '..', relativePath)],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    write: false,
    logLevel: 'silent',
  });
  const module = { exports: {} };
  const execute = new Function('module', 'exports', 'require', result.outputFiles[0].text);
  execute(module, module.exports, require);
  return module.exports;
}

const {
  MERCHANT_GOOGLE_PRODUCT_CATEGORY,
  getMerchantGoogleProductCategory,
  isExplicitStandaloneOutfitSetTitle,
} = loadTsModule('src/lib/merchantTaxonomy.ts');

const { getCatalogMaterial } = loadTsModule('src/lib/catalogMaterial.ts');
const { getTitleDesignDetails } = loadTsModule('src/lib/merchantDesignDetails.ts');
const { selectMerchantImage } = loadTsModule('src/lib/merchantImages.ts');
const { normalizeShopifyMerchantImageUrl } = loadTsModule('src/lib/merchantImageUrl.ts');

const SITE_URL = 'https://luxemia.shop';
// Retired products redirect (301) from the storefront (see
// src/data/legacyGoneProductHandles.json). A merchant feed item pointing at
// a redirect wastes Merchant Center review and can trigger item disapprovals, so
// retired handles are excluded at generation time in both the live-catalog
// path and the checked-in snapshot fallback path.
const GONE_PRODUCT_HANDLES = new Set(
  [...JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/data/legacyGoneProductHandles.json'), 'utf8')), ...require('../src/data/reversiblyArchivedProductHandles.json')],
);
// U.S. shipping is account-managed: $14.99 below $150; $150+ may qualify for
// free shipping after discounts, subject to checkout eligibility. Do not emit
// a U.S. price override: it suppresses the account's order-total
// threshold (including multi-item carts) and delivery settings. Keep the other
// six destination overrides unchanged until their account policies are verified.
// https://support.google.com/merchants/answer/6324484
const SHIPPING_FEED_XML = [
  ['CA', '24.99 USD'],
  ['GB', '24.99 USD'],
  ['AU', '29.99 USD'],
  ['NZ', '29.99 USD'],
  ['ZA', '49.99 USD'],
  ['MU', '59.99 USD'],
].map(([country, price]) => `<g:shipping><g:country>${country}</g:country><g:service>Standard</g:service><g:price>${price}</g:price></g:shipping>`).join('\n    ');
const SHOPIFY_STOREFRONT_URL = 'https://lovable-project-zlh0w.myshopify.com/api/2025-10/graphql.json';
const SHOPIFY_STOREFRONT_TOKEN = process.env.SHOPIFY_STOREFRONT_TOKEN || '';
const MERCHANT_FEED_REFRESH_SOURCE = process.env.MERCHANT_FEED_REFRESH_SOURCE || '';
const IS_RELEASE_BUILD = ['1', 'true'].includes((process.env.CI || '').toLowerCase())
  || process.env.VERCEL === '1'
  || Boolean(process.env.VERCEL_ENV)
  || process.env.GITHUB_ACTIONS === 'true'
  || process.env.NETLIFY === 'true'
  || process.env.CF_PAGES === '1';
// Verified retained catalog on 2026-09-22 after the owner-directed removal of
// every product with fewer than two images: 168 garments, 1,357 variants.
const MIN_EXPECTED_OFFER_COUNT = 1200;
// Preserve known size facts without inventing finished sizes for new unstitched fabric sets.
const MIN_SIZED_OFFER_COUNT = 1000;
const MIN_MATERIAL_COVERAGE_RATIO = 0.82;
const MAX_LOCAL_SNAPSHOT_AGE_DAYS = 7;

// Canonical brand name. Shopify vendor field can drift in casing
// (e.g. "Luxemia" vs "LuxeMia") which trips Google Merchant Center
// brand-consistency checks. Always emit this exact string.
const BRAND_NAME = 'LuxeMia';
const CURRENT_SHIPPING_SUMMARY = `Tracked shipping is available to seven countries. ${SHIPPING_TIMING_NOTICE} U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility. Other destination rates are shown at checkout. Tracking is sent after dispatch.`;
const HIDDEN_BILLING_PRODUCT_HANDLES = new Set([
  'luxemia-tailoring-saree-finishing-add-ons',
]);

const ALL_PRODUCTS_QUERY = `
  query GetAllProducts($first: Int!, $after: String) {
    products(first: $first, after: $after, sortKey: CREATED_AT, reverse: true) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          title
          description
          fabricMetafield: metafield(namespace: "custom", key: "fabric") { value }
          materialMetafield: metafield(namespace: "custom", key: "material") { value }
          handle
          vendor
          productType
          tags
          availableForSale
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
          images(first: 11) {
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

// ─── Helpers ────────────────────────────────────────────────────────────────

function escapeXml(str) {
  if (!str) return '';
  const validXmlText = Array.from(String(str)).filter((character) => {
    const codePoint = character.codePointAt(0) || 0;
    return codePoint === 0x09
      || codePoint === 0x0a
      || codePoint === 0x0d
      || (codePoint >= 0x20 && codePoint <= 0xd7ff)
      || (codePoint >= 0xe000 && codePoint <= 0xfffd)
      || (codePoint >= 0x10000 && codePoint <= 0x10ffff);
  }).join('');

  return validXmlText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Google Merchant Center rejects image URLs whose path ends in .webp even
// when Shopify's format=jpg transform serves real JPEG bytes. These source
// files are committed as real JPEGs under public/images/gmc/ and substituted
// here; a new .webp source must be converted and added to this map.
const WEBP_SOURCE_LOCAL_JPG = {
  '17708061151830169163': '/images/gmc/17708061151830169163.jpg',
  '17708061181515555860': '/images/gmc/17708061181515555860.jpg',
  '17708061281660913802': '/images/gmc/17708061281660913802.jpg',
  '17708061311818557654': '/images/gmc/17708061311818557654.jpg',
  '17708061321986578299': '/images/gmc/17708061321986578299.jpg',
  '178704753992368782': '/images/gmc/178704753992368782.jpg',
};

const SHOPIFY_STORE_FILES_WEBP_RE =
  /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0746\/4707\/7035\/files\/([A-Za-z0-9][A-Za-z0-9._-]{0,200})\.webp(?:\?(.*))?$/i;

function rewriteShopifyWebpToGmcJpg(url) {
  const match = url.match(SHOPIFY_STORE_FILES_WEBP_RE);
  if (!match || match[1].includes('..')) return null;
  const basename = match[1];
  if (WEBP_SOURCE_LOCAL_JPG[basename]) {
    return `${SITE_URL}${WEBP_SOURCE_LOCAL_JPG[basename]}`;
  }
  const query = match[2] || '';
  const versionMatch = query.match(/(?:^|&)v=(\d{1,15})(?:&|$)/);
  const versionSuffix = versionMatch ? `?v=${versionMatch[1]}` : '';
  return `${SITE_URL}/gmc-images/${basename}.jpg${versionSuffix}`;
}

function forceJpeg(url) {
  if (!url) return url;
  // Match the live GMC feed: drop thumbnail/crop transforms before JPEG routing.
  url = normalizeShopifyMerchantImageUrl(url);
  if (/\.webp(\?|$)/i.test(url)) {
    const basename = (url.match(/\/([^/?]+)\.webp/i) || [])[1] || '';
    if (WEBP_SOURCE_LOCAL_JPG[basename]) return `${SITE_URL}${WEBP_SOURCE_LOCAL_JPG[basename]}`;
    const proxiedJpg = rewriteShopifyWebpToGmcJpg(url);
    if (proxiedJpg) return proxiedJpg;
    console.warn(`[merchant-feed] .webp image URL has no local JPG conversion: ${url}`);
  }
  if (url.includes('kesimg.b-cdn.net')) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set('format', 'jpg');
      return parsed.toString();
    } catch {
      const sep = url.includes('?') ? '&' : '?';
      return `${url}${sep}format=jpg`;
    }
  }
  if (!url.match(/\.(jpg|jpeg|png|gif)(\?|$)/i) && !url.includes('format=')) {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}format=jpg`;
  }
  return url;
}

function getSizes(product) {
  const sizeOption = product.options?.find((option) =>
    isSizeOptionName(option?.name)
  );
  if (!sizeOption) return [];
  return sizeOption.values
    .filter(Boolean)
    .map((value) => value.toLowerCase() === 'free size' ? 'One Size' : value);
}

function getGender(productType, title) {
  const text = `${productType || ''} ${title || ''}`.toLowerCase();
  if (/\b(?:women|womens|women's|female)\b/.test(text)) return 'female';
  if (/\b(?:men|mens|men's|male|groom|sherwanis?|kurta pajama|nehru jackets?|jodhpuris?)\b/.test(text)) return 'male';
  return 'female';
}

// Always return the canonical brand string. Shopify's `vendor` field is
// merchant-supplied and can be empty or have wrong casing; normalize anything
// that looks like our own brand and fall back to BRAND_NAME otherwise.
function normalizeBrand(vendor) {
  const raw = (vendor || '').trim();
  if (!raw) return BRAND_NAME;
  if (/^luxemi(?:a|ashop)$/i.test(raw.replace(/[^a-z0-9]/gi, ''))) return BRAND_NAME;
  return raw;
}

function isValidGtin(value) {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return false;

  const body = value.slice(0, -1);
  let sum = 0;
  let weight = 3;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10 === Number(value.at(-1));
}

function normalizeGtin(value) {
  const digits = (value || '').replace(/[\s-]/g, '');
  return isValidGtin(digits) ? digits : '';
}

function normalizeMpn(value) {
  return Array.from(value || '')
    .filter((character) => {
      const codePoint = character.codePointAt(0) || 0;
      return codePoint >= 0x20 && codePoint !== 0x7f;
    })
    .join('')
    .trim()
    .slice(0, 70);
}

/** Simple string hash for deterministic picking. */
function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return hash;
}

function sanitizeFeedTitle(text) {
  let clean = text
    .replace(/\s*\|\s*Ready to Ship/gi, '')
    .replace(/ready[- ]to[- ]ship/gi, 'available online')
    .replace(/\b(?:buy|shop now)\b/gi, '')
    .replace(/\b(?:handcrafted|artisan[- ]made|authentic)\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[-–—|:;,\s]+|[-–—|:;,\s]+$/g, '')
    .trim();
  // Supplier titles sometimes arrive truncated mid-phrase (e.g. "... Blouse
  // And"). GMC listings that read "And" at the end look broken to shoppers.
  for (let i = 0; i < 3; i += 1) {
    const stripped = clean.replace(/\s+(?:and|with|for|the|in|on|of|&)\s*$/i, '').trim();
    if (stripped === clean) break;
    clean = stripped;
  }
  return clean;
}

const MERCHANT_TITLE_MAX_LENGTH = 150;
const WEDDING_PRIORITY_PRODUCT_LIMIT = 30;

function trimMerchantTitle(text, maxLength = MERCHANT_TITLE_MAX_LENGTH) {
  const clean = sanitizeFeedTitle(text);
  if (clean.length <= maxLength) return clean;
  const shortened = clean.slice(0, maxLength + 1).replace(/\s+\S*$/, '').trim();
  return shortened || clean.slice(0, maxLength).trim();
}

function stripInjectedNavratriSuffix(title, handle = '') {
  if (/\b(?:navratri|garba|chaniya|dandiya)\b/i.test(handle || '')) {
    return title;
  }
  return String(title || '')
    .replace(/\s+[—–-]\s+(?:Navratri\s+)?Garba Outfit\b/gi, '')
    .replace(/\s+[—–-]\s+Navratri\b/gi, '')
    .trim();
}

function merchantProductSearchText(product) {
  return [
    product.handle || '',
    product.title || '',
    product.productType || '',
    ...(product.tags || []),
  ].join(' ').toLowerCase();
}

function isExplicitNavratriProduct(product) {
  const text = `${product.handle || ''} ${stripInjectedNavratriSuffix(product.title || '', product.handle)}`.toLowerCase();
  return /\b(?:navratri|garba|chaniya|dandiya)\b/.test(text);
}

function weddingSeasonPriorityScore(product) {
  if (isExplicitNavratriProduct(product)) return 0;
  const text = merchantProductSearchText(product);
  let score = 0;
  if (/\bbridal\b/.test(text)) score += 14;
  if (/\b(?:wedding|reception|sangeet|mehendi|mehndi|baraat|groom|ceremony)\b/.test(text)) score += 10;
  if (/\b(?:sherwani|banarasi|couple)\b/.test(text)) score += 8;
  if (/\b(?:lehenga|anarkali|sharara|gharara)\b/.test(text)) score += 6;
  if (/\b(?:saree|palazzo|plazzo|salwar|indo[- ]?western)\b/.test(text)) score += 4;
  if (/\b(?:silk|velvet|organza|chinon|tissue|brocade|satin|georgette)\b/.test(text)) score += 3;
  if (/\b(?:zardozi|zardosi|zari|sequin|embroider|kundan|pearl|cutdana)\b/.test(text)) score += 2;
  return score;
}

function selectWeddingPriorityHandles(products) {
  const uniqueProducts = new Map();
  for (const product of products) {
    if (!product?.handle || uniqueProducts.has(product.handle)) continue;
    const score = weddingSeasonPriorityScore(product);
    if (score > 0) uniqueProducts.set(product.handle, { product, score });
  }

  return new Set(
    [...uniqueProducts.values()]
      .sort((a, b) => b.score - a.score || a.product.handle.localeCompare(b.product.handle))
      .slice(0, WEDDING_PRIORITY_PRODUCT_LIMIT)
      .map(({ product }) => product.handle)
  );
}

function getSeasonalCustomLabel(product, weddingPriorityHandles) {
  if (product?.handle && weddingPriorityHandles.has(product.handle)) {
    return 'wedding_season_2026_priority';
  }
  if (product && isExplicitNavratriProduct(product)) {
    return 'navratri_2026_classic';
  }
  return '';
}

// Keep Merchant titles strictly aligned with the product's actual landing-page
// name so Google Merchant Center never flags synthetic seasonal suffixes and
// wedding/bridal styles rank for their true garment terms.
function buildMerchantBaseTitle(baseTitle, handle) {
  const cleaned = stripInjectedNavratriSuffix(baseTitle, handle);
  return trimMerchantTitle(cleaned);
}

function composeMerchantVariantTitle(baseTitle, variantLabel) {
  const cleanBase = sanitizeFeedTitle(baseTitle);
  const cleanVariant = sanitizeFeedTitle(variantLabel || '');
  if (!cleanVariant) return trimMerchantTitle(cleanBase);

  const separator = ' — ';
  const maximumBaseLength = Math.max(40, MERCHANT_TITLE_MAX_LENGTH - separator.length - cleanVariant.length);
  const seasonalSuffix = cleanBase.match(/ — ((?:Navratri )?Garba Outfit|Navratri)$/)?.[0] || '';
  const shortenedBase = seasonalSuffix && cleanBase.length > maximumBaseLength
    ? `${trimMerchantTitle(cleanBase.slice(0, -seasonalSuffix.length), maximumBaseLength - seasonalSuffix.length)}${seasonalSuffix}`
    : trimMerchantTitle(cleanBase, maximumBaseLength);
  return `${shortenedBase}${separator}${cleanVariant}`.slice(0, MERCHANT_TITLE_MAX_LENGTH).trim();
}

function getMerchantProductType(productType, title) {
  const typeText = (productType || '').toLowerCase();
  const titleText = (title || '').toLowerCase();
  const text = `${typeText} ${titleText}`;
  const root = 'Apparel & Accessories';

  if (/\b(?:jewelry|jewellery|necklaces?|chokers?|earrings?|bangles?|bracelets?|maang tikka|rings?)\b/.test(text)) {
    return `${root} > Jewelry > Indian Jewelry`;
  }
  if (/\bblouses?\b/.test(typeText)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing > Saree Blouses`;
  }
  if (isExplicitStandaloneOutfitSetTitle(title)) {
    return `${root} > Clothing > Outfit Sets`;
  }
  if (/\b(?:sarees?|saris?)\b/.test(text)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing > Sarees`;
  }
  if (/\b(?:lehengas?|lehngas?|chaniyas?|cholis?)\b/.test(text)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing > Lehengas & Chaniya Choli`;
  }
  if (/\b(?:sets?|suits?)\b/.test(typeText)
    || /\b(?:salwars?|kameez|shararas?|ghararas?|gararas?|palazzos?|plazzos?|churidars?|patialas?|co-?ords?|outfit sets?)\b/.test(text)
    || /\b(?:anarkalis?|capes?|kurtas?)\b[^.]{0,30}\b(?:sets?|suits?|with dupatta)\b/.test(text)
    || /\b(?:sets?|suits?)\b[^.]{0,30}\b(?:anarkalis?|capes?|kurtas?)\b/.test(text)) {
    return `${root} > Clothing > Outfit Sets`;
  }
  if (/\b(?:sherwanis?|men|mens|men's|menswear|kurta pajama|nehru jackets?|jodhpuris?)\b/.test(text)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing > Sherwanis & Men's Kurtas`;
  }
  if (/\b(?:salwars?|kameez|shararas?|ghararas?|anarkalis?|palazzos?|plazzos?|churidars?|patialas?|kurtis?)\b/.test(text)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing > Salwar Kameez & Suits`;
  }
  if (/\bblouses?\b/.test(text)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing > Saree Blouses`;
  }
  if (/\b(?:indo.?western|fusion|co-?ords?|jumpsuits?|cape sets?)\b/.test(text)) {
    return `${root} > Clothing > Indian Ethnic Wear > Indo-Western Clothing`;
  }
  if (/(?:gowns?|dresses?)/.test(text)) {
    return `${root} > Clothing > Traditional & Ceremonial Clothing`;
  }
  if (/gown/i.test(text)) console.error("[gown-debug] returning Traditional for: " + text);
  return `${root} > Clothing > Indian Ethnic Wear`;
}

function sanitizeShippingAndBoilerplate(text) {
  return text
    .replace(/Free worldwide shipping to [^.]+?(?:arriving in |delivered in |within )?7-10 business days/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Free worldwide shipping to [^.]+?via DHL\/USPS\/UPS/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Ships within 1[–-]2 business days from the USA\.\s*Free shipping on orders over \$99\./gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Shipping:\s*5-day express delivery to USA and Canada/gi, 'Shipping: Tracking provided after dispatch')
    .replace(/ready to ship Indian wear USA/gi, 'Indian ethnic wear online')
    .replace(/Free delivery over \$350,?\s*7-10 business days to the seven supported destination countries via [^.]+\./gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Fast Worldwide Shipping - Free shipping on orders over \$350, delivered in 7-10 business days to the seven supported destination countries/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Shipping: Free shipping on orders over \$350, delivered within 7-10 business days to the seven supported destination countries/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Shipping: Free delivery over \$350, 7-10 business days to the seven supported destination countries via premium courier services/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Free shipping on orders over \$350/gi, 'Current destination-based shipping is shown on the Shipping page and at checkout')
    .replace(/Shipping:\s*Free U\.S\. shipping over \$150;\s*delivered in 7-10 business days via DHL\/USPS\/UPS to the United States/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/delivered in 7-10 business days via DHL\/USPS\/UPS to the United States/gi, 'tracking is provided after dispatch to supported destinations')
    .replace(/7-10 business days to the seven supported destination countries/gi, 'tracking is provided after dispatch to supported destinations')
    .replace(/[^.!?]*\b(?:shipping|delivery|dispatch|transit|arrival|arrive|ships?)\b[^.!?]*(?:1[–-]2|2[–-]4|3[–-]5|5[–-]7|6[–-]9|8[–-]12)\s*(?:business\s*)?days?[^.!?]*[.!?]?/gi, ' ')
    .replace(/the seven supported destination countries/gi, 'supported destinations')
    .replace(/worldwide shipping/gi, 'tracked shipping to supported destinations')
    .replace(/perfect blend of tradition and modernit[y]/gi, 'clear balance of traditional craft and ready-to-wear ease')
    .slice(0, 5000);
}

// Build a deterministic, GMC-friendly description (>=150 chars) from product
// attributes when Shopify's description is missing or too short. Avoids the
// previous fallback that produced ~110-char strings and triggered GMC
// "description too short" warnings on hundreds of items.
//
// GMC RECOMMENDATION FIX: Always include explicit "Color: X" in descriptions.
// Google Merchant Center flagged 193 products as needing color details in
// descriptions. Even when color appears in the title or g:color attribute,
// GMC wants it explicitly stated in the description text as well.
//
// GMC RECOMMENDATION FIX (Round 2): "Update descriptions for Salwar Suits —
// Add missing details to 194 products." For salwar suit types, we now generate
// rich multi-paragraph descriptions that include outfit components (kameez +
// bottom + dupatta), bottom style, work details, stitching options, and care.
function normalizeFeedDeliveryCopy(xml) {
  return xml
    .replace(/Shipping is available to United States addresses only\.[^<]*/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/U\.S\. standard shipping is \$12 below \$150 and free at \$150 and above\.[^<]*/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(/Free U\.S\. shipping at \$150 and above\.[^<]*/gi, CURRENT_SHIPPING_SUMMARY)
    .replace(
      /delivered in 7-10 business days via DHL\/USPS\/UPS to the United States/gi,
      'tracking is provided after dispatch to supported destinations',
    );
}

function normalizeFeedWhitespace(xml) {
  return `${xml.replace(/[ \t]+$/gm, '').trim()}\n`;
}

function decodeXml(text) {
  return (text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function readItemTag(itemXml, tagName) {
  const match = itemXml.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  return decodeXml(match?.[1] || '').trim();
}

// $150 U.S. free-shipping price band from the price actually paid (the sale
// price when present): under_150 below $150, 150_plus at and above.
function getPriceBandLabelFromItem(itemXml) {
  const ownXml = String(itemXml).replace(/<g:shipping>[\s\S]*?<\/g:shipping>/gi, '');
  const paidRaw = readItemTag(ownXml, 'g:sale_price') || readItemTag(ownXml, 'g:price');
  const paid = Number.parseFloat(paidRaw);
  if (!Number.isFinite(paid)) return '';
  return paid >= 150 ? '150_plus' : 'under_150';
}

function readSizeOptionFromDescription(description) {
  const optionText = String(description || '').match(
    /\bSelected options:\s*(.+?)(?:\.\s+Review the product images\b|$)/i
  )?.[1];
  if (!optionText) return '';

  for (const detail of optionText.split(/\s*;\s*/)) {
    const separatorIndex = detail.indexOf(':');
    if (separatorIndex < 1) continue;
    const optionName = detail.slice(0, separatorIndex);
    const optionValue = detail.slice(separatorIndex + 1).trim();
    if (getSizeOption([{ name: optionName, value: optionValue }])) return optionValue;
  }

  return '';
}

function readMaterialFromDescription(description) {
  return String(description || '').match(
    /(?:^|[.|])\s*Material:\s*(.+?)(?=\s*\||\.\s+|$)/i
  )?.[1]?.trim() || '';
}

function readProductHandleFromItem(itemXml) {
  const link = readItemTag(itemXml, 'g:link');
  try {
    return new URL(link).pathname.replace(/^\/product\//, '').replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function getStructuredColorFromTags(tags) {
  for (const tag of tags || []) {
    const match = String(tag).match(/^colou?r\s*:\s*(.+)$/i);
    if (match?.[1]) return match[1].trim();
  }
  return '';
}

function resolveProductColor(product, selectedOptions, variantLabel = '') {
  const colorSelection = (selectedOptions || []).find((option) =>
    ['color', 'colour'].includes(option.name?.toLowerCase())
  );
  if (colorSelection?.value) return colorSelection.value.trim();

  const colorOption = product.options?.find((option) =>
    ['color', 'colour'].includes(option.name?.toLowerCase())
  );
  if (colorOption?.values?.length === 1 && colorOption.values[0]) {
    return colorOption.values[0].trim();
  }

  const taggedColor = getStructuredColorFromTags(product.tags);
  if (taggedColor) return taggedColor;

  return inferColorFromText(`${product.title || ''} ${variantLabel}`);
}

function sanitizeExistingFeedXml(xml) {
  let itemCount = 0;

  const fallbackProducts = [...xml.matchAll(/<item>[\s\S]*?<\/item>/gi)].map(([itemXml]) => ({
    handle: readProductHandleFromItem(itemXml),
    title: readItemTag(itemXml, 'g:item_group_title') || readItemTag(itemXml, 'g:title'),
    productType: readItemTag(itemXml, 'g:custom_label_0') || readItemTag(itemXml, 'g:product_type'),
    tags: [],
  }));
  const weddingPriorityHandles = selectWeddingPriorityHandles(fallbackProducts);

  let sanitized = xml.replace(/<item>[\s\S]*?<\/item>/gi, (itemXml) => {
    itemCount += 1;
    const handle = readProductHandleFromItem(itemXml);
    if (handle && GONE_PRODUCT_HANDLES.has(handle)) return '';
    const rawTitle = readItemTag(itemXml, 'g:title') || 'Indian ethnic wear';
    const rawGroupTitle = readItemTag(itemXml, 'g:item_group_title');
    const originalBaseTitle = rawGroupTitle || rawTitle.split(/\s+[—–]\s+/)[0] || rawTitle;
    const merchantBaseTitle = buildMerchantBaseTitle(originalBaseTitle, handle);
    const variantLabel = rawGroupTitle && rawTitle.startsWith(rawGroupTitle)
      ? rawTitle.slice(rawGroupTitle.length).replace(/^\s*[—–-]\s*/, '')
      : rawTitle.match(/\s+[—–]\s+(.+)$/)?.[1]?.trim() || '';
    const title = composeMerchantVariantTitle(merchantBaseTitle, variantLabel);
    const rawProductType = readItemTag(itemXml, 'g:custom_label_0')
      || readItemTag(itemXml, 'g:product_type')
      || 'Ethnic Wear';
    const productType = getMerchantProductType(rawProductType, merchantBaseTitle);
    if (/gown/i.test(rawProductType + ' ' + merchantBaseTitle)) console.error('[sanitize-gown] raw=' + rawProductType + ' || base=' + merchantBaseTitle + ' => productType=' + productType);
    const existingColor = readItemTag(itemXml, 'g:color');
    const existingDescription = readItemTag(itemXml, 'g:description');
    const inferredColor = inferColorFromText(originalBaseTitle);
    const color = containsExactPhrase(rawTitle, existingColor)
      || containsExactPhrase(existingDescription, existingColor)
      ? existingColor
      : inferredColor || 'Multi-Color';
    const material = readItemTag(itemXml, 'g:material')
      || readMaterialFromDescription(existingDescription);
    const size = readItemTag(itemXml, 'g:size')
      || readSizeOptionFromDescription(existingDescription);
    const ageGroup = getMerchantAgeGroup([{ name: 'Age', value: size }]);
    const pattern = readItemTag(itemXml, 'g:pattern');
    const fallbackProduct = {
      title,
      productType: rawProductType,
      tags: pattern ? [`work:${pattern}`] : [],
    };
    const description = buildDescription(
      fallbackProduct,
      color,
      material,
      productType,
      title,
      size ? [{ name: 'Size', value: size }] : [],
    );
    const googleProductCategory = getMerchantGoogleProductCategory(rawProductType, merchantBaseTitle);
    const gender = getGender(rawProductType, merchantBaseTitle);
    const highlights = generateProductHighlights(fallbackProduct, color, material, productType, title, size);

    let item = itemXml
      .replace(/<g:title>[\s\S]*?<\/g:title>/i, `<g:title>${escapeXml(title)}</g:title>`)
      .replace(/<g:description>[\s\S]*?<\/g:description>/i, `<g:description>${escapeXml(description)}</g:description>`)
      .replace(/<g:google_product_category>[\s\S]*?<\/g:google_product_category>/i, `<g:google_product_category>${googleProductCategory}</g:google_product_category>`)
      .replace(/<g:product_type>[\s\S]*?<\/g:product_type>/i, `<g:product_type>${escapeXml(productType)}</g:product_type>`)
      .replace(/<g:gender>[\s\S]*?<\/g:gender>/i, `<g:gender>${gender}</g:gender>`)
      .replace(/<g:color>[\s\S]*?<\/g:color>/i, `<g:color>${escapeXml(color)}</g:color>`)
      .replace(/\s*<g:product_highlight>[\s\S]*?<\/g:product_highlight>/gi, '')
      .replace(/\s*<g:custom_label_1>[\s\S]*?<\/g:custom_label_1>/gi, '')
      .replace(/\s*<g:custom_label_2>[\s\S]*?<\/g:custom_label_2>/gi, '')
      .replace(/\s*<g:sale_price_effective_date>[\s\S]*?<\/g:sale_price_effective_date>/gi, '')
      .replace(/\s*<g:returns>[\s\S]*?<\/g:returns>/gi, '');

    item = item.replace(
      /<g:(image_link|additional_image_link)>([\s\S]*?)<\/g:\1>/gi,
      (_match, tagName, imageUrl) => `<g:${tagName}>${escapeXml(forceJpeg(decodeXml(imageUrl).trim()))}</g:${tagName}>`
    );

    if (rawGroupTitle) {
      item = item.replace(
        /<g:item_group_title>[\s\S]*?<\/g:item_group_title>/i,
        `<g:item_group_title>${escapeXml(merchantBaseTitle)}</g:item_group_title>`
      );
    }

    const seasonalLabel = getSeasonalCustomLabel(
      { handle, title: merchantBaseTitle, productType: rawProductType, tags: [] },
      weddingPriorityHandles,
    );
    if (seasonalLabel) {
      item = item.replace(
        /\s*<g:custom_label_0>/i,
        `\n    <g:custom_label_1>${seasonalLabel}</g:custom_label_1>\n    <g:custom_label_0>`
      );
    }

    const priceBandLabel = getPriceBandLabelFromItem(item);
    if (priceBandLabel) {
      item = item.replace(
        /\s*<\/item>/i,
        `\n    <g:custom_label_2>${priceBandLabel}</g:custom_label_2>\n  </item>`
      );
    }

    if (size && !/<g:size>/i.test(item)) {
      item = item.replace(
        /\s*<\/item>/i,
        `\n    <g:size>${escapeXml(size)}</g:size>\n    <g:size_type>regular</g:size_type>${ageGroup === 'adult' ? '\n    <g:size_system>US</g:size_system>' : ''}\n  </item>`
      );
    }

    if (ageGroup === 'kids') {
      item = item.replace(/<g:age_group>[^<]*<\/g:age_group>/i, '<g:age_group>kids</g:age_group>')
        .replace(/\s*<g:size_system>[^<]*<\/g:size_system>/i, '');
    }

    if (material && !/<g:material>/i.test(item)) {
      item = item.replace(
        /\s*<\/item>/i,
        `\n    <g:material>${escapeXml(material)}</g:material>\n  </item>`
      );
    }

    if (/<g:gender>/i.test(item)) {
      item = item.replace(/\s*<g:gender>/i, `\n${highlights}\n    <g:gender>`);
    } else {
      item = item.replace(/\s*<\/item>/i, `\n${highlights}\n  </item>`);
    }
    return item;
  });

  if (itemCount === 0) {
    throw new Error('Fallback merchant feed contains no products');
  }

  console.log(`[merchant-feed] Prioritized ${weddingPriorityHandles.size} wedding & celebration product groups in fallback feed`);

  sanitized = sanitized
    .replace(
      /<description>[\s\S]*?<\/description>/i,
      '<description>Shop Indian ethnic wear online at LuxeMia with shipping to United States addresses only.</description>'
    );

  return normalizeFeedWhitespace(normalizeFeedDeliveryCopy(sanitized));
}

/** Serialize the actual live-feed generation instant; snapshot fallbacks keep their source timestamp. */
function formatFeedBuildTimestamp(generatedAt = new Date()) {
  const date = generatedAt instanceof Date ? generatedAt : new Date(generatedAt);
  if (!Number.isFinite(date.getTime())) throw new Error('Merchant feed build timestamp must be a valid date');
  return date.toISOString();
}

function getFeedSnapshotStats(xml) {
  const buildDateValue = xml.match(/<last_build_date>([^<]+)<\/last_build_date>/i)?.[1]?.trim() || '';
  return {
    offers: (xml.match(/<item>/gi) || []).length,
    sizes: (xml.match(/<g:size>/gi) || []).length,
    materials: (xml.match(/<g:material>/gi) || []).length,
    buildDateValue,
    buildDateMs: Date.parse(buildDateValue),
  };
}

function assertFeedSnapshotFreshness(xml, sourceLabel) {
  const stats = getFeedSnapshotStats(xml);
  const ageMs = Date.now() - stats.buildDateMs;
  const maxAgeMs = MAX_LOCAL_SNAPSHOT_AGE_DAYS * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(stats.buildDateMs)) {
    throw new Error(`${sourceLabel} has a missing or invalid last_build_date`);
  }
  if (ageMs < 0 || ageMs > maxAgeMs) {
    throw new Error(`${sourceLabel} last_build_date ${stats.buildDateValue} is outside the ${MAX_LOCAL_SNAPSHOT_AGE_DAYS}-day local fallback window`);
  }
  return stats;
}

function assertFeedSnapshotCoverage(xml, sourceLabel) {
  const stats = assertFeedSnapshotFreshness(xml, sourceLabel);
  const failures = [];
  if (stats.offers < MIN_EXPECTED_OFFER_COUNT) failures.push(`${stats.offers} offers (minimum ${MIN_EXPECTED_OFFER_COUNT})`);
  if (stats.sizes < MIN_SIZED_OFFER_COUNT) {
    failures.push(`${stats.sizes} sized offers (minimum ${MIN_SIZED_OFFER_COUNT} verified retained offers)`);
  }
  if (stats.offers > 0 && stats.materials / stats.offers < MIN_MATERIAL_COVERAGE_RATIO) {
    failures.push(`${stats.materials}/${stats.offers} material offers (minimum ${(MIN_MATERIAL_COVERAGE_RATIO * 100).toFixed(0)}%)`);
  }
  if (failures.length > 0) {
    throw new Error(`${sourceLabel} is not a release-safe merchant snapshot: ${failures.join('; ')}`);
  }
  return stats;
}

// Remove feed items whose product link points at a retired (301-redirected) handle.
// Used by every fallback path so a preserved snapshot can never publish
// dead product URLs, even if it predates a retirement wave.
function removeRetiredFeedItems(xml) {
  let removed = 0;
  const filtered = xml.replace(/<item>[\s\S]*?<\/item>/gi, (itemXml) => {
    const handle = readProductHandleFromItem(itemXml);
    if (handle && GONE_PRODUCT_HANDLES.has(handle)) {
      removed += 1;
      return '';
    }
    return itemXml;
  });
  return { xml: filtered, removed };
}

function copyValidatedFallbackFeed() {
  const existingFeed = path.resolve(__dirname, '../public/merchant-feed.xml');
  if (!fs.existsSync(existingFeed)) return false;

  const existingXml = fs.readFileSync(existingFeed, 'utf8');
  // The checked-in snapshot can predate a retirement wave (the current one
  // is 100% retired handles). Strip retired items and validate what would
  // actually be published; if nothing release-safe remains, fail loudly
  // via the caller instead of shipping a feed of dead URLs.
  const { xml: filteredXml, removed } = removeRetiredFeedItems(existingXml);
  if (removed > 0) console.log(`[merchant-feed] Excluded ${removed} retired (301-redirected) items from the fallback snapshot`);
  let stats;
  try {
    stats = assertFeedSnapshotCoverage(filteredXml, 'Checked-in public/merchant-feed.xml (after retired-item filtering)');
  } catch (error) {
    console.error(`[merchant-feed] Fallback snapshot is not publishable: ${error.message}`);
    return false;
  }
  const distDir = path.resolve(__dirname, '../dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, 'merchant-feed.xml'), filteredXml, 'utf8');
  console.log(`[merchant-feed] Preserved validated local snapshot (${stats.offers} offers, ${stats.sizes} sizes, ${stats.materials} materials); public/ was not rewritten`);
  return true;
}

function refreshFeedFromExplicitSnapshot(sourcePath) {
  if (IS_RELEASE_BUILD) {
    throw new Error('MERCHANT_FEED_REFRESH_SOURCE is a local recovery workflow; release/CI builds require fresh Shopify API data');
  }
  const resolvedSource = path.resolve(sourcePath);
  if (!fs.existsSync(resolvedSource)) {
    throw new Error(`Merchant feed refresh source does not exist: ${resolvedSource}`);
  }
  console.log(`[merchant-feed] Rebuilding the checked-in feed from explicit source ${resolvedSource}`);
  const sourceXml = fs.readFileSync(resolvedSource, 'utf8');
  // Normalizing copy must never make an old catalog snapshot look freshly fetched.
  assertFeedSnapshotFreshness(sourceXml, `Refresh source ${resolvedSource}`);
  const safeXml = sanitizeExistingFeedXml(sourceXml);
  const stats = assertFeedSnapshotCoverage(safeXml, `Refreshed snapshot from ${resolvedSource}`);
  const distDir = path.resolve(__dirname, '../dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, 'merchant-feed.xml'), safeXml, 'utf8');
  fs.writeFileSync(path.resolve(__dirname, '../public/merchant-feed.xml'), safeXml, 'utf8');
  console.log(`[merchant-feed] Refreshed public/ and dist/ with ${stats.offers} offers, ${stats.sizes} sizes, and ${stats.materials} materials`);
}

function getStructuredTagValues(product, prefix) {
  const matcher = new RegExp(`^${prefix}\\s*:\\s*(.+)$`, 'i');
  return [...new Set((product.tags || [])
    .map((tag) => tag.match(matcher)?.[1]?.trim() || '')
    .filter(Boolean))];
}

function getVerifiedCategorySearchPhrase(product, rawProductType, title) {
  const probe = `${product?.handle || ''} ${rawProductType || ''} ${title || ''}`.toLowerCase();
  if (/\b(?:boy|girl|kids?)\b/.test(probe)) {
    return 'Indian kids ethnic outfit for family weddings, receptions, and festive celebrations.';
  }
  if (/\bcouple\b/.test(probe)) {
    return 'Coordinated Indian couple outfit set for weddings, receptions, and festive celebrations.';
  }
  if (/\b(?:navratri|garba|chaniya|dandiya)\b/.test(probe)) {
    return /\bblouse\b/.test(probe)
      ? 'Indian festive Navratri and Garba blouse designed to pair with sarees and lehenga skirts.'
      : 'Indian Navratri chaniya choli and Garba outfit for festive dance celebrations.';
  }
  if (/\bsherwani\b/.test(probe)) {
    return 'Indian wedding and groom sherwani suited to ceremonies, baraat, and formal receptions.';
  }
  if (/\b(?:kurta\s?pajama|modi\s?jacket|nehru\s?jacket|jodhpuri|menswear|men'?s)\b/.test(probe)) {
    return 'Indian menswear ensemble for weddings, sangeet nights, receptions, and festive gatherings.';
  }
  if (/\bbridal\b/.test(probe) && /\b(?:lehenga|lehnga)\b/.test(probe)) {
    return 'Indian bridal lehenga choli ensemble designed for wedding ceremonies and grand receptions.';
  }
  if (/\b(?:lehenga|lehnga)\b/.test(probe)) {
    return 'Indian lehenga choli outfit suited to weddings, sangeet, reception, and festive celebrations.';
  }
  if (/\bbanarasi\b/.test(probe) && /\b(?:saree|sari)\b/.test(probe)) {
    return 'Banarasi Indian saree for weddings, receptions, pujas, and traditional celebrations.';
  }
  if (/\b(?:ready[- ]to[- ]wear|pre[- ]draped)\b/.test(probe) && /\b(?:saree|sari)\b/.test(probe)) {
    return 'Ready-to-wear Indian saree for wedding guests, cocktail evenings, receptions, and festive wear.';
  }
  if (/\b(?:saree|sari)\b/.test(probe)) {
    return 'Indian saree suited to wedding guests, receptions, cultural ceremonies, and festive wear.';
  }
  if (/\bblouse\b/.test(probe)) {
    return 'Indian ethnic blouse to style with sarees and lehenga skirts for weddings and celebrations.';
  }
  if (/\b(?:sharara|gharara)\b/.test(probe)) {
    return 'Indian sharara salwar kameez suit for sangeet, mehendi, wedding guests, and festive events.';
  }
  if (/\b(?:anarkali|gown)\b/.test(probe)) {
    return 'Indian Anarkali occasion silhouette for weddings, sangeet, receptions, and festive celebrations.';
  }
  if (/\b(?:palazzo|plazzo)\b/.test(probe)) {
    return 'Indian palazzo salwar kameez suit for wedding guests, family celebrations, and festive wear.';
  }
  if (/\b(?:indo[- ]?western|fusion|co-?ord|jumpsuit|cape)\b/.test(probe)) {
    return 'Contemporary Indo-Western outfit for sangeet nights, cocktail receptions, and festive events.';
  }
  if (/\b(?:suit|salwar|kameez|pakistani|kurti)\b/.test(probe)) {
    return 'Indian salwar kameez suit set for wedding events, family gatherings, and festive celebrations.';
  }
  return '';
}

function getVerifiedOccasionHighlight(product, rawProductType, title) {
  const probe = `${product?.handle || ''} ${rawProductType || ''} ${title || ''}`.toLowerCase();
  if (/\bcouple\b/.test(probe)) return 'Coordinated couple set for Indian weddings & receptions';
  if (/\b(?:navratri|garba|chaniya|dandiya)\b/.test(probe)) return 'Festive Indian style for Navratri & Garba events';
  if (/\bsherwani\b/.test(probe)) return 'Indian groom & wedding ceremony menswear';
  if (/\b(?:kurta\s?pajama|modi\s?jacket|nehru\s?jacket|jodhpuri|menswear|men'?s)\b/.test(probe)) {
    return 'Indian wedding, sangeet & festive menswear';
  }
  if (/\bbridal\b/.test(probe) && /\b(?:lehenga|lehnga)\b/.test(probe)) {
    return 'Indian bridal lehenga choli for wedding & reception wear';
  }
  if (/\b(?:lehenga|lehnga)\b/.test(probe)) {
    return 'Indian lehenga choli for weddings, sangeet & receptions';
  }
  if (/\bbanarasi\b/.test(probe) && /\b(?:saree|sari)\b/.test(probe)) {
    return 'Banarasi saree for Indian weddings, receptions & pujas';
  }
  if (/\b(?:saree|sari)\b/.test(probe)) {
    return 'Indian saree for wedding guests, receptions & celebrations';
  }
  if (/\b(?:sharara|gharara)\b/.test(probe)) {
    return 'Sharara suit for sangeet, mehendi & wedding guest wear';
  }
  if (/\b(?:anarkali|gown)\b/.test(probe)) {
    return 'Anarkali style for Indian weddings, sangeet & receptions';
  }
  if (/\b(?:palazzo|plazzo|suit|salwar|kameez|pakistani)\b/.test(probe)) {
    return 'Indian salwar suit for wedding guests & festive occasions';
  }
  return '';
}

function buildDescription(product, color, material, productType, displayTitle = '', selectedOptions = []) {
  // Merchant descriptions are rebuilt from structured catalog fields. Shopify
  // prose is intentionally excluded because old marketing and policy claims can
  // otherwise re-enter the feed long after the storefront copy is corrected.
  const title = sanitizeFeedTitle(displayTitle || product.title || 'Indian ethnic wear');
  const rawProductType = (product.productType || productType.split('>').at(-1) || 'Indian ethnic wear').trim();
  const structuredMaterial = material
    || getStructuredTagValues(product, 'material')[0]
    || getStructuredTagValues(product, 'fabric')[0]
    || '';
  const work = getStructuredTagValues(product, 'work')[0] || getTitleDesignDetails(product.title);
  const includedPieces = getStructuredTagValues(product, 'included');
  const construction = getStructuredTagValues(product, 'construction')[0] || '';
  const categorySearchPhrase = getVerifiedCategorySearchPhrase(product, rawProductType, title);
  const sizeSelection = getSizeOption(selectedOptions);
  const optionDetails = [...new Map((selectedOptions || [])
    .filter((option) => option?.name && option?.value)
    .filter((option) => normalizeOptionName(option.name) !== 'title' && normalizeOptionName(option.value) !== 'default title')
    .filter((option) => !['color', 'colour'].includes(normalizeOptionName(option.name)) && !isSizeOptionName(option.name))
    .map((option) => [normalizeOptionName(option.name), `${option.name}: ${option.value}`]))
    .values()];
  const parts = [];
  parts.push(`${title} from LuxeMia.`);
  if (categorySearchPhrase) {
    parts.push(categorySearchPhrase);
  }

  const detailsParts = [];
  if (rawProductType) detailsParts.push(`Style: ${rawProductType}`);
  if (color) detailsParts.push(`Color: ${color}`);
  if (structuredMaterial) detailsParts.push(`Material: ${structuredMaterial}`);
  if (sizeSelection?.value) detailsParts.push(`Size: ${sizeSelection.value}`);
  if (work) detailsParts.push(`Design detail: ${work}`);
  if (construction) detailsParts.push(`Supplied finish: ${construction}`);
  if (detailsParts.length > 0) {
    parts.push(`${detailsParts.join('. ')}.`);
  }
  if (includedPieces.length > 0) {
    parts.push(`Included pieces: ${includedPieces.join('; ')}.`);
  }
  if (optionDetails.length > 0) {
    parts.push(`Selected options: ${optionDetails.join('; ')}.`);
  }
  parts.push('Review the product images and available options for exact pieces, measurements, stitching status, price, and current availability before ordering.');
  parts.push(CURRENT_SHIPPING_SUMMARY);

  let out = parts.join(' ').trim();
  // Tight safety net: if attributes were sparse and we still landed under
  // 150 chars, append a closing line so GMC never sees a sub-150 description.
  if (out.length < 150) {
    out += ' Discover more Indian ethnic wear, sarees, lehengas and salwar suits at LuxeMia, with tracked delivery to seven supported countries.';
  }
  return sanitizeShippingAndBoilerplate(out);
}

// U.S. shipping stays account-managed; the retained international overrides are
// emitted separately and must not reintroduce a U.S. shipping price.

function generateProductHighlights(product, color, material, productType, title, size) {
  const highlights = [];
  const safeTags = (product.tags || []).filter((tag) =>
    !/(?:ship|deliver|return|refund|free|worldwide|guarantee|authentic|artisan|handmade|headquarter|USA|United States|Canada|Australia|DHL|USPS|UPS|FedEx)/i.test(tag)
  );
  const source = [
    title,
    productType,
    ...safeTags,
  ].join(' ').toLowerCase();

  if (color) highlights.push(`Color: ${color}`);
  if (material) highlights.push(`Material: ${material}`);

  const workTypes = [
    { pattern: /chikankari/, label: 'Chikankari embroidery' },
    { pattern: /zardozi|zardosi/, label: 'Zardozi embroidery' },
    { pattern: /zari/, label: 'Zari work' },
    { pattern: /sequin/, label: 'Sequin work' },
    { pattern: /mirror/, label: 'Mirror work' },
    { pattern: /aari/, label: 'Aari work' },
    { pattern: /embroider/, label: 'Embroidery' },
    { pattern: /woven|weaving/, label: 'Woven detailing' },
    { pattern: /print/, label: 'Printed detailing' },
  ];
  const work = workTypes.find(({ pattern }) => pattern.test(source));
  if (work) highlights.push(`Features ${work.label.toLowerCase()}`);

  const rawProductType = product?.productType || productType.split('>').at(-1) || '';
  const occasionHighlight = getVerifiedOccasionHighlight(product, rawProductType, title);
  if (occasionHighlight) highlights.push(occasionHighlight);
  if (size) highlights.push(`Size option: ${size}`);
  if (productType) highlights.push(`Product type: ${productType}`);
  highlights.push('Tracked shipping to seven supported countries; current rates are shown at checkout');

  return highlights.slice(0, 5).map((highlight) =>
    `    <g:product_highlight>${escapeXml(highlight.slice(0, 150))}</g:product_highlight>`
  ).join('\n');
}

// ─── Shopify API Fetch ──────────────────────────────────────────────────────

async function fetchAllProducts() {
  const products = await fetchCompleteStorefrontCatalog({
    url: SHOPIFY_STOREFRONT_URL,
    token: SHOPIFY_STOREFRONT_TOKEN,
    query: ALL_PRODUCTS_QUERY,
    variantQuery: productVariantsPageQuery(),
    completeVariants: true,
    fetchImpl: fetch,
  });
  return products.filter(product => product.availableForSale !== false && !HIDDEN_BILLING_PRODUCT_HANDLES.has(product.handle));
}

// ─── XML Item Generation ────────────────────────────────────────────────────

// Merchant Center limits both id and item_group_id to 50 characters.
// Preserve every already-compliant ID so existing approved offers keep their
// history. Only long handle-based IDs fall back to stable Shopify numeric IDs.
function fitMerchantId(rawId, stableFallback) {
  if (rawId.length <= 50) return rawId;
  if (stableFallback && stableFallback.length <= 50) return stableFallback;

  const hash = Math.abs(hashCode(rawId)).toString(36);
  const prefixLength = Math.max(1, 49 - hash.length);
  return `${rawId.slice(0, prefixLength)}-${hash}`.slice(0, 50);
}

function generateProductItemXml(product, variant, titleCounts, weddingPriorityHandles) {
  const handle = product.handle;
  const variantId = variant.id?.split('/').pop() || '';
  if (!/^\d+$/.test(variantId)) {
    throw new Error(`Invalid Shopify variant ID for checkout link: ${variant.id || '(missing)'}`);
  }
  const checkoutLinkTemplate = `${SITE_URL}/cart/${encodeURIComponent(variantId)}:1`;
  const variants = product.variants.edges.map((edge) => edge.node);
  const isVariantGroup = variants.length > 1;
  const selectedOptions = variant.selectedOptions || [];
  const meaningfulOptions = selectedOptions.filter((option) =>
    option.name?.toLowerCase() !== 'title' &&
    option.value?.toLowerCase() !== 'default title'
  );
  const variantLabel = [...new Set(meaningfulOptions.map((option) => option.value).filter(Boolean))].join(' / ');

  const sizeSelection = getSizeOption(selectedOptions);
  const color = resolveProductColor(product, selectedOptions, variantLabel);

  const material = getCatalogMaterial(product, selectedOptions);
  const size = sizeSelection?.value || '';
  const link = `${SITE_URL}/product/${handle}${isVariantGroup && variantId ? `?variant=${encodeURIComponent(variantId)}` : ''}`;
  const primaryImage = selectMerchantImage(handle,
    variant.image?.url || product.images.edges[0]?.node.url || '',
    product.images.edges.map(edge => edge.node.url));
  const imageUrl = primaryImage ? forceJpeg(primaryImage) : `${SITE_URL}/og-image.jpg`;
  const additionalImages = product.images.edges
    .map((edge) => edge.node.url)
    .filter((url) => url && url !== primaryImage)
    .slice(0, 10)
    .map(forceJpeg);

  const variantPrice = variant.price || product.priceRange.minVariantPrice;
  const price = parseFloat(variantPrice.amount);
  const currency = variantPrice.currencyCode;
  const compareAt = variant.compareAtPrice?.amount ? parseFloat(variant.compareAtPrice.amount) : 0;
  const hasDiscount = compareAt > price;
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Invalid price for variant ${variant.id}`);
  }
  const availability = variant.availableForSale === false ? 'out_of_stock' : 'in_stock';

  const rawProductType = product.productType || 'Ethnic Wear';
  const googleProductCategory = getMerchantGoogleProductCategory(rawProductType, product.title);
  let productType = getMerchantProductType(rawProductType, product.title);
  if (googleProductCategory === MERCHANT_GOOGLE_PRODUCT_CATEGORY.TRADITIONAL_AND_CEREMONIAL_CLOTHING
    && !/Traditional & Ceremonial Clothing|Indo-Western Clothing/i.test(productType)) {
    productType = 'Apparel & Accessories > Clothing > Traditional & Ceremonial Clothing';
  }
  const gender = getGender(rawProductType, product.title);
  const rawSku = variant.sku || variantId || '';
  const sku = rawSku.replace(/\s+/g, '-').replace(/[^a-zA-Z0-9_-]/g, '');
  const brand = normalizeBrand(product.vendor);
  const gtin = normalizeGtin(variant.barcode);
  const mpn = brand === BRAND_NAME && !gtin ? normalizeMpn(variant.sku) : '';
  const identifiers = gtin
    ? `<g:gtin>${gtin}</g:gtin>`
    : mpn
      ? `<g:mpn>${escapeXml(mpn)}</g:mpn>`
      // Missing catalog identifiers are unknown, not proof none were assigned.
      // Branded clothing may omit GTIN/MPN; the validator checks category rules.
      : '';
  const patternTag = product.tags?.find((tag) =>
    /embroider|work|print|woven/i.test(tag)
  ) || '';

  const baseTitle = product.title || '';
  const merchantBaseTitle = buildMerchantBaseTitle(baseTitle, handle);
  let displayTitle = merchantBaseTitle;
  if (variantLabel) {
    displayTitle = composeMerchantVariantTitle(merchantBaseTitle, variantLabel);
  } else if (titleCounts && titleCounts.get(baseTitle) > 1) {
    displayTitle = composeMerchantVariantTitle(merchantBaseTitle, sku || handle);
  }
  const description = buildDescription(
    product,
    color,
    material,
    productType,
    displayTitle,
    meaningfulOptions,
  );

  const productId = product.id?.split('/').pop() || '';
  const rawItemId = isVariantGroup ? `${handle}-${variantId}` : handle;
  const fallbackItemId = isVariantGroup
    ? `p${productId}-v${variantId}`
    : `p${productId}`;
  const itemId = fitMerchantId(rawItemId, fallbackItemId);
  const itemGroupId = fitMerchantId(handle, `p${productId}`);
  const groupFields = isVariantGroup
    ? `
    <g:item_group_id>${escapeXml(itemGroupId)}</g:item_group_id>
    <g:item_group_title>${escapeXml(merchantBaseTitle)}</g:item_group_title>`
    : '';

  return `
  <item>
    <g:id>${escapeXml(itemId)}</g:id>${groupFields}
    <g:title>${escapeXml(displayTitle)}</g:title>
    <g:description>${escapeXml(description)}</g:description>
    <g:link>${escapeXml(link)}</g:link>
    <g:checkout_link_template>${escapeXml(checkoutLinkTemplate)}</g:checkout_link_template>
    <g:image_link>${escapeXml(imageUrl)}</g:image_link>
    ${additionalImages.map((image) => `<g:additional_image_link>${escapeXml(image)}</g:additional_image_link>`).join('\n    ')}
    <g:availability>${availability}</g:availability>
    <g:price>${hasDiscount ? compareAt.toFixed(2) : price.toFixed(2)} ${currency}</g:price>
    ${hasDiscount ? `<g:sale_price>${price.toFixed(2)} ${currency}</g:sale_price>` : ''}
    <g:condition>new</g:condition>
    <g:brand>${escapeXml(brand)}</g:brand>
    ${SHIPPING_FEED_XML}
    <g:google_product_category>${googleProductCategory}</g:google_product_category>
    <g:product_type>${escapeXml(productType)}</g:product_type>
    ${generateProductHighlights(product, color, material, productType, displayTitle, size)}
    <g:gender>${gender}</g:gender>
    <g:age_group>${getMerchantAgeGroup(selectedOptions)}</g:age_group>
    <g:color>${escapeXml(color || 'Multi-Color')}</g:color>
    ${material ? `<g:material>${escapeXml(material)}</g:material>` : ''}
    ${patternTag ? `<g:pattern>${escapeXml(patternTag)}</g:pattern>` : ''}
    ${size ? `<g:size>${escapeXml(size)}</g:size>` : ''}
    ${size ? '<g:size_type>regular</g:size_type>' : ''}
    ${size && getMerchantAgeGroup(selectedOptions) === 'adult' ? '<g:size_system>US</g:size_system>' : ''}
    ${identifiers}
    <g:custom_label_0>${escapeXml(rawProductType)}</g:custom_label_0>
    ${(() => {
      const seasonalLabel = getSeasonalCustomLabel(product, weddingPriorityHandles);
      return seasonalLabel ? `<g:custom_label_1>${seasonalLabel}</g:custom_label_1>` : '';
    })()}
    <g:custom_label_2>${price >= 150 ? '150_plus' : 'under_150'}</g:custom_label_2>
  </item>`;
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  console.log('[merchant-feed] Generating static Google Merchant Center XML feed...');

  if (MERCHANT_FEED_REFRESH_SOURCE) {
    refreshFeedFromExplicitSnapshot(MERCHANT_FEED_REFRESH_SOURCE);
    return;
  }

  if (IS_RELEASE_BUILD && !SHOPIFY_STOREFRONT_TOKEN) {
    throw new Error('Release/CI merchant feed generation requires SHOPIFY_STOREFRONT_TOKEN; refusing to publish a fallback snapshot');
  }

  let products = [];
  if (SHOPIFY_STOREFRONT_TOKEN) {
    // A failed live request must not silently become a successful stale feed.
    products = await fetchAllProducts();
  } else {
    console.log('[merchant-feed] Storefront token is not available locally; validating and preserving the checked-in snapshot.');
  }

  if (products.length === 0) {
    if (IS_RELEASE_BUILD) {
      throw new Error('Shopify returned no usable products during a release/CI build; refusing to publish a fallback snapshot');
    }
    console.log('[merchant-feed] Shopify returned no usable products; validating the checked-in local snapshot without rewriting it.');
    if (copyValidatedFallbackFeed()) return;
    throw new Error('Shopify returned no products and no validated local snapshot is available');
  }

  // Pre-compute title occurrence counts so duplicates can be disambiguated
  // deterministically with a color + SKU-tail suffix in generateProductItemXml.
  const titleCounts = new Map();
  for (const p of products) {
    const t = p.title || '';
    titleCounts.set(t, (titleCounts.get(t) || 0) + 1);
  }

  const liveProducts = products.filter((product) => !GONE_PRODUCT_HANDLES.has(product.handle));
  const retiredSkipped = products.length - liveProducts.length;
  if (retiredSkipped > 0) console.log(`[merchant-feed] Excluded ${retiredSkipped} retired (301-redirected) products from the feed`);

  const weddingPriorityHandles = selectWeddingPriorityHandles(liveProducts);
  console.log(`[merchant-feed] Prioritized ${weddingPriorityHandles.size} wedding & celebration product groups (clean landing-page-matched titles)`);

  const itemsXml = liveProducts
    .flatMap((product) =>
      product.variants.edges.map((edge) =>
        generateProductItemXml(product, edge.node, titleCounts, weddingPriorityHandles)
      )
    )
    .join('\n');

  const rawFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
  <title>LuxeMia - Indian Ethnic Wear</title>
  <link>${SITE_URL}</link>
  <description>Shop Indian ethnic wear online at LuxeMia with tracked shipping to seven supported countries.</description>
  <last_build_date>${formatFeedBuildTimestamp()}</last_build_date>
${itemsXml}
</channel>
</rss>`;
  const feed = normalizeFeedWhitespace(normalizeFeedDeliveryCopy(rawFeed));

  // Write to dist/ directory (Vercel serves static files from dist/)
  const distDir = path.resolve(__dirname, '../dist');
  if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

  const distPath = path.join(distDir, 'merchant-feed.xml');
  fs.writeFileSync(distPath, feed, 'utf8');
  console.log(`[merchant-feed] Written feed to ${distPath} (${(feed.length / 1024).toFixed(1)} KB, ${liveProducts.length} products)`);

  console.log('[merchant-feed] Checked-in public/merchant-feed.xml was not changed; refresh it only with MERCHANT_FEED_REFRESH_SOURCE');
}

main().catch(err => {
  console.error('[merchant-feed] Fatal error:', err);
  process.exit(1);
});
