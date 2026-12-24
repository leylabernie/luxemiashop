import merchantSize from '../merchant-feed-size.cjs';
const { getSizeOption, getMerchantAgeGroup, normalizeOptionName, isSizeOptionName } = merchantSize;
import { getCatalogMaterial } from '../src/lib/catalogMaterial.js';
import { getTitleDesignDetails } from '../src/lib/merchantDesignDetails.js';
import { selectMerchantImage } from '../src/lib/merchantImages.js';
import { normalizeShopifyMerchantImageUrl } from '../src/lib/merchantImageUrl.js';
import {
  getMerchantGoogleProductCategory,
  isMerchantApparelCategory,
} from '../src/lib/merchantTaxonomy.js';
import { collectRemainingVariantPages } from '../src/lib/shopifyVariantPagination.js';

// Supabase Edge Function: Google Merchant Center XML Product Feed
// Fetches ALL products from Shopify Storefront API with pagination
// and generates a compliant GMC XML feed with numeric taxonomy IDs

const SHOPIFY_DOMAIN = "lovable-project-zlh0w.myshopify.com";
const SHOPIFY_STOREFRONT_TOKEN =
  process.env.SHOPIFY_STOREFRONT_TOKEN ||
  process.env.VITE_SHOPIFY_STOREFRONT_TOKEN ||
  "";
if (!SHOPIFY_STOREFRONT_TOKEN) {
  console.error("SHOPIFY_STOREFRONT_TOKEN env var is not set. Feed generation will fail.");
}

const SHOPIFY_API_VERSION = "2025-10";
const STOREFRONT_API_URL = `https://${SHOPIFY_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;

const SITE_URL = "https://luxemia.shop";
const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// ─── Shopify GraphQL Types ───────────────────────────────────────────

interface ShopifyImage {
  url: string;
  altText: string | null;
}

interface ShopifySelectedOption {
  name: string;
  value: string;
}

interface ShopifyVariant {
  id: string;
  title: string;
  sku: string | null;
  availableForSale: boolean;
  price: { amount: string; currencyCode: string };
  compareAtPrice: { amount: string; currencyCode: string } | null;
  barcode: string | null;
  selectedOptions: ShopifySelectedOption[];
  image?: { url: string } | null;
}

interface ShopifyProduct {
  fabricMetafield?: { value: string | null } | null;
  materialMetafield?: { value: string | null } | null;
  id: string;
  title: string;
  description: string;
  handle: string;
  vendor: string;
  productType: string;
  tags: string[];
  options: { name: string; values: string[] }[];
  images: { edges: { node: ShopifyImage }[] };
  variants: {
    edges: { node: ShopifyVariant }[];
    pageInfo?: { hasNextPage: boolean; endCursor: string | null };
  };
}

interface ShopifyProductEdge {
  cursor: string;
  node: ShopifyProduct;
}

interface ShopifyProductsResponse {
  data: {
    products: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      edges: ShopifyProductEdge[];
    };
  };
  errors?: { message: string }[];
}

// ─── GraphQL Query ───────────────────────────────────────────────────

const MERCHANT_VARIANT_FIELDS = `
  id title sku availableForSale
  price { amount currencyCode }
  compareAtPrice { amount currencyCode }
  barcode
  selectedOptions { name value }
  image { url }
