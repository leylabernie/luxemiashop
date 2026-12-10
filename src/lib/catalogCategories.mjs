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
export const NEW_ARRIVALS_LIMIT = 12;
export const NEW_ARRIVALS_PER_CATEGORY_LIMIT = 5;

const arrivalNode = product => product.node || product;
const arrivalCreatedAt = product => new Date(arrivalNode(product).createdAt).getTime();

function isRecentArrival(product, now) {
  const node = arrivalNode(product);
  const productType = (node._originalProductType || node.productType || '').trim().toLowerCase();
  const createdAt = arrivalCreatedAt(product);
  return productType !== 'service add-on'
    && Number.isFinite(createdAt)
    && createdAt > now - NEW_ARRIVAL_WINDOW_DAYS * 86400000;
}

export function selectLatestArrivals(products, now = Date.now(), limit = NEW_ARRIVALS_LIMIT) {
  return products.filter(product => isRecentArrival(product, now)).sort((a, b) => {
    return arrivalCreatedAt(b) - arrivalCreatedAt(a);
  }).slice(0, limit);
}

/** Return a fixed, newest-first window for every product category. */
export function selectLatestArrivalsByCategory(
  products,
  now = Date.now(),
  perCategoryLimit = NEW_ARRIVALS_PER_CATEGORY_LIMIT,
) {
  const groups = new Map();
  for (const product of products) {
    if (!isRecentArrival(product, now)) continue;
    const node = arrivalNode(product);
    const category = getCatalogDisplayCategory(node._originalProductType || node.productType);
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(product);
  }

  for (const items of groups.values()) {
    items.sort((a, b) => arrivalCreatedAt(b) - arrivalCreatedAt(a));
    items.splice(Math.max(0, perCategoryLimit));
  }
  return groups;
}

/** Pick a rolling, category-balanced set; a newer item pushes older items out. */
export function selectLatestArrivalsAcrossCategories(
  products,
  now = Date.now(),
  limit = NEW_ARRIVALS_LIMIT,
  perCategoryLimit = NEW_ARRIVALS_PER_CATEGORY_LIMIT,
) {
  if (!(limit > 0)) return [];
  const groups = [...selectLatestArrivalsByCategory(products, now, perCategoryLimit).entries()]
    .sort(([leftCategory, left], [rightCategory, right]) => (
      arrivalCreatedAt(right[0]) - arrivalCreatedAt(left[0])
      || leftCategory.localeCompare(rightCategory)
    ));
  const selected = [];

  for (let offset = 0; selected.length < limit; offset += 1) {
    let addedAtThisDepth = false;
    for (const [, items] of groups) {
      if (!items[offset]) continue;
      selected.push(items[offset]);
      addedAtThisDepth = true;
      if (selected.length >= limit) break;
    }
    if (!addedAtThisDepth) break;
  }
  return selected;
}
