export const CATEGORY_PRODUCT_TYPES = {
  suits: ['Pakistani Suit', 'Salwar Suit', 'Sharara', 'Anarkali', 'Plazzo Suit', 'Palazzo Suit', 'Pakistani Readymade Suit', 'Salwar Kameez', 'Sharara Suit', 'Wedding Suit', 'Designer Suit', 'Gharara Suit', 'Anarkali Suit', 'Gown', 'Salwar', 'Kurti', 'Kurti Set', 'Palazzo', 'Readymade Suit', 'Churidar Suit', 'Patiala Suit', 'Straight Suit', 'Suit', 'Palazzo Set', 'Suit Set'],
  sarees: ['Saree', 'Ready-to-Wear Saree', 'Wedding Saree', 'Sarees', 'Silk Saree', 'Banarasi Saree', 'Cotton Saree', 'Georgette Saree', 'Bridal Saree', 'Designer Saree', 'Fancy Saree', 'Party Wear Saree', 'Kanjivaram Saree', 'Kanchipuram Saree', 'Tissue Saree', 'Net Saree', 'Sari', 'Saree with Stitched Blouse'],
  lehengas: ['Lehenga', 'Lehenga Choli', 'Bridal Lehenga Choli', 'Lehnga', 'Lehnga Choli', 'Bridal Lehnga', 'Bridal Lehnga Choli', 'Lehenga Set', 'Lehenga Choli Set', 'Bridal Lehenga', 'Bridal Lehengas', 'Reception Lehengas', 'Mehendi Haldi Lehengas', 'Party Wear Lehenga', 'Wedding Lehenga', 'Designer Lehenga', 'Fancy Lehenga', 'Navratri Lehenga'],
  menswear: ["Men's Ethnic Wear", 'Kurta Pajama', 'Sherwani', "Men's Indian Wear", 'Modi Jacket Kurta Pajama', 'Menswear', "Men's Suit", 'Kurta Set', 'Kurta', 'Dhoti Kurta', 'Nehru Jacket Set', 'Mens Kurta Pajama Set', 'Kurta Pajama Set'],
  indowestern: ['Indo Western', 'Indo-Western', 'Fusion Wear', 'Fusion', 'Indo Western Dress', 'Indo-Western Set', 'Jumpsuit', 'Cape Set', 'Coord Set', 'Co-Ords', 'Co-ord Set', 'Indo-Western Dress', 'Skirt Set', 'Jacket Set'],
  jewelry: ['Kundan Necklace Set', 'Kundan Jewelry', 'Bridal Jewelry', 'Necklace Set', 'Kundan', 'Polki', 'Uncut Polki', 'Jewelry', 'Jewelry Set', 'Jewellery Set', 'Kundan Set', 'Polki Set', 'Bridal Set', 'Full Bridal Set', 'Kundan Bridal Set', 'Kundan Necklace', 'Choker Necklace', 'Necklace', 'Earrings', 'Bangles', 'Maang Tikka', 'Bridal Jewelry Set', 'Kundan Earrings', 'Kundan Bangles'],
  blouses: ['Blouse', 'Choli'],
  'couple-outfits': ['Couple Set', 'Couple Outfit', 'Couple Outfits'],
  kids: ['Girls Ethnic Set', 'Kids Salwar Set', 'Kids Lehenga', 'Girls Salwar Suit', 'Kids Ethnic Wear', 'Girls Lehenga Set', 'Kids Boy Set', 'Boys Ethnic Set', 'Kids Kurta Set', 'Kids Onam Set'],
};


export const CATEGORY_LABELS = {
  lehengas: 'Lehengas', sarees: 'Sarees', suits: 'Salwar Kameez',
  menswear: 'Menswear', indowestern: 'Indo Western', jewelry: 'Jewelry',
  kids: 'Kids', blouses: 'Blouse', 'couple-outfits': 'Couple Set',
};

// A specific Shopify type wins over incidental words in a title or tags.
// Children and matching couples must never be mistaken for adult menswear.
export function getPrimaryCategory(product) {
  const type = (product._originalProductType || product.productType || '').trim().toLowerCase();
  if (/kids|\b(?:boys?|girls?)\b/.test(type)) return 'kids';
  if (/couple/.test(type)) return 'couple-outfits';
  for (const [category, types] of Object.entries(CATEGORY_PRODUCT_TYPES)) {
    if (types.some(value => value.toLowerCase() === type)) return category;
  }
  if (/lehenga|lehnga|lehena/.test(type)) return 'lehengas';
  if (/saree|sari/.test(type)) return 'sarees';
  if (/sherwani|kurta pajama|menswear|\bmen\b|men's/.test(type)) return 'menswear';
  if (/salwar|kameez|sharara|anarkali|palazzo|plazzo|gharara|gown|kurti|churidar|patiala|suit/.test(type)) return 'suits';
  if (/indo.?western|fusion|jumpsuit|cape set|co.?ord|skirt set|jacket set/.test(type)) return 'indowestern';
  if (/jewel|kundan|polki|necklace|choker|bangle|earring|maang tikka/.test(type)) return 'jewelry';
  return null;
}

export function getCatalogDisplayCategory(productType) {
  const category = getPrimaryCategory({ productType });
  return category ? CATEGORY_LABELS[category] : (productType || 'Designer Wear');
}

export const NEW_ARRIVAL_WINDOW_DAYS = 30;

// This is the only arrival-list cap. It deliberately has no date window: an
// older product remains in its normal category collection, while the newest
// products in each category determine the New Arrivals grid automatically.
export const NEW_ARRIVALS_PER_CATEGORY = 12;
// Keep the old export as an alias for callers from earlier storefront releases.
export const NEW_ARRIVALS_PER_CATEGORY_LIMIT = NEW_ARRIVALS_PER_CATEGORY;
// Legacy single-list default used by selectLatestArrivals and the home section.
export const NEW_ARRIVALS_LIMIT = 12;

const arrivalNode = product => product?.node || product || {};

function parseArrivalDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) ? timestamp : null;
}