`;

const MERCHANT_VARIANTS_QUERY = `
  query MerchantFeedVariants($handle: String!, $first: Int!, $after: String!) {
    product(handle: $handle) {
      id handle
      variants(first: $first, after: $after) {
        edges { node { ${MERCHANT_VARIANT_FIELDS} } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
`;

const PRODUCTS_QUERY = `
query FetchProducts($first: Int!, $after: String) {
  products(first: $first, after: $after) {
    pageInfo {
      hasNextPage
      endCursor
    }
    edges {
      cursor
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
        options {
          name
          values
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
              availableForSale
              price { amount currencyCode }
              compareAtPrice { amount currencyCode }
              barcode
              selectedOptions {
                name
                value
              }
              image { url }
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    }
  }
}
`;

// ─── Fetch ALL products with pagination ──────────────────────────────

async function fetchAllProducts(): Promise<ShopifyProduct[]> {
  const allProducts: ShopifyProduct[] = [];
  const handles = new Set<string>();
  const cursors = new Set<string>();
  let cursor: string | null = null;
  let finished = false;

  for (let page = 0; page < 50; page += 1) {
    console.log(`Fetching products page ${page + 1}...`);
    const response = await fetch(STOREFRONT_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
      },
      body: JSON.stringify({
        query: PRODUCTS_QUERY,
        variables: { first: 250, after: cursor },
      }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Shopify API returned ${response.status}: ${errorText}`);
    }

    const json = (await response.json()) as ShopifyProductsResponse;
    if (json.errors && json.errors.length > 0) {
      throw new Error(`Shopify GraphQL errors: ${json.errors.map((e) => e.message).join("; ")}`);
    }
    const productsData = json.data?.products;
    if (!productsData || !Array.isArray(productsData.edges)
      || typeof productsData.pageInfo?.hasNextPage !== 'boolean') {
      throw new Error('Shopify returned an incomplete merchant catalog response');
    }
    for (const edge of productsData.edges) {
      const product = edge?.node;
      if (!product || typeof product.handle !== 'string' || !product.handle || handles.has(product.handle)) {
        throw new Error('Shopify returned a missing or duplicate merchant product');
      }
      handles.add(product.handle);
      allProducts.push(product);
    }
    if (!productsData.pageInfo.hasNextPage) {
      finished = true;
      break;
    }
    const next = productsData.pageInfo.endCursor;
    if (!next || cursors.has(next) || next === cursor) throw new Error('Shopify merchant pagination did not advance');
    cursors.add(next);
    cursor = next;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  if (!finished || allProducts.length === 0) throw new Error('Shopify returned an incomplete merchant catalog');

  for (const product of allProducts) {
    const variants = await collectRemainingVariantPages(product.variants, async (after) => {
      const response = await fetch(STOREFRONT_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_TOKEN,
        },
        body: JSON.stringify({
          query: MERCHANT_VARIANTS_QUERY,
          variables: { handle: product.handle, first: 100, after },
        }),
      });
      if (!response.ok) throw new Error(`Shopify merchant variant page failed for ${product.handle}`);
      const payload = await response.json() as {
        data?: {
          product?: {
            id: string;
            handle: string;
            variants: ShopifyProduct['variants'];
          } | null;
        };
        errors?: Array<{ message?: string }>;
      };
      if (payload.errors?.length) throw new Error(payload.errors.map((e) => e.message).join('; '));
      const nextProduct = payload.data?.product;
      if (!nextProduct || nextProduct.id !== product.id || nextProduct.handle !== product.handle
        || !nextProduct.variants) {
        throw new Error(`Shopify changed the parent product for ${product.handle}`);
      }
      return nextProduct.variants;
    });
    product.variants = variants;
  }
  console.log(`Total products fetched: ${allProducts.length}`);
  return allProducts;
}

// ─── Gender Mapping ──────────────────────────────────────────────────

