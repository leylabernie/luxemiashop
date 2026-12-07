import { getPrimaryCategory } from './catalogCategories.mjs';

const SERVICE_ADD_ON_HANDLE = 'luxemia-tailoring-saree-finishing-add-ons';

// Listings verified as Navratri/folk or casual mirror-selfie shots rather than
// studio wedding/celebration imagery.
const NON_HOMEPAGE_FEATURE_HANDLES = new Set([
  SERVICE_ADD_ON_HANDLE,
  'multicolor-georgette-lehenga-choli-with-lace',
]);

export const LATEST_HOMEPAGE_IMAGERY_QUERY = `
  query GetLatestHomepageImagery {
    newest: products(first: 140, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true") {
      edges { node { ...HomepageImageFields } }
    }
    weddingLehengas: products(first: 40, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:'Bridal Lehenga' OR product_type:'Bridal Lehenga Choli' OR product_type:'Wedding Lehenga' OR product_type:'Reception Lehengas' OR tag:'occasion:bridal' OR tag:'occasion:wedding' OR tag:'occasion:wedding-guest' OR tag:'occasion:reception' OR tag:'role:bride' OR tag:'role:bridesmaid')") {
      edges { node { ...HomepageImageFields } }
    }
    sarees: products(first: 40, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:Saree OR product_type:'Banarasi Saree' OR product_type:'Silk Saree' OR product_type:'Ready-to-Wear Saree' OR product_type:'Wedding Saree' OR product_type:'Bridal Saree' OR product_type:'Georgette Saree' OR product_type:'Designer Saree' OR title:saree)") {
      edges { node { ...HomepageImageFields } }
    }
    lehengas: products(first: 40, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:Lehenga OR product_type:'Lehenga Choli' OR product_type:'Bridal Lehenga' OR product_type:'Bridal Lehenga Choli' OR product_type:'Wedding Lehenga' OR product_type:'Reception Lehengas' OR product_type:'Party Wear Lehenga' OR title:lehenga)") {
      edges { node { ...HomepageImageFields } }
    }
    suits: products(first: 40, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:'Salwar Suit' OR product_type:'Palazzo Suit' OR product_type:'Plazzo Suit' OR product_type:'Sharara Suit' OR product_type:'Anarkali Suit' OR product_type:'Wedding Suit' OR product_type:Anarkali OR product_type:Sharara OR product_type:'Salwar Kameez' OR product_type:'Pakistani Suit' OR product_type:'Readymade Suit' OR product_type:'Suit Set' OR product_type:'Palazzo Set')") {
      edges { node { ...HomepageImageFields } }
    }
    indowestern: products(first: 30, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:'Indo Western' OR product_type:'Indo-Western' OR product_type:'Indo Western Dress' OR product_type:'Indo-Western Set' OR product_type:'Fusion Wear' OR product_type:'Jacket Set' OR product_type:'Skirt Set' OR product_type:'Coord Set' OR product_type:'Co-ord Set' OR product_type:'Cape Set' OR product_type:Jumpsuit OR title:'indo western' OR title:'indo-western' OR title:'jacket set')") {
      edges { node { ...HomepageImageFields } }
    }
    menswear: products(first: 25, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:'Kurta Pajama' OR product_type:'Kurta Pajama Set' OR product_type:'Mens Kurta Pajama Set' OR product_type:Menswear OR product_type:Sherwani OR product_type:'Modi Jacket Kurta Pajama' OR product_type:'Nehru Jacket Set' OR product_type:'Kurta Set')") {
      edges { node { ...HomepageImageFields } }
    }
    kids: products(first: 20, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:'Kids Kurta Set' OR product_type:'Kids Boy Set' OR product_type:'Kids Ethnic Wear' OR product_type:'Kids Lehenga' OR product_type:'Kids Salwar Set' OR product_type:'Girls Ethnic Set' OR product_type:'Boys Ethnic Set' OR title:kids)") {
      edges { node { ...HomepageImageFields } }
    }
    jewelry: products(first: 20, sortKey: CREATED_AT, reverse: true, query: "available_for_sale:true AND (product_type:Jewelry OR product_type:'Kundan Necklace Set' OR product_type:'Bridal Jewelry' OR product_type:'Necklace Set' OR product_type:'Jewelry Set')") {
      edges { node { ...HomepageImageFields } }
    }
  }

  fragment HomepageImageFields on Product {
    id
    handle
    title
    description
    productType
    tags
    availableForSale
    createdAt
    occasionMetafield: metafield(namespace: "custom", key: "occasion") {
      value
    }
    priceRange {
      minVariantPrice {
        amount
      }
    }
    images(first: 1) {
      edges {
        node {
          url
          altText
          width
          height
        }
      }
    }
  }
`;

const TOKEN_SYNONYMS = {
  crape: 'crepe',
  plazoo: 'palazzo',
  plazzo: 'palazzo',
  palazo: 'palazzo',
  lehnga: 'lehenga',
  lehena: 'lehenga',
  lehengas: 'lehenga',
  sari: 'saree',
  saris: 'saree',
  sarees: 'saree',
  suits: 'suit',
  kurtas: 'kurta',
  kurtis: 'kurti',
  shararas: 'sharara',
  anarkalis: 'anarkali',
  gowns: 'gown',
  embroidery: 'embroidered',
  handworked: 'handwork',
  coords: 'coord',
  fuschia: 'fuchsia',
  multicolour: 'multicolor',
  multicolored: 'multicolor',
  jewellery: 'jewelry',
  motifs: 'motif',
  borders: 'border',
  sprigs: 'sprig',
};

const COLOR_AND_SHADE_TOKENS = new Set([
  // Shade & tone modifiers
  'light', 'dark', 'deep', 'pale', 'soft', 'bright', 'pastel', 'dusty', 'muted',
  'rich', 'royal', 'baby', 'hot', 'neon', 'vivid', 'warm', 'cool', 'dual',
  'tone', 'toned', 'two', 'shaded', 'shade', 'ombre', 'multi', 'multicolor',
  'color', 'colour', 'colored', 'coloured', 'contrast', 'clear', 'antique',
  'metallic', 'matte', 'sheer', 'icy', 'ice', 'powder', 'smoky', 'smoke',
  'burnt', 'electric',
  // Pinks, reds, oranges
  'pink', 'rose', 'blush', 'rani', 'onion', 'fuchsia', 'magenta', 'berry',
  'raspberry', 'strawberry', 'flamingo', 'carnation', 'bubblegum', 'lotus',
  'coral', 'peach', 'salmon', 'apricot', 'melon', 'nude', 'red', 'maroon',
  'wine', 'burgundy', 'oxblood', 'crimson', 'scarlet', 'ruby', 'cherry',
  'vermilion', 'sindoor', 'garnet', 'brick', 'rust', 'terracotta', 'orange',
  'tangerine', 'marigold', 'saffron', 'mango', 'papaya', 'carrot', 'amber',
  'copper', 'bronze', 'cinnamon',
  // Yellows & golds
  'yellow', 'mustard', 'haldi', 'turmeric', 'lemon', 'canary', 'butter',
  'sunshine', 'ochre', 'honey', 'gold', 'golden', 'champagne',
  // Greens
  'green', 'olive', 'pista', 'pistachio', 'mint', 'sage', 'emerald', 'bottle',
  'forest', 'jade', 'lime', 'chartreuse', 'moss', 'pine', 'fern', 'leaf',
  'parrot', 'mehndi', 'mehendi', 'sea', 'seafoam', 'teal', 'rama', 'peacock',
  // Blues
  'blue', 'navy', 'midnight', 'cobalt', 'sapphire', 'cerulean', 'sky', 'aqua',
  'turquoise', 'cyan', 'firozi', 'ferozi', 'indigo', 'denim', 'slate', 'steel',
  'periwinkle', 'azure',
  // Purples
  'purple', 'lavender', 'lilac', 'mauve', 'plum', 'violet', 'amethyst',
  'orchid', 'grape', 'eggplant', 'aubergine', 'jamun', 'mulberry', 'raisin',
  // Neutrals, whites, browns, blacks
  'white', 'off', 'ivory', 'cream', 'ecru', 'pearl', 'alabaster', 'milk',
  'vanilla', 'beige', 'sand', 'oat', 'wheat', 'khaki', 'tan', 'camel',
  'caramel', 'taupe', 'mocha', 'coffee', 'chocolate', 'cocoa', 'espresso',
  'brown', 'chestnut', 'walnut', 'grey', 'gray', 'charcoal', 'ash', 'graphite',
  'pewter', 'silver', 'gunmetal', 'black', 'jet', 'ebony', 'onyx',
]);