/** Use createdAt first, with publishedAt as the fallback for imported records. */
export function getArrivalTimestamp(product) {
  const node = arrivalNode(product);
  return parseArrivalDate(node.createdAt)
    ?? parseArrivalDate(node.publishedAt)
    ?? Number.NEGATIVE_INFINITY;
}

export function compareArrivalsNewestFirst(left, right) {
  const leftTimestamp = getArrivalTimestamp(left);
  const rightTimestamp = getArrivalTimestamp(right);
  if (leftTimestamp !== rightTimestamp) return leftTimestamp > rightTimestamp ? -1 : 1;

  // Make equal/missing dates deterministic without changing the date ordering.
  const leftNode = arrivalNode(left);
  const rightNode = arrivalNode(right);
  return String(leftNode.id || leftNode.handle || '')
    .localeCompare(String(rightNode.id || rightNode.handle || ''));
}

const ARRIVAL_CATEGORY_LABELS = {
  ...CATEGORY_LABELS,
  // Use the merchant-facing garment name for the arrival chip while retaining
  // the existing Lehengas label everywhere else in the catalog.
  lehengas: 'Lehenga Choli',
};

function normalizeCategoryLabel(value) {
  const normalized = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!normalized) return '';
  const primary = getPrimaryCategory({ productType: normalized });
  if (primary) return ARRIVAL_CATEGORY_LABELS[primary] || primary;

  // Unknown active categories still participate. Normalize casing and
  // whitespace so "home decor" and "Home   Decor" share one bucket.
  return normalized.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, prefix, letter) => `${prefix}${letter.toUpperCase()}`);
}

/** Resolve a stable category/productType bucket for New Arrivals. */
export function getNewArrivalCategory(product) {
  const node = arrivalNode(product);
  // An explicit category wins when a data source supplies one. Otherwise use
  // the original Shopify type before the display-enriched productType.
  const category = normalizeCategoryLabel(node.category);
  if (category) return category;
  return normalizeCategoryLabel(node._originalProductType || node.productType) || 'Designer Wear';
}

/**
 * Storefront products are published/active by default. Also honor explicit
 * inactive fields on imported/local records; availableForSale is inventory,
 * not product status, so sold-out active products remain eligible.
 */
export function isActiveArrival(product) {
  const node = arrivalNode(product);
  const status = String(node.status ?? node.state ?? '').trim().toLowerCase();
  if (status && !['active', 'published'].includes(status)) return false;
  if (node.isActive === false || node.is_active === false || node.active === false) return false;
  const productType = String(node._originalProductType || node.productType || '').trim().toLowerCase();
  return productType !== 'service add-on';
}

function normalizeLimit(value) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : Number.POSITIVE_INFINITY;
}

// Retained for the legacy rolling "New" badge/helper. The New Arrivals page
// uses the category selector below and does not apply this time window.
export function selectLatestArrivals(products, now = Date.now(), limit = NEW_ARRIVALS_LIMIT) {
  const cutoff = now - NEW_ARRIVAL_WINDOW_DAYS * 86400000;
  return products
    .filter(product => {
      const timestamp = getArrivalTimestamp(product);
      return isActiveArrival(product) && Number.isFinite(timestamp) && timestamp > cutoff;
    })
    .sort(compareArrivalsNewestFirst)
    .slice(0, normalizeLimit(limit));
}

/**
 * Group all active products by normalized category and retain only the newest
 * N in each bucket. The now argument remains for backwards-compatible calls;
 * arrival freshness is controlled by the cap, not a rolling date filter.
 */
export function selectLatestArrivalsByCategory(
  products,
  _now = Date.now(),
  perCategoryLimit = NEW_ARRIVALS_PER_CATEGORY,
) {
  const groups = new Map();
  for (const product of products) {
    if (!isActiveArrival(product)) continue;
    const category = getNewArrivalCategory(product);
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(product);
  }

  const limit = normalizeLimit(perCategoryLimit);
  for (const [category, items] of groups) {
    items.sort(compareArrivalsNewestFirst);
    const capped = items.slice(0, limit);
    if (capped.length) groups.set(category, capped);
    else groups.delete(category);
  }
  return groups;
}

/**
 * Combine every capped category list and sort the result newest-first. An
 * optional limit is for smaller surfaces such as the homepage; New Arrivals
 * passes no total limit so no category is silently truncated a second time.
 */
export function selectLatestArrivalsAcrossCategories(
  products,
  now = Date.now(),
  limit = Number.POSITIVE_INFINITY,
  perCategoryLimit = NEW_ARRIVALS_PER_CATEGORY,
) {
  const combined = [...selectLatestArrivalsByCategory(products, now, perCategoryLimit).values()]
    .flat()
    .sort(compareArrivalsNewestFirst);
  return combined.slice(0, normalizeLimit(limit));
}