function getGender(productType: string, title: string): string {
  const text = `${productType} ${title}`.toLowerCase();

  if (/\b(?:women|womens|women's|female)\b/.test(text)) {
    return "female";
  }
  if (/\b(?:men|mens|men's|male|groom|sherwanis?|kurta pajama|nehru jackets?|jodhpuris?)\b/.test(text)) {
    return "male";
  }
  return "female";
}

// ─── Size Extraction ─────────────────────────────────────────────────

function getSizeFromVariant(selectedOptions: ShopifySelectedOption[]): string {
  return getSizeOption(selectedOptions)?.value || '';
}

// ─── Force JPEG on image URLs ────────────────────────────────────────

const SHOPIFY_STORE_FILES_WEBP_RE =
  /^https:\/\/cdn\.shopify\.com\/s\/files\/1\/0746\/4707\/7035\/files\/([A-Za-z0-9][A-Za-z0-9._-]{0,200})\.webp(?:\?(.*))?$/i;

function forceJpeg(url: string): string {
  if (!url) return url;
  url = normalizeShopifyMerchantImageUrl(url);

  const shopifyWebp = url.match(SHOPIFY_STORE_FILES_WEBP_RE);
  if (shopifyWebp && !shopifyWebp[1].includes("..")) {
    const versionMatch = (shopifyWebp[2] || "").match(/(?:^|&)v=(\d{1,15})(?:&|$)/);
    const versionSuffix = versionMatch ? `?v=${versionMatch[1]}` : "";
    return `${SITE_URL}/gmc-images/${shopifyWebp[1]}.jpg${versionSuffix}`;
  }

  if (url.includes("kesimg.b-cdn.net")) {
    if (!url.includes("format=")) {
      return url + (url.includes("?") ? "&" : "?") + "format=jpg";
    }
    return url.replace(/format=\w+/, "format=jpg");
  }

  // If URL has no image extension and no format= param
  const hasImageExtension = /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?.*)?$/i.test(
    url
  );
  if (!hasImageExtension && !url.includes("format=")) {
    return url + (url.includes("?") ? "&" : "?") + "format=jpg";
  }

  return url;
}

// ─── XML Escape ──────────────────────────────────────────────────────

function escapeXml(str: string): string {
  if (!str) return "";
  // XML 1.0 rejects most control characters even when the five reserved
  // characters are escaped. Strip only characters XML cannot represent.
  const validXmlText = Array.from(str).filter((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return (
      codePoint === 0x09 ||
      codePoint === 0x0a ||
      codePoint === 0x0d ||
      (codePoint >= 0x20 && codePoint <= 0xd7ff) ||
      (codePoint >= 0xe000 && codePoint <= 0xfffd) ||
      (codePoint >= 0x10000 && codePoint <= 0x10ffff)
    );
  }).join("");

  return validXmlText
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeBrand(vendor: string): string {
  const brand = vendor.trim();
  if (!brand) return "LuxeMia";
  return /^luxemi(?:a|ashop)$/i.test(brand.replace(/[^a-z0-9]/gi, ""))
    ? "LuxeMia"
    : brand;
}

function isValidGtin(value: string): boolean {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return false;

  const body = value.slice(0, -1);
  let sum = 0;
  let weight = 3;
  for (let index = body.length - 1; index >= 0; index--) {
    sum += Number(body[index]) * weight;
    weight = weight === 3 ? 1 : 3;
  }
  return (10 - (sum % 10)) % 10 === Number(value.at(-1));
}

function normalizeGtin(value: string | null): string {
  const digits = (value || "").replace(/[\s-]/g, "");
  return isValidGtin(digits) ? digits : "";
}

function normalizeMpn(value: string | null): string {
  return Array.from(value || "")
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0;
      return codePoint >= 0x20 && codePoint !== 0x7f;
    })
    .join("")
    .trim()
    .slice(0, 70);
}

// ─── Extract work type from tags ─────────────────────────────────────

function getWorkFromTags(tags: string[]): string {
  const workKeywords = [
    "embroidery",
    "embroidered",
    "sequins",
    "sequin",
    "zari",
    "zardozi",
    "kundan",
    "mirror work",
    "mirror",
    "thread work",
    "thread",
    "resham",
    "stone",
    "bead",
    "print",
    "printed",
    "weaving",
    "woven",
    "brocade",
    "handwork",
    "hand work",
    "heavy work",
    "neck work",
  ];

  for (const tag of tags) {
    const tagLower = tag.toLowerCase();
    for (const work of workKeywords) {
      if (tagLower.includes(work)) {
        // Capitalize first letter of each word
        return work
          .split(" ")
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
      }
    }
  }
  return "";
}

// ─── Extract verified material/fabric from structured catalog data ───

function getMaterialFromProduct(
  product: ShopifyProduct,
  selectedOptions: ShopifySelectedOption[] = []
): string {
  return getCatalogMaterial(product, selectedOptions);
}

// ─── Extract color from product options ──────────────────────────────

