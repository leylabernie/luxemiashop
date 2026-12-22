/**
 * Conservative product copy helpers.
 *
 * Product pages and feeds must use only fields present in Shopify plus the
 * published LuxeMia policy. This module deliberately avoids generated
 * craftsmanship, sizing, care, delivery-speed, or included-piece claims.
 */

export type ProductCategory =
  | 'lehenga'
  | 'saree'
  | 'suit'
  | 'salwar'
  | 'anarkali'
  | 'sharara'
  | 'sherwani'
  | 'kurta'
  | 'jewelry'
  | 'indo-western';

const SHIPPING_POLICY =
  'Tracked shipping is available to the United States, Canada, United Kingdom, Australia, New Zealand, South Africa and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout; tracking is provided after dispatch. Check the listing for processing and stitching options.';

// GEO/AEO helper — answer-first sentence for AI search engines
function buildAnswerFirstSentence(title: string, productType: string, material?: string, color?: string): string {
  const safeTitle = sanitizeProductTitle(title) || 'Indian ethnic wear';
  const lowerTitle = safeTitle.toLowerCase();
  const isNavratri = /\b(?:navratri|garba|dandiya|chaniya)\b/i.test(lowerTitle);
  const safeType = cleanAttribute(productType) || 'Indian ethnic wear';
  const attributes = [cleanAttribute(color), cleanAttribute(material)].filter(Boolean).join(' ');
  if (isNavratri) {
    return `${safeTitle} is available from LuxeMia for Navratri, Garba and Dandiya shopping in the USA. Compare the listed fabric, work, included pieces and size options below.`;
  }
  if (productType.toLowerCase().includes('saree')) {
    return `${safeTitle} is a${attributes ? ` ${attributes}` : ''} saree available from LuxeMia online in the USA. Review the listing for blouse inclusion, stitching and draping details.`;
  }
  return `${safeTitle} is available from LuxeMia online in the USA. Product category: ${safeType}.`;
}

function decodeHtmlEntities(value: string): string {
  // Supplier/CSV copy sometimes arrives HTML-escaped (`&amp;`, `&#39;`).
  // Decoded once here, the text renders as the intended characters instead
  // of showing the entity literally to shoppers.
  return value
    .replace(/&#(\d+);|&#x([0-9a-f]+);/gi, (_match, decimal: string | undefined, hex: string | undefined) => {
      const codePoint = decimal ? Number.parseInt(decimal, 10) : Number.parseInt(hex ?? '', 16);
      return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&rsquo;/gi, '’')
    .replace(/&amp;/gi, '&');
}