const STOP_AND_FILLER_TOKENS = new Set([
  'a', 'an', 'and', 'at', 'by', 'for', 'from', 'in', 'into', 'of', 'on', 'or',
  'the', 'to', 'with', 'without',
  'wear', 'work', 'indian', 'ethnic', 'traditional', 'festive', 'wedding',
  'party', 'bridal', 'guest', 'occasion', 'designer', 'luxury', 'luxemia',
  'women', 'womens', 'woman', 'ladies', 'men', 'mens', 'man',
  'outfit', 'outfits', 'attire', 'ensemble', 'style', 'look', 'new', 'latest',
  'ship', 'shipping', 'copy',
]);

const FILE_NOISE_TOKENS = new Set([
  'img', 'image', 'photo', 'pic', 'model', 'full', 'front', 'back', 'side',
  'hero', 'main', 'original', 'view', 'shot', 'edit', 'final', 'web', 'hd',
  'jpg', 'jpeg', 'png', 'webp',
]);

export function toSizedShopifyImageUrl(rawUrl, width = 1080, format = null) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  if (!rawUrl.includes('cdn.shopify.com/')) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    if (width && Number.isFinite(width)) {
      parsed.searchParams.set('width', String(Math.round(width)));
    }
    if (format) {
      parsed.searchParams.set('format', format);
    } else {
      parsed.searchParams.delete('format');
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function getImageIdentity(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  return rawUrl.split('?')[0].toLowerCase();
}

function getCdnVersion(rawUrl) {
  const match = String(rawUrl || '').match(/[?&]v=(\d+)/);
  return match ? Number(match[1]) || 0 : 0;
}

function sanitizeAlt(altText, title) {
  const candidate = String(altText || title || 'LuxeMia ethnic wear')
    .replace(/\s+/g, ' ')
    .replace(/\s*\|\s*Ready to Ship/gi, '')
    .trim();
  return candidate || String(title || 'LuxeMia ethnic wear').trim();
}

function normalizeCompoundPhrases(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/\boff[-_\s]+white\b/g, ' offwhite ')
    .replace(/\bready[-_\s]+to[-_\s]+ship\b/g, ' ')
    .replace(/\bready[-_\s]+to[-_\s]+wear\b/g, ' readytowear ')
    .replace(/\bready[-_\s]+made\b/g, ' readymade ')
    .replace(/\bhand[-_\s]+work\b/g, ' handwork ')
    .replace(/\bcut[-_\s]+work\b/g, ' cutwork ')
    .replace(/\bmirror[-_\s]+work\b/g, ' mirrorwork ')
    .replace(/\bthread[-_\s]+work\b/g, ' threadwork ')
    .replace(/\bzari[-_\s]+work\b/g, ' zariwork ')
    .replace(/\bsequin[s]?[-_\s]+work\b/g, ' sequin ')
    .replace(/\b(?:three|3)[-_\s]+piece\b/g, ' 3piece ')
    .replace(/\b(?:two|2)[-_\s]+piece\b/g, ' 2piece ')
    .replace(/\bco[-_\s]+ord[s]?\b/g, ' coord ')
    .replace(/\bindo[-_\s]+western\b/g, ' indowestern ')
    .replace(/\bart[-_\s]+silk\b/g, ' artsilk ');
}

function extractDesignTokens(raw, { extraStop = null } = {}) {
  const cleaned = normalizeCompoundPhrases(raw).replace(/[^a-z0-9]+/g, ' ');
  const out = [];
  const seen = new Set();
  for (const part of cleaned.split(' ')) {
    if (!part) continue;
    const token = TOKEN_SYNONYMS[part] || part;
    if (token === 'offwhite') continue;
    if (token.length <= 1) continue;
    if (/^\d+$/.test(token)) continue;
    if (/^[0-9a-f]{8,}$/.test(token)) continue;
    if (COLOR_AND_SHADE_TOKENS.has(token)) continue;
    if (STOP_AND_FILLER_TOKENS.has(token)) continue;
    if (extraStop && extraStop.has(token)) continue;
    if (!seen.has(token)) {
      seen.add(token);
      out.push(token);
    }
  }
  return out;
}

function stripModifierClause(raw) {
  return String(raw || '')
    .split(/\s*(?:[–—|]|\bwith\b|\bin\b|\bfeaturing\b)\s*/i)[0]
    .trim();
}

function extractVendorStyleCode(rawUrl) {
  const filePart = (getImageIdentity(rawUrl).split('/').pop() || '').replace(/\.[a-z0-9]+$/, '');
  if (!filePart) return '';

  // Matches LuxeMia Royal Bridal Vol-3 motif family filenames:
  // e.g. `luxemia-bv3-172-magenta-palace-1` & `luxemia-bv3-173-crimson-palace-1` -> `luxemia-bv3-palace`
  const bv3Match = filePart.match(/^luxemia-bv3-\d{3}-[a-z]+-([a-z]+)(?:-\d+)?$/);
  if (bv3Match) {
    return `luxemia-bv3-${bv3Match[1]}`;
  }

  // Matches e.g. `luxemia-6032-blue-1` -> `luxemia-6032` (ignores unique 6+ digit item IDs unless followed by a color word)
  const luxemiaColored = filePart.match(/^luxemia-(\d{3,6})-([a-z]+)/);
  if (luxemiaColored && COLOR_AND_SHADE_TOKENS.has(luxemiaColored[2])) {
    return `luxemia-${luxemiaColored[1]}`;
  }

  // Matches vendor catalog codes like `lg-2158-a_1`, `lc-1355_1`, `dn-4021-b-1`
  const alphaCode = filePart.match(/(?:^|[-_])([a-z]{2,4}-\d{3,5})(?:-[a-z])?(?:[-_]\d+)?$/);
  if (alphaCode && !alphaCode[1].startsWith('img-')) {
    return alphaCode[1];
  }

  // Matches numeric catalog series like `4797-321-b_1`
  const numericSeries = filePart.match(/(?:^|[-_])(\d{3,5}-\d{2,5})(?:-[a-z])?(?:[-_]\d+)?$/);
  if (numericSeries) {
    return numericSeries[1];
  }

  return '';
}