function getColorFromProduct(
  product: ShopifyProduct,
  selectedOptions: ShopifySelectedOption[]
): string {
  const selectedColor = selectedOptions.find((option) =>
    ["color", "colour"].includes(option.name.toLowerCase())
  );
  if (selectedColor?.value) return selectedColor.value;

  const productColor = product.options.find((option) =>
    ["color", "colour"].includes(option.name.toLowerCase())
  );
  if (productColor?.values.length === 1) return productColor.values[0];

  for (const tag of product.tags) {
    const match = tag.match(/^colou?r\s*:\s*(.+)$/i);
    if (match?.[1]) return match[1].trim();
  }

  const colorNames = [
    "off white", "rose gold", "royal blue", "navy blue", "sky blue",
    "dusty rose", "baby pink", "hot pink", "emerald green", "olive green",
    "mint green", "lime green", "sage green", "bottle green", "mustard yellow",
    "burnt orange", "champagne", "lavender", "lilac", "maroon", "burgundy",
    "fuchsia", "magenta", "turquoise", "teal", "aqua", "ivory", "cream",
    "beige", "brown", "copper", "gold", "silver", "black", "white", "grey",
    "gray", "red", "pink", "orange", "yellow", "green", "blue", "purple"
  ];
  const title = product.title.toLowerCase();
  const matches: string[] = [];
  for (const color of colorNames) {
    const pattern = new RegExp(`\\b${color.replace(" ", "\\s+")}\\b`, "i");
    if (pattern.test(title) && !matches.some((existing) => existing.includes(color) || color.includes(existing))) {
      matches.push(color.replace(/\b\w/g, (letter) => letter.toUpperCase()));
    }
    if (matches.length === 3) break;
  }

  return matches.join("/");
}