function cleanText(value?: string): string {
  return decodeHtmlEntities((value || '')
    .replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAttribute(value?: string): string {
  const cleaned = cleanText(value);
  if (!cleaned || /^(?:default title|unknown|n\/?a|none|premium fabric|fabric)$/i.test(cleaned)) {
    return '';
  }
  return cleaned;
}


/**
 * Remove promotional or unverified fulfillment wording while preserving the
 * product's searchable color, fabric, garment type, and occasion terms.
 */
export function sanitizeProductTitle(value?: string): string {
  return cleanText(value)
    .replace(/^buy\s+/i, '')
    .replace(/\s*(?:[|–—-]\s*)?ready[-\s]?to[-\s]?ship\b/gi, '')
    .replace(/\s*(?:[|–—-]\s*)?handcrafted indian bridal luxury\b/gi, '')
    .replace(/\bhandcrafted\s+/gi, '')
    .replace(/\s*(?:[|–—-]\s*)?luxemia\s*$/gi, '')
    .replace(/\s*[|–—-]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Preserve useful, SKU-specific catalog information while stripping historic
 * fulfillment copy that is now superseded by the published LuxeMia policy.
 * Product descriptions are the only reliable source for details such as the
 * construction, care, blouse material, or can-can status of a given listing.
 */
function cleanCatalogDescription(value?: string): string {
  const cleaned = cleanText(value)
    .replace(/(?:estimated\s+)?delivery\s*:\s*[^.]+\.?/gi, '')
    .replace(/U\.?S\.?\s+standard\s+shipping\s+is[^.]+\.?/gi, '')
    .replace(/Shipping\s+is\s+available\s+to\s+[^.]+\.?/gi, '')
    .replace(/Tracking\s+(?:is|details\s+are)\s+[^.]+\.?/gi, '')
    // Supplier imports sometimes claim a universal tailoring menu, unlimited
    // sizing, or a free alteration. Those promises are not valid for every
    // SKU. Product options and the custom-size handoff are the source of truth.
    .replace(/Can\s+be\s+customized\s+to\s+your\s+preferred\s+[^.]+\.?/gi, '')
    .replace(/Standard\s+customization(?:\s+at\s+no\s+extra\s+cost|\s+available)?\.?/gi, '')
    .replace(/Custom\s+Sizing\s*:\s*Available\s+in\s+all\s+sizes(?:\s+including\s+plus\s+sizes)?\.?/gi, '')
    .replace(/Available\s+in\s+all\s+sizes(?:\s+including\s+plus\s+sizes)?\.?/gi, '')
    .replace(/We\s+accommodate\s+every\s+body\s+type\s+with\s+our\s+made-to-measure\s+service\.?/gi, '')
    .replace(/Blouse\s+Customization\s*:\s*Choose\s+your\s+preferred\s+[^.]+\.?/gi, '')
    .replace(/Custom\s+sizing\s+is\s+available\s*[—-]?\s*provide\s+your\s+measurements\s+at\s+checkout\s+for\s+a\s+tailored\s+fit\.?/gi, 'If Custom is selected, LuxeMia confirms measurements before production.')
    .replace(/Provide\s+your\s+measurements\s+at\s+checkout\.?/gi, 'LuxeMia confirms measurements before production.')
    .replace(/Plus-size\s+friendly\.?/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return sanitizeUnsupportedExpressShippingText(cleaned);
}

/** Strip unverified express-carrier claims from customer-facing catalog text. */
export function sanitizeUnsupportedExpressShippingText(value?: string): string {
  return String(value || '')
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !/\bDHL(?:\s+Express)?\b/i.test(sentence))
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Remove a supplier shipping paragraph/list item from live HTML descriptions. */
export function sanitizeUnsupportedExpressShippingHtml(value?: string): string {
  return String(value || '')
    .replace(/<(p|li)\b[^>]*>(?:(?!<\/\1>)[\s\S])*?\bDHL(?:\s+Express)?\b(?:(?!<\/\1>)[\s\S])*?<\/\1>/gi, '')
    .replace(/<p\b[^>]*>\s*<\/p>/gi, '')
    .replace(/<li\b[^>]*>\s*<\/li>/gi, '');
}

/**
 * Build visible product copy from the current Shopify listing whenever it has
 * meaningful SKU-specific information. A concise, accurate fallback is used
 * only when the listing itself is thin.
 */
export function enrichProductDescription(
  description: string,
  productType: string,
  title: string,
  material?: string,
  color?: string,
): string {
  const catalogDescription = cleanCatalogDescription(description);
  const answerFirst = buildAnswerFirstSentence(title, productType, material, color);
  if (catalogDescription.length >= 40) {
    return `${answerFirst} ${catalogDescription} ${SHIPPING_POLICY}`;
  }

  const safeType = cleanAttribute(productType);
  const safeMaterial = cleanAttribute(material);
  const safeColor = cleanAttribute(color);
  const details: string[] = [answerFirst];

  if (safeType) details.push(`Category: ${safeType}.`);
  if (safeColor) details.push(`Color: ${safeColor}.`);
  if (safeMaterial) details.push(`Material: ${safeMaterial}.`);

  details.push(
    'Review the product images and available options for the exact pieces, measurements, and current availability.',
    SHIPPING_POLICY,
  );

  return details.join(' ');
}

export function generateMetaDescription(
  _description: string,
  _productType: string,
  title: string,
  price?: string,
  _color?: string,
  material?: string,
  includedComponents?: string,
): string {
  const safeTitle = sanitizeProductTitle(title) || 'Indian ethnic wear';
  const amount = price && /^\d+(?:\.\d{1,2})?$/.test(price) ? Number(price) : NaN;
  const priceText = Number.isFinite(amount) && amount > 0 ? ` ($${amount.toFixed(2)})` : '';
  const facts = [cleanAttribute(material), cleanAttribute(includedComponents) ? `Includes ${cleanAttribute(includedComponents)}` : ''].filter(Boolean);
  const max = 153; // leave room for the shared description normalizer's period
  const lead = `Shop ${safeTitle}${priceText} at LuxeMia.`;
  const factsText = facts.length ? `${facts.join(' · ')}.` : '';
  // Fixed-priority shipping sentences; the longest one that still fits is used.
  const shippingOptions = [
    'Tracked delivery from India. U.S. Standard may be free at $150+ after discounts. No U.S. doorstep import fees.',
    'Tracked delivery from India. U.S. Standard may be free at $150+ after discounts.',
    'Tracked delivery from India. U.S. Standard may be free at $150+.',
    'U.S. Standard may be free at $150+.',
  ];
  let result = lead;
  if (result.length > max) {
    const prefix = result.slice(0, max + 1);
    const cut = prefix.lastIndexOf(' ');
    return (cut > 0 ? prefix.slice(0, cut) : prefix.slice(0, max)).replace(/[\s,;·.-]+$/, '');
  }
  const shortestShipping = shippingOptions[shippingOptions.length - 1];
  // Keep the shipping hook for long titles: add the facts only if both still fit.
  if (factsText && `${result} ${factsText} ${shortestShipping}`.length <= max) result = `${result} ${factsText}`;
  const shipping = shippingOptions.find((option) => `${result} ${option}`.length <= max);
  if (shipping) result = `${result} ${shipping}`;
  return result;
}

export function getProductCategoryDescription(productType: string): string {
  const safeType = cleanAttribute(productType) || 'Indian ethnic wear';
  return `Shop ${safeType} at LuxeMia. Review each listing for exact materials, included pieces, available variants, price, and availability. ${SHIPPING_POLICY}`;
}

export function runEnrichmentExamples(): {
  thinDescription: string;
  thinSaree: string;
  richDescriptionUnchanged: string;
  metaDescription: string;
  categoryDescription: string;
} {
  return {
    thinDescription: enrichProductDescription('', 'Lehenga', 'Red Embroidered Lehenga', 'Silk', 'Red'),
    thinSaree: enrichProductDescription('', 'Saree', 'Banarasi Silk Saree', 'Banarasi Silk'),
    richDescriptionUnchanged: enrichProductDescription('', 'Lehenga', 'Banarasi Silk Bridal Lehenga', 'Banarasi Silk', 'Red'),
    metaDescription: generateMetaDescription('', 'Lehenga', 'Red Embroidered Lehenga', undefined, 'Red', 'Silk'),
    categoryDescription: getProductCategoryDescription('Lehenga'),
  };
}