function extractFileDesignKey(rawUrl) {
  const filePart = (getImageIdentity(rawUrl).split('/').pop() || '')
    .replace(/\.[a-z0-9]+$/, '')
    .replace(/[_-][0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i, '');
  if (!filePart) return '';
  // Pure catalog-number filenames like `luxemia-405979-1` don't carry design words
  const tokens = extractDesignTokens(filePart, { extraStop: FILE_NOISE_TOKENS }).filter(
    (t) => !/^[a-z]{1,3}\d+$/.test(t),
  );
  return tokens.length >= 2 ? tokens.join(' ') : '';
}

function tokenDice(left, right) {
  if (!left.length || !right.length) return 0;
  const rightSet = new Set(right);
  let shared = 0;
  for (const token of left) {
    if (rightSet.has(token)) shared += 1;
  }
  return (2 * shared) / (left.length + right.length);
}

/**
 * Computes a normalized, color-agnostic design signature for a catalog product
 * so colorway variants and sibling batch listings of the same outfit are
 * recognized as the same item.
 */
export function buildDesignSignature(input) {
  const node = input?.node || input || {};
  const handle = String(node.handle || '').trim().toLowerCase();
  const rawTitle = String(node.title || '')
    .replace(/\s*\|\s*Ready to Ship/gi, '')
    .split(/\s*[–—]\s*/)[0]
    .trim();
  const rawUrl =
    node.rawUrl ||
    node.url ||
    node.webpUrl ||
    node.images?.edges?.[0]?.node?.url ||
    '';
  const imageKey = getImageIdentity(rawUrl);
  const category = node.category || inferCategory(node);
  const price =
    typeof node.price === 'number'
      ? node.price
      : Number.parseFloat(node.priceRange?.minVariantPrice?.amount || '0') || 0;
  const createdMs =
    typeof node.createdMs === 'number'
      ? node.createdMs
      : Date.parse(node.createdAt || '') || 0;

  const handleWords = handle.replace(/-/g, ' ');
  const handleTokens = extractDesignTokens(handleWords);
  const coreHandleTokens = extractDesignTokens(stripModifierClause(handleWords));
  const titleTokens = extractDesignTokens(rawTitle);
  const coreTitleTokens = extractDesignTokens(stripModifierClause(rawTitle));

  const sortedKey = (tokens) => (tokens.length >= 2 ? [...tokens].sort().join(' ') : '');
  const tagFamily = (Array.isArray(node.tags) ? node.tags : [])
    .map((t) => String(t || '').trim().toLowerCase())
    .find((t) => t.startsWith('design-family:'));
  const urlBv3 = (getImageIdentity(rawUrl).split('/').pop() || '').match(
    /^luxemia-bv3-\d{3}-[a-z]+-([a-z]+)(?:-\d+)?\.[a-z0-9]+$/,
  );
  const bv3FamilyMap = {
    arch: 'royal-arch-scalloped-lotus',
    peacock: 'peacock-scallop-mihrab',
    paisley: 'mughal-paisley-geometric',
    palace: 'rajputana-palace-baraat',
    jharokha: 'heritage-jharokha-chevron',
  };
  const explicitFamily = node.designFamily
    ? String(node.designFamily).trim().toLowerCase()
    : tagFamily
      ? tagFamily.slice('design-family:'.length)
      : urlBv3 && bv3FamilyMap[urlBv3[1]]
        ? bv3FamilyMap[urlBv3[1]]
        : '';

  return {
    handle,
    imageKey,
    category,
    price,
    createdMs,
    explicitFamily,
    vendorCode: extractVendorStyleCode(rawUrl),
    fileKey: extractFileDesignKey(rawUrl),
    handleTokens,
    titleTokens,
    handleKey: sortedKey(handleTokens),
    coreHandleKey: sortedKey(coreHandleTokens),
    titleKey: sortedKey(titleTokens),
    coreTitleKey: sortedKey(coreTitleTokens),
  };
}

/**
 * Returns true when two products represent the same item, colorway variants of
 * the same style (e.g. `embroidered-net-palazzo-suit-teal` vs `...-lavender`),
 * or near-identical siblings from the same design series.
 */
export function isSameDesignFamily(leftInput, rightInput) {
  if (!leftInput || !rightInput) return false;
  const left = leftInput._sig || buildDesignSignature(leftInput);
  const right = rightInput._sig || buildDesignSignature(rightInput);

  if (left.handle && right.handle && left.handle === right.handle) return true;
  if (left.imageKey && right.imageKey && left.imageKey === right.imageKey) return true;
  if (left.explicitFamily && right.explicitFamily) {
    return left.explicitFamily === right.explicitFamily;
  }
  if (left.vendorCode && right.vendorCode && left.vendorCode === right.vendorCode) return true;

  if (left.handleKey && right.handleKey && left.handleKey === right.handleKey) return true;
  if (left.coreHandleKey && right.coreHandleKey && left.coreHandleKey === right.coreHandleKey) {
    return true;
  }
  if (left.titleKey && right.titleKey && left.titleKey === right.titleKey) return true;
  if (left.coreTitleKey && right.coreTitleKey && left.coreTitleKey === right.coreTitleKey) {
    return true;
  }
  if (left.fileKey && right.fileKey && left.fileKey === right.fileKey) return true;

  const sameOrUnknownCategory =
    !left.category || !right.category || left.category === right.category;
  if (!sameOrUnknownCategory) return false;

  const handleSimilarity = tokenDice(left.handleTokens, right.handleTokens);
  if (
    left.handleTokens.length >= 3 &&
    right.handleTokens.length >= 3 &&
    handleSimilarity >= 0.78
  ) {
    return true;
  }

  const titleSimilarity = tokenDice(left.titleTokens, right.titleTokens);
  if (
    left.titleTokens.length >= 3 &&
    right.titleTokens.length >= 3 &&
    titleSimilarity >= 0.8
  ) {
    return true;
  }

  // Same-batch colorway/series upload: same category, near-identical price,
  // uploaded within 12 hours, and sharing most non-color design tokens.
  if (
    left.price > 0 &&
    right.price > 0 &&
    Math.abs(left.price - right.price) <= 1.5 &&
    left.createdMs > 0 &&
    right.createdMs > 0 &&
    Math.abs(left.createdMs - right.createdMs) <= 12 * 3600 * 1000 &&
    Math.max(handleSimilarity, titleSimilarity) >= 0.65
  ) {
    return true;
  }

  return false;
}

/**
 * Filters a sorted product list down to distinct designs (no colorway clones),
 * while also avoiding items already featured in adjacent homepage banners.
 */
export function selectDistinctHomepageProducts(products, options = {}) {
  const limit = Number(options.limit) || 10;
  const hardAvoidSigs = (options.hardAvoid || [])
    .filter(Boolean)
    .map((entry) => buildDesignSignature(entry));
  const softAvoidSigs = (options.softAvoid || [])
    .filter(Boolean)
    .map((entry) => buildDesignSignature(entry));

  const annotated = (products || []).map((product) => ({
    product,
    sig: buildDesignSignature(product),
  }));

  const chosen = [];
  const chosenSigs = [];
  const chosenHandles = new Set();

  const tryAdd = (candidate, avoidSoft) => {
    const { product, sig } = candidate;
    if (!sig.handle || chosenHandles.has(sig.handle)) return;
    if (chosenSigs.some((existing) => isSameDesignFamily({ _sig: existing }, { _sig: sig }))) {
      return;
    }
    if (hardAvoidSigs.some((existing) => isSameDesignFamily({ _sig: existing }, { _sig: sig }))) {
      return;
    }
    if (
      avoidSoft &&
      softAvoidSigs.some((existing) => isSameDesignFamily({ _sig: existing }, { _sig: sig }))
    ) {
      return;
    }
    chosen.push(product);
    chosenSigs.push(sig);
    chosenHandles.add(sig.handle);
  };

  // Pass 1: completely unique across the entire homepage (hero, categories, promos, and grid)
  for (const candidate of annotated) {
    if (chosen.length >= limit) break;
    tryAdd(candidate, true);
  }

  // Pass 2: if the 30-day window has fewer than `limit` remaining families, allow
  // styles from hero/category, while STILL never duplicating inside the grid or
  // repeating the 2-up promo banners directly below New Arrivals.
  if (chosen.length < limit) {
    for (const candidate of annotated) {
      if (chosen.length >= limit) break;
      tryAdd(candidate, false);
    }
  }

  return chosen;
}

function inferCategory(node) {
  const primary = getPrimaryCategory(node);
  if (primary) return primary;
  const text = `${node.title || ''} ${node.handle || ''}`.toLowerCase();
  if (/\b(?:kids?|boys?|girls?)\b/.test(text)) return 'kids';
  if (/\bcouple\b/.test(text)) return 'couple-outfits';
  if (/\b(?:lehenga|lehnga|chaniya)\b/.test(text)) return 'lehengas';
  if (/\b(?:saree|sari)\b/.test(text)) return 'sarees';
  if (
    /\b(?:indo[- ]?western|fusion|jumpsuit|cape set|co[- ]?ord|skirt set|jacket set|gown set)\b/.test(text) &&
    !/\bkurta pajama\b/.test(text)
  ) {
    return 'indowestern';
  }
  if (/\b(?:sherwani|kurta pajama|nehru jacket|modi jacket|menswear)\b/.test(text)) {
    return 'menswear';
  }
  if (/\b(?:salwar|kameez|sharara|anarkali|palazzo|plazzo|gharara|pakistani suit|kurti|suit)\b/.test(text)) {
    return 'suits';
  }
  if (/\b(?:jewel|kundan|polki|necklace|choker|bangle|earring|maang tikka)\b/.test(text)) {
    return 'jewelry';
  }
  return null;
}

function isMadeToOrderNode(node) {
  const tags = Array.isArray(node.tags) ? node.tags.join(' ') : '';
  return /\bmade[- ]to[- ](?:order|measure)\b/i.test(`${node.productType || ''} ${tags}`);
}

function isNonEditorialImage(url, altText, title) {
  return /(?:size[-_ ]?chart|color[-_ ]?chart|swatch|placeholder|logo|measurement|selfie|whatsapp[-_ ]?image|flat[-_ ]?lay|hanger|mannequin)/i.test(
    `${url || ''} ${altText || ''} ${title || ''}`,
  );
}

function isPortraitFriendly(image) {
  const w = Number(image?.width) || 0;
  const h = Number(image?.height) || 0;
  if (!w || !h) return true;
  return h >= w * 0.78;
}

/**
 * Detects Navratri, Garba, Dandiya, Chaniya Choli, Kediyu, Kutchi/Gamthi folk,
 * oxidized-jewelry Garba styling, cotton/rayon folk lehengas, and rainbow
 * multicolor kali lehengas across handle, title, type, tags, metafields,
 * description, and image alt text so they are never presented as wedding wear.
 */
function isNavratriOrFolkNode(node, category, altText = '') {
  const tags = Array.isArray(node.tags) ? node.tags.join(' ') : '';
  const occasionMeta = String(node.occasionMetafield?.value || '');
  const fullText = [
    node.handle || '',
    node.title || '',
    node.productType || '',
    tags,
    occasionMeta,
    node.description || '',
    altText || '',
  ].join(' ');

  if (
    /\b(?:navratri|garba|dandiya|raas|chaniya|kediyu|kediya|kutchi|kutch|gamthi|cowrie|kaudi|oxidized|oxidised|onam)\b/i.test(
      fullText,
    )
  ) {
    return true;
  }

  if (category === 'lehengas') {
    const headline = `${node.handle || ''} ${node.title || ''} ${node.productType || ''}`;
    // Multicolor kali lehengas and cotton/rayon lehengas in this catalog are
    // Navratri/Garba chaniya cholis, not bridal or wedding lehengas.
    if (/\b(?:multicolor|multicolour|multi[- ]color|rainbow|cotton|rayon)\b/i.test(headline)) {
      return true;
    }
    if (/\bwith[- ]lace$/i.test(String(node.handle || '')) && !/\b(?:embroidered|zari|zardozi|sequin|handwork|bridal|wedding)\b/i.test(headline)) {
      return true;
    }
  }

  return false;
}

function isRetiredSeasonalNode(node, category, altText = '') {
  if (isNavratriOrFolkNode(node, category, altText)) return true;

  const surfaceText = `${node.handle || ''} ${node.title || ''} ${node.productType || ''} ${altText || ''}`;
  if (/\b(?:diwali|dussehra|pongal|lohri|holi)\b/i.test(surfaceText)) {
    return true;
  }

  const lowerTags = (Array.isArray(node.tags) ? node.tags : []).map((t) =>
    String(t || '').trim().toLowerCase(),
  );
  const hasRetiredOnlyTag = lowerTags.some((t) =>
    t === 'occasion:diwali' || t === 'occasion:navratri' || t === 'occasion:onam',
  );
  const hasEvergreenOccasionTag = lowerTags.some((t) =>
    t === 'occasion:bridal' ||
    t === 'occasion:wedding' ||
    t === 'occasion:wedding-guest' ||
    t === 'occasion:reception' ||
    t === 'occasion:sangeet' ||
    t === 'occasion:party' ||
    t === 'occasion:party-wear' ||
    t === 'occasion:festive' ||
    t === 'role:bride' ||
    t === 'role:bridesmaid',
  );
  return hasRetiredOnlyTag && !hasEvergreenOccasionTag;
}

function isCasualNode(node) {
  const lowerTags = (Array.isArray(node.tags) ? node.tags : []).map((t) =>
    String(t || '').trim().toLowerCase(),
  );
  if (lowerTags.includes('occasion:casual') && !lowerTags.some((t) => t.startsWith('occasion:wedding') || t === 'occasion:bridal' || t === 'occasion:reception' || t === 'occasion:festive')) {
    return true;
  }
  return /\b(?:casual|daily[- ]?wear|everyday|office[- ]?wear|lounge)\b/i.test(
    `${node.handle || ''} ${node.title || ''} ${node.productType || ''}`,
  );
}

function hasWeddingCraftsmanship(node) {
  const tags = Array.isArray(node.tags) ? node.tags.join(' ') : '';
  const surface = `${node.handle || ''} ${node.title || ''} ${node.productType || ''} ${tags}`;
  return /\b(?:embroidered|embroidery|zari|zardozi|sequin|sequins|handwork|hand[- ]work|resham|cutdana|cutwork|cut[- ]work|stone|bead|beaded|banarasi|kanjivaram|kanchipuram|kanjeevaram|velvet|brocade|tissue|bridal)\b/i.test(
    surface,
  );
}

function isPrintOnlyNode(node) {
  const headline = `${node.handle || ''} ${node.title || ''}`;
  const mentionsPrint = /\b(?:print|printed|digital[- ]?print|floral[- ]?print|heritage[- ]?print|block[- ]?print)\b/i.test(
    headline,
  );
  if (!mentionsPrint) return false;
  return !/\b(?:embroidered|embroidery|zari|zardozi|handwork|hand[- ]work|bridal)\b/i.test(headline);
}

/**
 * Verifies a product is explicitly merchandised for weddings, brides,
 * bridesmaids, receptions, or wedding guests via structured Shopify tags,
 * occasion metafield, product type, or explicit wedding/bridal title.
 */
function hasExplicitWeddingSignal(node, isNavratri) {
  if (isNavratri) return false;
  const lowerTags = (Array.isArray(node.tags) ? node.tags : []).map((t) =>
    String(t || '').trim().toLowerCase(),
  );
  const weddingTagSet = new Set([
    'occasion:bridal',
    'occasion:wedding',
    'occasion:wedding-guest',
    'occasion:reception',
    'occasion:sangeet',
    'role:bride',
    'role:bridesmaid',
    'bridal',
    'bridal lehenga',
    'wedding lehenga',
    'reception lehenga',
    'wedding wear',
    'wedding guest',
    'bridesmaid',
  ]);
  if (lowerTags.some((t) => weddingTagSet.has(t))) return true;

  const occasionMeta = String(node.occasionMetafield?.value || '').toLowerCase();
  if (/\b(?:bridal|wedding|reception|bridesmaid|bride|baraat|engagement|nikah|walima)\b/.test(occasionMeta)) {
    return true;
  }

  const type = String(node.productType || '').trim().toLowerCase();
  if (
    /\b(?:bridal|wedding|reception)\b/.test(type)
  ) {
    return true;
  }

  const headline = `${node.handle || ''} ${node.title || ''}`.toLowerCase();
  return /\b(?:bridal|wedding|reception|bridesmaid|bride|ceremony)\b/.test(headline);
}

function hasDescriptionWeddingSignal(node, isNavratri) {
  if (isNavratri) return false;
  const desc = String(node.description || '').toLowerCase();
  return /\b(?:bridal|wedding|reception|bridesmaid|bride|engagement|ceremony|baraat)\b/.test(desc);
}

function isDifferentUploadBatch(left, right, minHours = 18) {
  if (!left || !right) return true;
  if (!left.createdMs || !right.createdMs) return true;
  return Math.abs(left.createdMs - right.createdMs) >= minHours * 3600 * 1000;
}

/**
 * Selects the newest distinct, active, model-ready Shopify product images for
 * all 5 homepage hero slides, all 7 category showcase cards, and both 2-up
 * editorial promo banners — strictly deduplicating both exact products AND
 * colorway/series variants and matching each banner's exact occasion.
 */
export function selectLatestHomepageImagery(data, options = {}) {
  const excludedHandles = new Set([
    ...NON_HOMEPAGE_FEATURE_HANDLES,
    ...(options.archivedHandles || []),
    ...(options.goneHandles || []),
  ]);

  const buckets = [
    data?.weddingLehengas,
    data?.newest,
    data?.sarees,
    data?.lehengas,
    data?.suits,
    data?.indowestern,
    data?.menswear,
    data?.kids,
    data?.jewelry,
  ];

  const byHandle = new Map();
  for (const bucket of buckets) {
    const edges = bucket?.edges;
    if (!Array.isArray(edges)) continue;
    for (const edge of edges) {
      const node = edge?.node || edge;
      if (!node?.handle || excludedHandles.has(node.handle)) continue;
      if (node.availableForSale === false) continue;
      if (String(node.productType || '').trim() === 'Service Add-On') continue;
      if (byHandle.has(node.handle)) continue;

      const image = node.images?.edges?.[0]?.node;
      const rawUrl = image?.url || '';
      if (!rawUrl || !rawUrl.startsWith('https://cdn.shopify.com/')) continue;
      if (isNonEditorialImage(rawUrl, image?.altText, node.title)) continue;

      const createdMs = Date.parse(node.createdAt || '') || 0;
      const cdnVersion = getCdnVersion(rawUrl);
      const category = inferCategory(node);
      const price = Number.parseFloat(node.priceRange?.minVariantPrice?.amount || '0') || 0;
      const title = String(node.title || '').replace(/\s*\|\s*Ready to Ship/gi, '').trim();
      const navratri = isNavratriOrFolkNode(node, category, image?.altText);
      const seasonal = isRetiredSeasonalNode(node, category, image?.altText);
      const crafted = hasWeddingCraftsmanship(node);
      const printOnly = isPrintOnlyNode(node);
      const casual = isCasualNode(node);
      const explicitWedding = hasExplicitWeddingSignal(node, navratri);
      const describedWedding = explicitWedding || hasDescriptionWeddingSignal(node, navratri);

      const item = {
        handle: node.handle,
        title,
        category,
        createdAt: node.createdAt || null,
        createdMs,
        cdnVersion,
        price,
        rawUrl,
        imageKey: getImageIdentity(rawUrl),
        alt: sanitizeAlt(image?.altText, node.title),
        width: Number(image?.width) || 800,
        height: Number(image?.height) || 1100,
        portrait: isPortraitFriendly(image),
        madeToOrder: isMadeToOrderNode(node),
        navratri,
        seasonal,
        casual,
        crafted,
        printOnly,
        explicitWedding,
        describedWedding,
        _sig: null,
      };
      item._sig = buildDesignSignature(item);
      byHandle.set(node.handle, item);
    }
  }

  const candidates = [...byHandle.values()].sort((a, b) => {
    if (b.createdMs !== a.createdMs) return b.createdMs - a.createdMs;
    return b.cdnVersion - a.cdnVersion;
  });

  if (candidates.length === 0) return null;

  const usedHandles = new Set();
  const usedImages = new Set();
  const claimedItems = [];

  function formatEntry(item, targetWidth) {
    if (!item) return null;
    const w = item.width || 800;
    const h = item.height || 1100;
    return {
      handle: item.handle,
      title: item.title,
      price: item.price,
      url: toSizedShopifyImageUrl(item.rawUrl, targetWidth),
      webpUrl: toSizedShopifyImageUrl(item.rawUrl, targetWidth, 'webp'),
      rawUrl: item.rawUrl,
      alt: item.alt,
      width: w,
      height: h,
      createdAt: item.createdAt,
    };
  }

  function pickRaw(predicate, { allowSameFamily = false } = {}) {
    const pool = candidates.filter((item) => {
      if (!predicate(item)) return false;
      if (usedHandles.has(item.handle) || usedImages.has(item.imageKey)) return false;
      if (!allowSameFamily && claimedItems.some((prev) => isSameDesignFamily(prev, item))) {
        return false;
      }
      return true;
    });
    const chosen =
      pool.find((item) => item.portrait && !item.seasonal && !item.navratri) ||
      pool.find((item) => !item.seasonal && !item.navratri) ||
      pool.find((item) => item.portrait && !item.navratri) ||
      pool[0] ||
      null;
    if (!chosen) return null;
    usedHandles.add(chosen.handle);
    usedImages.add(chosen.imageKey);
    claimedItems.push(chosen);
    return chosen;
  }

  const isWomensCelebration = (item) =>
    item.category === 'lehengas' ||
    item.category === 'sarees' ||
    item.category === 'suits' ||
    item.category === 'indowestern';

  const isAdultCelebration = (item) =>
    isWomensCelebration(item) || item.category === 'menswear';

  const isTrueWeddingLehenga = (item) =>
    item.category === 'lehengas' &&
    !item.navratri &&
    !item.seasonal &&
    !item.casual &&
    !item.printOnly &&
    item.crafted;

  // 1. Hero carousel slides — 5 distinct newest designs strictly matching each slide's theme
  // Slide 1 ("Wedding & Celebration Edit"): MUST be a genuine embroidered wedding/bridal/reception lehenga
  const weddingEditItem =
    pickRaw((item) => isTrueWeddingLehenga(item) && item.explicitWedding) ||
    pickRaw((item) => isTrueWeddingLehenga(item) && item.describedWedding) ||
    pickRaw((item) => isTrueWeddingLehenga(item)) ||
    pickRaw(
      (item) =>
        isWomensCelebration(item) &&
        item.explicitWedding &&
        item.crafted &&
        !item.printOnly &&
        !item.navratri &&
        !item.seasonal,
    );

  // Slide 2 ("New Arrivals"): newest embroidered celebration arrival (different category from Slide 1)
  const newArrivalsItem =
    pickRaw(
      (item) =>
        isAdultCelebration(item) &&
        item.crafted &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual &&
        item.category !== weddingEditItem?.category,
    ) ||
    pickRaw(
      (item) =>
        isAdultCelebration(item) &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual &&
        item.category !== weddingEditItem?.category,
    ) ||
    pickRaw((item) => isAdultCelebration(item) && !item.navratri && !item.seasonal);

  // Slide 3 ("The Saree Edit"): newest embroidered/silk/Banarasi wedding saree
  const sareesEditItem =
    pickRaw(
      (item) =>
        item.category === 'sarees' &&
        item.crafted &&
        !item.printOnly &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual,
    ) ||
    pickRaw((item) => item.category === 'sarees' && !item.navratri && !item.seasonal);

  // Slide 4 ("Lehengas & Festive Suits — Anarkalis, Shararas & Embroidered Sets"):
  // strictly prefer an embroidered festive/wedding suit or wedding lehenga (not casual print)
  const lehengasSuitsItem =
    pickRaw(
      (item) =>
        item.category === 'suits' &&
        item.crafted &&
        !item.printOnly &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual,
    ) ||
    pickRaw((item) => isTrueWeddingLehenga(item)) ||
    pickRaw(
      (item) =>
        (item.category === 'suits' || item.category === 'lehengas') &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual,
    );

  // Slide 5 ("Ready to Ship"): newest distinct ready-to-ship embroidered outfit from a separate shoot
  const readyToShipHeroItem =
    pickRaw(
      (item) =>
        isWomensCelebration(item) &&
        !item.madeToOrder &&
        item.crafted &&
        !item.printOnly &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual &&
        isDifferentUploadBatch(item, lehengasSuitsItem),
    ) ||
    pickRaw(
      (item) =>
        isWomensCelebration(item) &&
        !item.madeToOrder &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual &&
        isDifferentUploadBatch(item, lehengasSuitsItem),
    ) ||
    pickRaw(
      (item) => isAdultCelebration(item) && !item.madeToOrder && !item.navratri && !item.seasonal,
    );

  // 2. Shop by Category — newest distinct wedding/celebration item per department (never Navratri)
  const pickCategory = (categoryName) => {
    const preferCrafted =
      categoryName === 'lehengas' || categoryName === 'sarees' || categoryName === 'suits';
    const chosen =
      (categoryName === 'lehengas'
        ? pickRaw((item) => isTrueWeddingLehenga(item) && item.explicitWedding) ||
          pickRaw((item) => isTrueWeddingLehenga(item))
        : null) ||
      (preferCrafted
        ? pickRaw(
            (item) =>
              item.category === categoryName &&
              item.crafted &&
              !item.printOnly &&
              !item.navratri &&
              !item.seasonal &&
              !item.casual,
          )
        : null) ||
      pickRaw(
        (item) =>
          item.category === categoryName && !item.navratri && !item.seasonal && !item.casual,
      ) ||
      pickRaw((item) => item.category === categoryName && !item.navratri && !item.seasonal) ||
      // Last resort only when a small department has just one non-Navratri design series
      pickRaw(
        (item) => item.category === categoryName && !item.navratri && !item.seasonal,
        { allowSameFamily: true },
      );
    return formatEntry(chosen, 900);
  };

  const categories = {
    sarees: pickCategory('sarees'),
    lehengas: pickCategory('lehengas'),
    suits: pickCategory('suits'),
    indowestern: pickCategory('indowestern'),
    menswear: pickCategory('menswear'),
    kids: pickCategory('kids'),
    jewelry: pickCategory('jewelry'),
  };

  // 3. 2-up Editorial Promo Banners — strictly distinct designs, different garment
  // categories, different shoots, and true wedding/bridal styling on Bridal Party.
  const readyToShipPromoItem =
    pickRaw(
      (item) =>
        (item.category === 'suits' || item.category === 'sarees') &&
        !item.madeToOrder &&
        item.crafted &&
        !item.printOnly &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual,
    ) ||
    pickRaw(
      (item) =>
        isWomensCelebration(item) &&
        !item.madeToOrder &&
        !item.navratri &&
        !item.seasonal &&
        !item.casual,
    ) ||
    pickRaw(
      (item) => isAdultCelebration(item) && !item.madeToOrder && !item.navratri && !item.seasonal,
    );

  const bridalPartyPromoItem =
    // Tier 1: explicitly tagged wedding/bridal/bridesmaid embroidered lehenga or Indo-Western set
    pickRaw(
      (item) =>
        (isTrueWeddingLehenga(item) ||
          (item.category === 'indowestern' && item.crafted && !item.printOnly)) &&
        item.explicitWedding &&
        item.category !== readyToShipPromoItem?.category &&
        isDifferentUploadBatch(item, readyToShipPromoItem) &&
        !item.navratri &&
        !item.seasonal,
    ) ||
    // Tier 2: true embroidered wedding lehenga or embroidered Indo-Western set from a separate shoot
    pickRaw(
      (item) =>
        (isTrueWeddingLehenga(item) ||
          (item.category === 'indowestern' && item.crafted && !item.printOnly)) &&
        item.category !== readyToShipPromoItem?.category &&
        isDifferentUploadBatch(item, readyToShipPromoItem) &&
        !item.navratri &&
        !item.seasonal,
    ) ||
    // Tier 3: any explicitly wedding-tagged embroidered celebration outfit in a different category
    pickRaw(
      (item) =>
        isWomensCelebration(item) &&
        item.explicitWedding &&
        item.crafted &&
        !item.printOnly &&
        item.category !== readyToShipPromoItem?.category &&
        isDifferentUploadBatch(item, readyToShipPromoItem) &&
        !item.navratri &&
        !item.seasonal,
    ) ||
    // Tier 4: any embroidered celebration outfit in a different category (never print-only)
    pickRaw(
      (item) =>
        isWomensCelebration(item) &&
        item.crafted &&
        !item.printOnly &&
        item.category !== readyToShipPromoItem?.category &&
        !item.navratri &&
        !item.seasonal,
    ) ||
    pickRaw(
      (item) =>
        isAdultCelebration(item) &&
        !item.printOnly &&
        item.category !== readyToShipPromoItem?.category &&
        !item.navratri &&
        !item.seasonal,
    ) ||
    pickRaw(
      (item) =>
        isAdultCelebration(item) &&
        item.category !== readyToShipPromoItem?.category &&
        !item.navratri &&
        !item.seasonal,
    );

  return {
    hero: {
      'wedding-edit': formatEntry(weddingEditItem, 1120),
      'new-arrivals': formatEntry(newArrivalsItem, 1080),
      'sarees-edit': formatEntry(sareesEditItem, 1080),
      'lehengas-suits': formatEntry(lehengasSuitsItem, 1080),
      'ready-to-ship': formatEntry(readyToShipHeroItem, 1080),
    },
    categories,
    promos: {
      'ready-to-ship': formatEntry(readyToShipPromoItem, 960),
      'bridal-party': formatEntry(bridalPartyPromoItem, 960),
    },
  };
}

/**
 * Curated debranded Royal Bridal Silk Vol-3 portraits for the homepage's four
 * bridal & lehenga feature slots. Every slot represents a completely distinct
 * embroidery design family and shade (zero shared items or colorways):
 *   1. hero['wedding-edit']   -> Heritage Bridal Jharokha (Sindoori Red, $443.89)
 *   2. hero['lehengas-suits'] -> Royal Arch & Scalloped Lotus (Marigold Saffron, $436.11)
 *   3. categories.lehengas    -> Mughal Paisley & Geometric (Royal Fuchsia, $356.78)
 *   4. promos['bridal-party'] -> Rajputana Palace & Motifs (Rani Magenta, $415.44)
 *
 * These preview-only listings are NEVER rendered directly: they carry local
 * `/images/bridal-vol3/` photos with no numeric variant IDs, no cart, and no
 * add-to-bag. They are used only as design-family identifiers for homepage
 * deduplication, and as the tier-1 lookup key for `applyCuratedBridalVol3Slots`
 * (Vol-3 design imported into Shopify -> adopt its live CDN media). Until such
 * an import happens, each slot resolves to HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.
 */
export const CURATED_BRIDAL_VOL3_HOMEPAGE_SLOTS = {
  heroWeddingEdit: {
    handle: 'sindoori-red-silk-heritage-jharokha-bridal-lehenga-double-dupatta',
    title: 'Sindoori Red Silk Heritage Jharokha Zardosi Bridal Lehenga Choli with Double Dupatta',
    price: 443.89,
    url: '/images/bridal-vol3/luxemia-bv3-175-sindoori-jharokha-1.jpg',
    webpUrl: '/images/bridal-vol3/luxemia-bv3-175-sindoori-jharokha-1.webp',
    alt: 'Sindoori Red Silk Heritage Jharokha Zardosi Bridal Lehenga Choli with Double Dupatta — full-length bridal portrait',
    width: 1280,
    height: 1706,
    createdAt: '2026-11-18T12:00:00Z',
  },
  heroLehengasSuits: {
    handle: 'marigold-saffron-silk-royal-arch-bridal-lehenga-double-dupatta',
    title: 'Marigold Saffron Silk Royal Arch Zardosi Bridal Lehenga Choli with Double Dupatta',
    price: 436.11,
    url: '/images/bridal-vol3/luxemia-bv3-178-marigold-arch-1.jpg',
    webpUrl: '/images/bridal-vol3/luxemia-bv3-178-marigold-arch-1.webp',
    alt: 'Marigold Saffron Silk Royal Arch Zardosi Bridal Lehenga Choli with Double Dupatta — full-length bridal portrait',
    width: 1280,
    height: 1706,
    createdAt: '2026-11-18T12:00:00Z',
  },
  categoryLehengas: {
    handle: 'royal-fuchsia-silk-mughal-paisley-bridal-lehenga-double-dupatta',
    title: 'Royal Fuchsia Silk Mughal Paisley Zardosi Bridal Lehenga Choli with Double Dupatta',
    price: 356.78,
    url: '/images/bridal-vol3/luxemia-bv3-171-fuchsia-paisley-1.jpg',
    webpUrl: '/images/bridal-vol3/luxemia-bv3-171-fuchsia-paisley-1.webp',
    alt: 'Royal Fuchsia Silk Mughal Paisley Zardosi Bridal Lehenga Choli with Double Dupatta — full-length bridal view',
    width: 1280,
    height: 1706,
    createdAt: '2026-11-18T12:00:00Z',
  },
  promoBridalParty: {
    handle: 'rani-magenta-silk-rajputana-palace-bridal-lehenga-double-dupatta',
    title: 'Rani Magenta Silk Rajputana Palace Zardosi Bridal Lehenga Choli with Double Dupatta',
    price: 415.44,
    url: '/images/bridal-vol3/luxemia-bv3-172-magenta-palace-1.jpg',
    webpUrl: '/images/bridal-vol3/luxemia-bv3-172-magenta-palace-1.webp',
    alt: 'Rani Magenta Silk Rajputana Palace Zardosi Bridal Lehenga Choli with Double Dupatta — full-length studio portrait',
    width: 1280,
    height: 1706,
    createdAt: '2026-11-18T12:00:00Z',
  },
};

/**
 * Verified, fully purchasable catalog products that replace each preview-only
 * Vol-3 slot. Verified live on 2026-12-06: HTTP 200, InStock, numeric variant
 * IDs, and `https://luxemia.shop/cart/<variant>:1` hands off to the Shopify
 * cart host. Prices are the live minVariantPrice (sale price when present);
 * the hero lehengas-suits and bridal-party promos list $310.99-$325.99 and
 * $598.99-$606.99 ranges across size/stitching variants. Distinct design
 * families — no product or colorway is duplicated across the homepage.
 *   1. hero['wedding-edit']   -> Ruby Red Zardozi Embroidered Silk Lehenga Choli for Wedding ($850.00)
 *   2. hero['lehengas-suits'] -> Rust Zari Embroidered Georgette Anarkali Gown For Weddings ($310.99-$325.99)
 *   3. categories.lehengas    -> Champagne Gold Zari Embroidered Net Lehenga Choli For Bridal Wear ($349.00)
 *   4. promos['bridal-party'] -> Red Georgette Bridal Lehenga with Heavy Gold Zari Embroidery ($598.99-$606.99)
 *
 * Re-verified 2026-12-06 against live product pages (HTTP 200, Add to Bag
 * enabled on every PDP) before pinning the Shop by Category tiles:
 *   5. categories.sarees      -> Maroon Woven Banarasi Silk Saree For Traditional Indian Wedding ($101.25)
 *   6. categories.suits       -> Cream Chikankari Georgette Anarkali Gown For Indian Wedding ($141.99)
 *   7. categories.indowestern -> Indo-Western Gown Set in Black Georgette for Wedding Reception ($138.00 sale; list $275.99)
 *   8. categories.menswear    -> Maroon Embroidered Silk Kurta Pajama With Jacket For Wedding Guest ($55.77)
 *   9. categories.kids        -> Yellow Malai Satin Embellished Kurta Pajama with Koti Jacket for Boys ($66.99)
 *  10. categories.jewelry     -> Green Floral Scalloped Statement Jewelry Set For Indian Weddings ($88.33)
 *      (the previous Majestic Magenta Kundan fallback pointed at a gone handle;
 *      no jewelry SKU exists in the public merchant feed, so the jewelry tile
 *      was pinned to a live PDP verified on 2026-12-06 instead.)
 *
 * Intrinsic image dimensions are intentionally omitted on slots 5-10: the
 * picks were verified via the live product pages rather than a Storefront API
 * image query, and no homepage consumer renders entry dimensions (tiles paint
 * at fixed 360x480, `width`/`height` are carried purely as metadata). Do not
 * guess them — populate from live Shopify data on the next catalog sync.
 */
const HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS = {
  heroWeddingEdit: {
    handle: 'ruby-red-zardozi-embroidered-silk-lehenga-choli-for-wedding',
    title: 'Ruby Red Zardozi Embroidered Silk Lehenga Choli for Wedding',
    price: 850,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/crimson-red-satin-silk-floral-embroidered-lehenga-choli-1.jpg?v=1796243253&width=1120',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/crimson-red-satin-silk-floral-embroidered-lehenga-choli-1.jpg?v=1796243253&width=1120&format=webp',
    alt: 'Model wearing a ruby red zardozi embroidered silk lehenga choli with matching sheer net dupatta and heavy floral work',
    width: 1194,
    height: 1600,
    createdAt: '2026-12-02T20:27:32Z',
  },
  heroLehengasSuits: {
    handle: 'anarkali-rust',
    title: 'Rust Zari Embroidered Georgette Anarkali Gown For Weddings',
    price: 310.99,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/anarkali-rust-01_653cf845-fc48-4be6-b502-db1b3d6c5d2e.jpg?v=1791219995&width=1080',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/anarkali-rust-01_653cf845-fc48-4be6-b502-db1b3d6c5d2e.jpg?v=1791219995&width=1080&format=webp',
    alt: 'Rust premium quiet luxury embroidered Anarkali - front view',
    width: 2000,
    height: 3000,
    createdAt: '2026-10-05T17:06:28Z',
  },
  categoryLehengas: {
    handle: 'champagne-gold-zari-embroidered-net-lehenga-choli',
    title: 'Champagne Gold Zari Embroidered Net Lehenga Choli For Bridal Wear',
    price: 349,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/champagne-gold-net-sequin-lehenga-choli-1.jpg?v=1796243139&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/champagne-gold-net-sequin-lehenga-choli-1.jpg?v=1796243139&width=900&format=webp',
    alt: 'Champagne gold net lehenga choli with heavy zari and sequin embroidery paired with matching dupatta',
    width: 1194,
    height: 1600,
    createdAt: '2026-12-02T20:25:38Z',
  },
  promoBridalParty: {
    handle: 'red-bridal-lehenga-with-heavy-embroidery',
    title: 'Red Georgette Bridal Lehenga with Heavy Gold Zari Embroidery',
    price: 598.99,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/bridal-lehenga-red-01_ab91820e-4480-48d5-97fd-ab0e8ec5d0f4.jpg?v=1791235038&width=960',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/bridal-lehenga-red-01_ab91820e-4480-48d5-97fd-ab0e8ec5d0f4.jpg?v=1791235038&width=960&format=webp',
    alt: 'Red Georgette Bridal Lehenga with Heavy Gold Zari Embroidery',
    width: 1024,
    height: 1403,
    createdAt: '2026-10-05T18:33:12Z',
  },
  categorySarees: {
    handle: 'maroon-banarasi-silk-saree-with-ornate-pallu',
    title: 'Maroon Woven Banarasi Silk Saree For Traditional Indian Wedding',
    price: 101.25,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/maroon-banarasi-silk-saree-with-ornate-pallu-original-1.jpg?v=1793034566&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/maroon-banarasi-silk-saree-with-ornate-pallu-original-1.jpg?v=1793034566&width=900&format=webp',
    alt: 'Maroon Banarasi silk saree with ornate pallu shown on model, full-length view',
    createdAt: null,
  },
  categorySuits: {
    handle: 'anarkali-cream-lucknowi',
    title: 'Cream Chikankari Georgette Anarkali Gown For Indian Wedding',
    price: 141.99,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/anarkali-cream-lucknowi-01_09cf3f1e-7262-4a48-95b8-28b229c71b7a.jpg?v=1791219912&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/anarkali-cream-lucknowi-01_09cf3f1e-7262-4a48-95b8-28b229c71b7a.jpg?v=1791219912&width=900&format=webp',
    alt: 'Cream Lucknowi chikankari hand-embroidered Anarkali gown, front view',
    createdAt: null,
  },
  categoryIndowestern: {
    handle: 'black-georgette-embroidered-gown-set-indo-western-designer-jacket-wedding-reception-wear-for-women',
    title: 'Indo-Western Gown Set in Black Georgette for Wedding Reception',
    price: 138,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/luxemia-4585627021-1.jpg?v=1791589451&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/luxemia-4585627021-1.jpg?v=1791589451&width=900&format=webp',
    alt: 'Indo-western gown set in black embroidered Georgette with designer jacket, wedding reception wear',
    createdAt: null,
  },
  categoryMenswear: {
    handle: 'maroon-embroidered-silk-kurta-pajama-with-jacket',
    title: 'Maroon Embroidered Silk Kurta Pajama With Jacket For Wedding Guest',
    price: 55.77,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/luxemia-maroon-embroidered-silk-kurta-pajama-with-jacket-maroon-1.jpg?v=1793034293&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/luxemia-maroon-embroidered-silk-kurta-pajama-with-jacket-maroon-1.jpg?v=1793034293&width=900&format=webp',
    alt: 'Maroon silk kurta pajama with jacket, full-length model view',
    createdAt: null,
  },
  categoryKids: {
    handle: 'kids-kurta-set-yellow',
    title: 'Yellow Malai Satin Embellished Kurta Pajama with Koti Jacket for Boys',
    price: 66.99,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/kids-kurta-yellow-img-01_2adc8a34-d7f6-4977-b7c7-1e04a2776edc.jpg?v=1791220369&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/kids-kurta-yellow-img-01_2adc8a34-d7f6-4977-b7c7-1e04a2776edc.jpg?v=1791220369&width=900&format=webp',
    alt: 'Boy wearing yellow Malai satin embellished kurta pajama with koti jacket, front view',
    createdAt: null,
  },
  categoryJewelry: {
    handle: 'green-scalloped-floral-statement-jewelry',
    title: 'Green Floral Scalloped Statement Jewelry Set For Indian Weddings',
    price: 88.33,
    url: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/green-2650-statement-jewelry.png?v=1793390573&width=900',
    webpUrl: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/green-2650-statement-jewelry.png?v=1793390573&width=900&format=webp',
    alt: 'Green and clear scalloped floral statement jewelry set displayed together',
    createdAt: null,
  },
};

/**
 * Resolves the homepage's four bridal & lehenga feature slots and its Shop by
 * Category tiles so that every rendered entry is purchasable. Per bridal slot,
 * in order:
 *   1. the Royal Bridal Silk Vol-3 design, when it has been imported into
 *      Shopify (adopt its live CDN media and variant pricing automatically);
 *   2. otherwise the verified catalog replacement
 *      (HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS) whenever the slot has any
 *      incoming content — build-time snapshot, live selection, or a
 *      preview-only `/images/bridal-vol3/` listing. A preview-only listing is
 *      never returned, and a live selection never displaces the verified
 *      product the slot was curated to feature;
 *   3. otherwise the slot is unfilled: normalize to `null`.
 * Category tiles carry no curated Vol-3 design, so they follow the same
 * contract via `pinSlot`: the incoming slot (live pick or committed snapshot)
 * is replaced with its verified purchasable pick, or normalized to `null`
 * when unfilled.
 */
export function applyCuratedBridalVol3Slots(imagery, livePayload = null) {
  if (!imagery) return imagery;

  const liveByHandle = new Map();
  if (livePayload && typeof livePayload === 'object') {
    const edges = livePayload?.products?.edges || livePayload?.data?.products?.edges || [];
    for (const edge of edges) {
      const node = edge?.node;
      const img = node?.images?.edges?.[0]?.node;
      if (!node?.handle || node.availableForSale === false || !img?.url) continue;
      liveByHandle.set(node.handle, {
        handle: node.handle,
        title: node.title,
        price: Number.parseFloat(node.priceRange?.minVariantPrice?.amount || '0') || undefined,
        url: toSizedShopifyImageUrl(img.url, 1120),
        webpUrl: toSizedShopifyImageUrl(img.url, 1120, 'webp'),
        alt: img.altText || node.title,
        width: img.width || 1280,
        height: img.height || 1706,
        createdAt: node.createdAt || null,
      });
    }
  }

  const resolveSlot = (curated, verified, incoming) => {
    const liveVol3 = liveByHandle.get(curated.handle);
    if (liveVol3) return liveVol3;
    if (incoming) return { ...verified };
    return null;
  };

  // Category tiles have no curated Vol-3 design: whenever the slot carries any
  // incoming content (live pick or committed snapshot), pin the verified
  // purchasable catalog product instead of the auto-selected newest listing.
  const pinSlot = (verified, incoming) => (incoming ? { ...verified } : null);

  return {
    ...imagery,
    hero: {
      ...imagery.hero,
      'wedding-edit': resolveSlot(
        CURATED_BRIDAL_VOL3_HOMEPAGE_SLOTS.heroWeddingEdit,
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.heroWeddingEdit,
        imagery.hero?.['wedding-edit'],
      ),
      'lehengas-suits': resolveSlot(
        CURATED_BRIDAL_VOL3_HOMEPAGE_SLOTS.heroLehengasSuits,
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.heroLehengasSuits,
        imagery.hero?.['lehengas-suits'],
      ),
    },
    categories: {
      ...imagery.categories,
      lehengas: resolveSlot(
        CURATED_BRIDAL_VOL3_HOMEPAGE_SLOTS.categoryLehengas,
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categoryLehengas,
        imagery.categories?.lehengas,
      ),
      sarees: pinSlot(
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categorySarees,
        imagery.categories?.sarees,
      ),
      suits: pinSlot(
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categorySuits,
        imagery.categories?.suits,
      ),
      indowestern: pinSlot(
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categoryIndowestern,
        imagery.categories?.indowestern,
      ),
      menswear: pinSlot(
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categoryMenswear,
        imagery.categories?.menswear,
      ),
      kids: pinSlot(
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categoryKids,
        imagery.categories?.kids,
      ),
      jewelry: pinSlot(
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.categoryJewelry,
        imagery.categories?.jewelry,
      ),
    },
    promos: {
      ...imagery.promos,
      'bridal-party': resolveSlot(
        CURATED_BRIDAL_VOL3_HOMEPAGE_SLOTS.promoBridalParty,
        HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS.promoBridalParty,
        imagery.promos?.['bridal-party'],
      ),
    },
  };
}