function sanitizeProductTitle(value: string): string {
  return value
    .replace(/^buy\s+/i, "")
    .replace(/\s*(?:[|–—-]\s*)?ready[-\s]?to[-\s]?ship\b/gi, "")
    .replace(/\s*(?:[|–—-]\s*)?handcrafted indian bridal luxury\b/gi, "")
    .replace(/\bhandcrafted\s+/gi, "")
    .replace(/\s*[|–—-]\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function composeMerchantVariantTitle(baseTitle: string, selectedOptions: ShopifySelectedOption[]): string {
  const optionValues = selectedOptions
    .filter((option) => option.name && option.value)
    .filter((option) => option.name.toLowerCase() !== "title" && option.value.toLowerCase() !== "default title")
    .map((option) => option.value.trim())
    .filter(Boolean);
  if (optionValues.length === 0) return baseTitle.slice(0, 150).trim();

  const suffix = ` — ${optionValues.join(" / ")}`;
  const baseLimit = Math.max(1, 150 - suffix.length);
  return `${baseTitle.slice(0, baseLimit).trim()}${suffix}`.slice(0, 150).trim();
}

function getStructuredTagValues(tags: string[], prefix: string): string[] {
  const matcher = new RegExp(`^${prefix}\\s*:\\s*(.+)$`, "i");
  return [...new Set(tags
    .map((tag) => tag.match(matcher)?.[1]?.trim() || "")
    .filter(Boolean))];
}

// ─── Enriched Description ────────────────────────────────────────────

// Raw Shopify descriptions are intentionally excluded because legacy policy text can conflict with the live store policy.

function getVerifiedCategorySearchPhrase(handle: string, productType: string, title: string): string {
  const probe = `${handle} ${productType} ${title}`.toLowerCase();
  if (/\b(?:boy|girl|kids?)\b/.test(probe)) return "Indian kids ethnic outfit for family weddings, receptions, and festive celebrations.";
  if (/\bcouple\b/.test(probe)) return "Coordinated Indian couple outfit set for weddings, receptions, and festive celebrations.";
  if (/\b(?:navratri|garba|chaniya|dandiya)\b/.test(probe)) {
    return /\bblouse\b/.test(probe)
      ? "Indian festive Navratri and Garba blouse designed to pair with sarees and lehenga skirts."
      : "Indian Navratri chaniya choli and Garba outfit for festive dance celebrations.";
  }
  if (/\bsherwani\b/.test(probe)) return "Indian wedding and groom sherwani suited to ceremonies, baraat, and formal receptions.";
  if (/\b(?:kurta\s?pajama|modi\s?jacket|nehru\s?jacket|jodhpuri|menswear|men'?s)\b/.test(probe)) {
    return "Indian menswear ensemble for weddings, sangeet nights, receptions, and festive gatherings.";
  }
  if (/\bbridal\b/.test(probe) && /\b(?:lehenga|lehnga)\b/.test(probe)) {
    return "Indian bridal lehenga choli ensemble designed for wedding ceremonies and grand receptions.";
  }
  if (/\b(?:lehenga|lehnga)\b/.test(probe)) return "Indian lehenga choli outfit suited to weddings, sangeet, reception, and festive celebrations.";
  if (/\bbanarasi\b/.test(probe) && /\b(?:saree|sari)\b/.test(probe)) return "Banarasi Indian saree for weddings, receptions, pujas, and traditional celebrations.";
  if (/\b(?:ready[- ]to[- ]wear|pre[- ]draped)\b/.test(probe) && /\b(?:saree|sari)\b/.test(probe)) {
    return "Ready-to-wear Indian saree for wedding guests, cocktail evenings, receptions, and festive wear.";
  }
  if (/\b(?:saree|sari)\b/.test(probe)) return "Indian saree suited to wedding guests, receptions, cultural ceremonies, and festive wear.";
  if (/\bblouse\b/.test(probe)) return "Indian ethnic blouse to style with sarees and lehenga skirts for weddings and celebrations.";
  if (/\b(?:sharara|gharara)\b/.test(probe)) return "Indian sharara salwar kameez suit for sangeet, mehendi, wedding guests, and festive events.";
  if (/\b(?:anarkali|gown)\b/.test(probe)) return "Indian Anarkali occasion silhouette for weddings, sangeet, receptions, and festive celebrations.";
  if (/\b(?:palazzo|plazzo)\b/.test(probe)) return "Indian palazzo salwar kameez suit for wedding guests, family celebrations, and festive wear.";
  if (/\b(?:indo[- ]?western|fusion|co-?ord|jumpsuit|cape)\b/.test(probe)) {
    return "Contemporary Indo-Western outfit for sangeet nights, cocktail receptions, and festive events.";
  }
  if (/\b(?:suit|salwar|kameez|pakistani|kurti)\b/.test(probe)) {
    return "Indian salwar kameez suit set for wedding events, family gatherings, and festive celebrations.";
  }
  return "";
}

function enrichDescription(
  product: ShopifyProduct,
  title: string,
  selectedOptions: ShopifySelectedOption[]
): string {
  const fabric = getMaterialFromProduct(product, selectedOptions);
  const work = getStructuredTagValues(product.tags, "work")[0] || getWorkFromTags(product.tags) || getTitleDesignDetails(product.title);
  const color = getColorFromProduct(product, selectedOptions);
  const includedPieces = getStructuredTagValues(product.tags, "included");
  const construction = getStructuredTagValues(product.tags, "construction")[0] || "";
  const categorySearchPhrase = getVerifiedCategorySearchPhrase(product.handle || "", product.productType || "", title);
  const size = getSizeFromVariant(selectedOptions);
  const optionDetails = [...new Map(selectedOptions
    .filter((option) => option.name && option.value)
    .filter((option) => normalizeOptionName(option.name) !== "title" && normalizeOptionName(option.value) !== "default title")
    .filter((option) => !isSizeOptionName(option.name))
    .map((option) => [normalizeOptionName(option.name), `${option.name}: ${option.value}`]))
    .values()];

  const details = [`${title} from LuxeMia.`];
  if (categorySearchPhrase) details.push(categorySearchPhrase);
  if (product.productType) details.push(`Style: ${product.productType}.`);
  if (color) details.push(`Color: ${color}.`);
  if (fabric) details.push(`Material: ${fabric}.`);
  if (size) details.push(`Size: ${size}.`);
  if (work) details.push(`Design detail: ${work}.`);
  if (construction) details.push(`Supplied finish: ${construction}.`);
  if (includedPieces.length > 0) details.push(`Included pieces: ${includedPieces.join("; ")}.`);
  if (optionDetails.length > 0) details.push(`Selected options: ${optionDetails.join("; ")}.`);
  details.push(
    "Review the product images and available options for exact pieces, measurements, stitching status, price, and current availability before ordering."
  );
  details.push(
    "Shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking is provided after dispatch."
  );

  return details.join(" ").slice(0, 5000);
}

// ─── Shorten Shopify GID ─────────────────────────────────────────────

function shortenId(gid: string): string {
  // Shopify GIDs look like "gid://shopify/Product/1234567890"
  // Extract the numeric part for cleaner IDs
  const match = gid.match(/\/(\d+)$/);
  if (match) return match[1];
  return gid.replace("gid://shopify/", "").replace(/\//g, "-");
}

// ─── Generate XML item for a product variant ─────────────────────────

function generateItem(
  product: ShopifyProduct,
  variant: ShopifyVariant
): string {
  const baseTitle = sanitizeProductTitle(product.title);
  const meaningfulOptions = variant.selectedOptions
    .filter((option) => option.name && option.value)
    .filter((option) => option.name.toLowerCase() !== "title" && option.value.toLowerCase() !== "default title");
  const listingTitle = composeMerchantVariantTitle(baseTitle, meaningfulOptions);
  const variantId = shortenId(variant.id);
  if (!/^\d+$/.test(variantId)) {
    throw new Error(`Invalid Shopify variant ID for checkout link: ${variant.id || "(missing)"}`);
  }
  const checkoutLinkTemplate = `${SITE_URL}/cart/${encodeURIComponent(variantId)}:1`;
  const productId = shortenId(product.id);
  const googleCategory = getMerchantGoogleProductCategory(product.productType, product.title);
  const gender = getGender(product.productType, product.title);
  const size = getSizeFromVariant(variant.selectedOptions);
  const color = getColorFromProduct(product, variant.selectedOptions);
  const material = getMaterialFromProduct(product, variant.selectedOptions);
  const work = getWorkFromTags(product.tags);
  const availability = variant.availableForSale ? "in_stock" : "out_of_stock";
  const currencyCode = variant.price.currencyCode || "USD";
  const gtin = normalizeGtin(variant.barcode);
  const brand = normalizeBrand(product.vendor || "");
  const mpn = brand === "LuxeMia" && !gtin ? normalizeMpn(variant.sku) : "";
  const isApparel = isMerchantApparelCategory(googleCategory);
  const productLink = `${SITE_URL}/product/${encodeURIComponent(product.handle)}${
    product.variants.edges.length > 1 ? `?variant=${encodeURIComponent(variantId)}` : ""
  }`;

  // Price handling
  const price = parseFloat(variant.price.amount);
  const compareAtPrice = variant.compareAtPrice
    ? parseFloat(variant.compareAtPrice.amount)
    : null;

  // If compareAtPrice exists and is higher than price, then price is the sale price
  // and compareAtPrice is the original price
  const hasSale = compareAtPrice !== null && compareAtPrice > price;
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Invalid price for variant ${variant.id}`);
  }

  // Image handling
  const allImages = product.images.edges.map((e) => e.node);
  let mainImageUrl = "";
  if (variant.image && variant.image.url) {
    mainImageUrl = variant.image.url;
  } else if (allImages.length > 0) {
    mainImageUrl = allImages[0].url;
  }
  mainImageUrl = selectMerchantImage(product.handle, mainImageUrl, allImages.map(img => img.url));
  const selectedPrimaryImage = mainImageUrl;
  mainImageUrl = forceJpeg(mainImageUrl);
  if (!mainImageUrl) {
    throw new Error(`No product image for variant ${variant.id}`);
  }

  // Additional images (exclude the main one)
  const additionalImages = allImages
    .filter((img) => img.url !== selectedPrimaryImage)
    .slice(0, 10)
    .map((img) => forceJpeg(img.url));

  // Enriched description
  const description = enrichDescription(
    product,
    listingTitle,
    meaningfulOptions
  );

  let xml = `
  <item>
    <g:id>${escapeXml(variantId)}</g:id>
    <g:item_group_id>${escapeXml(productId)}</g:item_group_id>
    <g:title>${escapeXml(listingTitle)}</g:title>
    <g:description>${escapeXml(description)}</g:description>
    <g:link>${escapeXml(productLink)}</g:link>
    <g:checkout_link_template>${escapeXml(checkoutLinkTemplate)}</g:checkout_link_template>
    <g:image_link>${escapeXml(mainImageUrl)}</g:image_link>`;

  for (const imageUrl of additionalImages) {
    xml += `
    <g:additional_image_link>${escapeXml(imageUrl)}</g:additional_image_link>`;
  }

  xml += `
    <g:availability>${availability}</g:availability>
    <g:price>${hasSale ? compareAtPrice!.toFixed(2) : price.toFixed(2)} ${currencyCode}</g:price>`;

  if (hasSale) {
    xml += `
    <g:sale_price>${price.toFixed(2)} ${currencyCode}</g:sale_price>`;
  }

  xml += `
    <g:condition>new</g:condition>
    <g:brand>${escapeXml(brand)}</g:brand>
    <g:google_product_category>${googleCategory}</g:google_product_category>`;

  if (product.productType) xml += `
    <g:product_type>${escapeXml(product.productType)}</g:product_type>`;
  if (gender) xml += `
    <g:gender>${gender}</g:gender>`;
  if (isApparel) xml += `
    <g:age_group>${getMerchantAgeGroup(variant.selectedOptions)}</g:age_group>`;
  if (color) xml += `
    <g:color>${escapeXml(color)}</g:color>`;
  if (material) xml += `
    <g:material>${escapeXml(material)}</g:material>`;
  if (work) xml += `
    <g:pattern>${escapeXml(work)}</g:pattern>`;
  if (size) {
    xml += `
    <g:size>${escapeXml(size)}</g:size>
    <g:size_type>regular</g:size_type>${getMerchantAgeGroup(variant.selectedOptions) === 'adult' ? '\n    <g:size_system>US</g:size_system>' : ''}`;
  }

  if (gtin) {
    xml += `
    <g:gtin>${gtin}</g:gtin>`;
  } else if (mpn) {
    xml += `
    <g:mpn>${escapeXml(mpn)}</g:mpn>`;
  } else {
    xml += `
    <g:identifier_exists>no</g:identifier_exists>`;
  }

  if (product.productType) xml += `
    <g:custom_label_0>${escapeXml(product.productType)}</g:custom_label_0>`;

  // $150 U.S. free-shipping price band from the price actually paid (the sale
  // price when a compare-at discount is active): under_150 below $150,
  // 150_plus at and above.
  xml += `
    <g:custom_label_2>${price >= 150 ? '150_plus' : 'under_150'}</g:custom_label_2>`;

  xml += `
  </item>`;

  return xml;
}

// ─── Main Handler ────────────────────────────────────────────────────

async function handleRequest(req: Request): Promise<Response> {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Generating Google Merchant Center XML feed...");

    // Fetch all products from Shopify
    const products = await fetchAllProducts();

    console.log(`Generating XML for ${products.length} products...`);

    // Generate XML items for all product variants
    const items: string[] = [];

    for (const product of products) {
      const variants = product.variants.edges.map((e) => e.node);

      for (const variant of variants) {
        try {
          items.push(generateItem(product, variant));
        } catch (itemError) {
          console.error(
            `Error generating item for variant ${variant.id}: ${itemError}`
          );
        }
      }
    }

    console.log(`Generated ${items.length} variant items`);

    // Assemble the full XML feed
    const xmlFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
  <title>LuxeMia - Indian Ethnic Wear</title>
  <link>${SITE_URL}</link>
  <description>Current LuxeMia product listings with delivery to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius.</description>${items.join("\n")}
</channel>
</rss>`;

    console.log(
      `XML feed generated successfully: ${items.length} items, ${xmlFeed.length} bytes`
    );

    return new Response(xmlFeed, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600", // Cache for 1 hour
      },
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error("Error generating merchant feed:", error);

    // Return an error XML response
    const errorXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
  <title>Error</title>
  <link>${SITE_URL}</link>
  <description>Failed to generate feed: ${escapeXml(errorMessage)}</description>
</channel>
</rss>`;

    return new Response(errorXml, {
      status: 500,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/xml; charset=utf-8",
      },
    });
  }
}

export default {
  fetch: handleRequest,
};
