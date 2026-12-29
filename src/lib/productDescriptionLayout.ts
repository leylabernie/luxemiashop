import { sanitizeProductTitle } from './productDescriptionEnrichment';
import { resolveIncludedPieces, getWhatsIncludedItems } from './productPurchaseFlow';

export interface StructuredProductDescriptionInput {
  title: string;
  productType?: string;
  description?: string;
  descriptionHtml?: string;
  tags?: string[];
  fabric?: string;
  work?: string;
  color?: string;
  includedPieces?: string;
  occasions?: string[];
  isUnstitched?: boolean;
  isMadeToOrder?: boolean;
  hasStitchedBlouse?: boolean;
  isReadyToWearSaree?: boolean;
  hasSemiStitchedVariant?: boolean;
  hasNativeSizes?: boolean;
}

export interface ProductDescriptionBullet {
  label: 'Fabric' | 'Embroidery / Work' | 'Included Pieces' | 'Stitching Status';
  value: string;
}

export interface StructuredProductDescriptionModel {
  summary: string;
  occasions: string[];
  bullets: ProductDescriptionBullet[];
}

const ACCESSORY_TYPE_PATTERNS = [
  'jewel',
  'accessory',
  'necklace',
  'choker',
  'earring',
  'bangle',
  'bracelet',
  'ring',
  'maang tikka',
  'anklet',
  'clutch',
  'bag',
  'footwear',
  'jutti',
  'mojri',
];

const KNOWN_OCCASIONS: Array<[RegExp, string]> = [
  [/\bsangeet\b/i, 'Sangeet'],
  [/\bmehendi\b|\bmehndi\b/i, 'Mehendi'],
  [/\bhaldi\b/i, 'Haldi'],
  [/\breception\b/i, 'Reception'],
  [/\bdiwali\b/i, 'Diwali'],
  [/\beid\b/i, 'Eid'],
  [/\bnavratri\b|\bgarba\b|\bdandiya\b/i, 'Navratri & Garba'],
  [/\bbridal\b/i, 'Bridal'],
  [/\bengagement\b|\bcocktail\b/i, 'Engagement & Cocktail'],
  [/\bwedding(?:\s+guest)?\b/i, 'Indian Weddings'],
  [/\bfestive\b|\bfestival\b/i, 'Festive Celebrations'],
];

const FABRIC_FALLBACK_PATTERNS: Array<[RegExp, string]> = [
  [/\bgeorgette\s+silk\b/i, 'Georgette Silk'],
  [/\btissue\s+silk\b/i, 'Tissue Silk'],
  [/\bvichitra\s+silk\b|\bvechitra\s+silk\b/i, 'Vichitra Silk'],
  [/\bsimar\s+silk\b/i, 'Simar Silk'],
  [/\bdola\s+silk\b/i, 'Dola Silk'],
  [/\bbanarasi\s+silk\b/i, 'Banarasi Silk'],
  [/\bsatin\s+silk\b/i, 'Satin Silk Blend'],
  [/\bart\s+silk\b/i, 'Art Silk'],
  [/\braw\s+silk\b/i, 'Raw Silk'],
  [/\bchanderi\b/i, 'Chanderi'],
  [/\bchinon\b|\bchinnon\b/i, 'Chinon'],
  [/\bgeorgette\b/i, 'Georgette'],
  [/\borganza\b/i, 'Organza'],
  [/\bchiffon\b/i, 'Chiffon'],
  [/\bvelvet\b/i, 'Velvet'],
  [/\bcrepe\b/i, 'Crepe'],
  [/\bnet\b/i, 'Net'],
  [/\bsilk\b/i, 'Silk'],
  [/\bcotton\b/i, 'Cotton'],
];

const WORK_FALLBACK_PATTERNS: Array<[RegExp, string]> = [
  [/\bzardozi\b/i, 'Zardozi Embroidery'],
  [/\bgota\s+patti\b/i, 'Gota Patti Work'],
  [/\bmirror\s*work\b|\bshisha\b/i, 'Mirror Work'],
  [/\bsequins?\b/i, 'Sequin & Thread Work'],
  [/\bzari\s+buti\b/i, 'Zari Buti Weaving'],
  [/\bzari\b/i, 'Zari Work'],
  [/\bresham\b/i, 'Resham Thread Embroidery'],
  [/\bcutwork\b/i, 'Cutwork Embroidery'],
  [/\bhand\s*work\b/i, 'Hand Embroidery Work'],
  [/\bfloral\s+embroider/i, 'Floral Embroidery'],
  [/\bstone\s*work\b/i, 'Stone & Embellished Work'],
  [/\bbead(?:s|work)?\b/i, 'Beadwork'],
  [/\bdigital\s+print/i, 'Digital Print with Embellishments'],
  [/\bprinted\b|\bprint\b/i, 'Festive Print Detailing'],
  [/\bembroider/i, 'Embroidery Work'],
];

function isAccessory(productType = '', title = ''): boolean {
  const haystack = `${productType} ${title}`.toLowerCase();
  return ACCESSORY_TYPE_PATTERNS.some((kw) => haystack.includes(kw));
}

function getExplicitTagValue(tags: string[] | undefined, prefixes: string[]): string | undefined {
  if (!tags?.length) return undefined;
  const values = tags
    .map((t) => t.trim())
    .filter((t) => prefixes.some((p) => t.toLowerCase().startsWith(p)))
    .map((t) => t.slice(t.indexOf(':') + 1).trim())
    .filter(Boolean);
  return values.length ? [...new Set(values)].join(', ') : undefined;
}

function resolveOccasions(input: StructuredProductDescriptionInput): string[] {
  const found: string[] = [];
  const pushUnique = (label: string) => {
    const clean = label.trim();
    if (clean && !found.some((existing) => existing.toLowerCase() === clean.toLowerCase())) {
      found.push(clean);
    }
  };

  for (const occ of input.occasions ?? []) {
    pushUnique(occ);
  }

  const tagOccasions = getExplicitTagValue(input.tags, ['occasion:']);
  if (tagOccasions) {
    tagOccasions.split(/[,;/]/).forEach(pushUnique);
  }

  const searchable = `${input.title} ${input.productType || ''} ${(input.tags || []).join(' ')}`;
  for (const [pattern, label] of KNOWN_OCCASIONS) {
    if (pattern.test(searchable)) {
      pushUnique(label);
    }
  }

  if (found.length >= 2) {
    return found.slice(0, 3);
  }

  const lower = searchable.toLowerCase();
  if (/\bhaldi\b|\byellow\b|\bmustard\b|\blime\b/.test(lower)) {
    pushUnique('Mehendi');
    pushUnique('Haldi');
    pushUnique('Diwali');
  } else if (/\bgreen\b|\bolive\b|\bpista\b|\bemerald\b|\bmint\b/.test(lower)) {
    pushUnique('Mehendi');
    pushUnique('Sangeet');
    pushUnique('Diwali');
  } else if (/\bsequin|\bnavy\b|\bwine\b|\bblack\b|\bmaroon\b|\bburgundy\b|\bvelvet\b/.test(lower)) {
    pushUnique('Sangeet');
    pushUnique('Reception');
    pushUnique('Diwali');
  } else if (/\blehenga\b/.test(lower)) {
    pushUnique('Sangeet');
    pushUnique('Reception');
    pushUnique('Indian Weddings');
  } else if (/\bsharara\b|\bgharara\b|\bpalazzo\b|\banarkali\b|\bsuit\b/.test(lower)) {
    pushUnique('Mehendi');
    pushUnique('Sangeet');
    pushUnique('Diwali');
  } else if (/\bsaree\b|\bsari\b/.test(lower)) {
    pushUnique('Indian Weddings');
    pushUnique('Reception');
    pushUnique('Diwali');
  } else {
    pushUnique('Sangeet');
    pushUnique('Mehendi');
    pushUnique('Reception');
  }

  return found.slice(0, 3);
}

function formatList(items: string[]): string {
  if (items.length === 0) return 'Sangeet, Mehendi, Reception, and Diwali celebrations';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function resolveFabric(input: StructuredProductDescriptionInput, accessory: boolean): string {
  if (input.fabric?.trim()) return input.fabric.trim();
  const tagged = getExplicitTagValue(input.tags, ['fabric:', 'material:']);
  if (tagged) return tagged;
  const haystack = `${input.title} ${input.description || ''}`;
  for (const [pattern, label] of FABRIC_FALLBACK_PATTERNS) {
    if (pattern.test(haystack)) return label;
  }
  return accessory
    ? 'See Product Details and photos for listed base finish and materials'
    : 'See Product Details for exact listed fabric composition';
}

function resolveWork(input: StructuredProductDescriptionInput, accessory: boolean): string {
  if (input.work?.trim()) return input.work.trim();
  const tagged = getExplicitTagValue(input.tags, ['work:', 'embroidery:', 'embellishment:']);
  if (tagged) return tagged;
  const haystack = `${input.title} ${input.description || ''} ${(input.tags || []).join(' ')}`;
  for (const [pattern, label] of WORK_FALLBACK_PATTERNS) {
    if (pattern.test(haystack)) return label;
  }
  return accessory
    ? 'Detailed festive finish as shown in product photos'
    : 'Coordinated festive detailing as shown in product photos';
}

function resolvePieces(input: StructuredProductDescriptionInput, accessory: boolean): string {
  if (input.includedPieces?.trim()) return input.includedPieces.trim();
  const htmlItems = input.descriptionHtml ? getWhatsIncludedItems(input.descriptionHtml) : [];
  if (htmlItems.length > 0) return htmlItems.join(', ');
  const resolved = resolveIncludedPieces(
    undefined,
    input.tags,
    input.title,
    input.descriptionHtml || input.description,
  );
  if (resolved) return resolved;

  const lower = `${input.productType || ''} ${input.title}`.toLowerCase();
  if (accessory) return 'Pieces shown in listing photos and stated in Product Details';
  if (lower.includes('saree') || lower.includes('sari')) {
    return input.hasStitchedBlouse
      ? 'Saree drape with stitched blouse (confirm exact details in options above)'
      : 'Saree drape with matching blouse piece (verify options above)';
  }
  if (lower.includes('lehenga')) {
    return 'Lehenga skirt, choli/blouse, and dupatta (verify exact state in options above)';
  }
  if (lower.includes('sharara') || lower.includes('palazzo') || lower.includes('salwar') || lower.includes('anarkali') || lower.includes('suit')) {
    return 'Kurta/top, matching bottom, and dupatta where stated in listing details';
  }
  if (lower.includes('sherwani') || lower.includes('kurta')) {
    return 'Menswear top and coordinated bottom (verify stole/jacket inclusion in listing details)';
  }
  return 'Included set pieces as stated in Product Details and listing photos';
}

function resolveStitchingStatus(input: StructuredProductDescriptionInput, accessory: boolean): string {
  if (accessory) return 'Ready to Wear — no stitching required';

  const lower = `${input.productType || ''} ${input.title} ${(input.tags || []).join(' ')}`.toLowerCase();
  const isSaree = /\bsaree\b|\bsari\b/.test(lower);

  if (input.isUnstitched) {
    return 'Unstitched (Fabric Only) — requires tailoring before wear';
  }
  if (isSaree && input.isReadyToWearSaree) {
    return 'Ready-to-Wear pre-draped saree (verify size options above)';
  }
  if (isSaree && input.hasStitchedBlouse) {
    return 'Saree drape with stitched blouse (select blouse size above)';
  }
  if (isSaree) {
    return 'Saree with unstitched blouse fabric (optional blouse stitching & pico/fall available where listed)';
  }
  if (input.isMadeToOrder) {
    return 'Custom Stitched / Made-to-Order (measurements confirmed before tailoring; 15–18 business days U.S. delivery)';
  }
  if (input.hasSemiStitchedVariant) {
    return 'Semi-Stitched & Custom Fit options available (select your preferred option above)';
  }
  if (input.hasNativeSizes || /\breadymade\b|\bready[-\s]?made\b|\bstitched\b/.test(lower)) {
    return 'Ready-to-Ship stitched standard sizes (Custom Fit available where listed)';
  }
  return 'See selected variant options above for stitching status';
}

function buildStylingSummary(
  input: StructuredProductDescriptionInput,
  occasions: string[],
  fabric: string,
  accessory: boolean,
): string {
  const safeTitle = sanitizeProductTitle(input.title) || 'This Indian ethnic ensemble';
  const occasionPhrase = formatList(occasions);
  const lower = `${input.productType || ''} ${safeTitle}`.toLowerCase();
  const fabricMention = !fabric.startsWith('See ') ? ` in ${fabric.toLowerCase()}` : '';

  if (accessory) {
    return `${safeTitle} is styled to complement Indian wedding looks across ${occasionPhrase} celebrations. Pair it with coordinated ethnic wear and review the listed set contents below before ordering.`;
  }

  if (lower.includes('lehenga')) {
    return `${safeTitle} brings effortless movement and festive presence${fabricMention}, making it an ideal choice for ${occasionPhrase} celebrations. Style it with statement jhumkas, block heels or juttis, and a softly pinned dupatta for dance-ready comfort all evening.`;
  }

  if (lower.includes('saree') || lower.includes('sari')) {
    return `${safeTitle} offers a graceful drape${fabricMention} suited to ${occasionPhrase} gatherings in the USA. Pair it with a well-fitted blouse, classic bangles, and comfortable heels for a polished occasion look from ceremony to reception.`;
  }

  if (lower.includes('sharara') || lower.includes('gharara') || lower.includes('palazzo')) {
    return `${safeTitle} pairs festive silhouette drama with all-day comfort${fabricMention}, making it a standout pick for ${occasionPhrase} events. Complete the look with chandelier earrings, embroidered juttis, and a softly draped dupatta for easy movement.`;
  }

  if (lower.includes('sherwani') || lower.includes('kurta') || lower.includes('menswear')) {
    return `${safeTitle} delivers a tailored celebratory look${fabricMention} designed for ${occasionPhrase} events. Pair it with classic mojaris and a coordinated stole or pocket square for a sharp wedding-ready finish.`;
  }

  return `${safeTitle} combines celebratory Indian styling with comfortable wearability${fabricMention} for ${occasionPhrase} occasions. Pair it with statement earrings, embroidered juttis, and the listed sizing options below for a confident fit.`;
}

export function buildStructuredProductDescription(
  input: StructuredProductDescriptionInput,
): StructuredProductDescriptionModel {
  const accessory = isAccessory(input.productType, input.title);
  const occasions = resolveOccasions(input);
  const fabric = resolveFabric(input, accessory);
  const work = resolveWork(input, accessory);
  const includedPieces = resolvePieces(input, accessory);
  const stitchingStatus = resolveStitchingStatus(input, accessory);
  const summary = buildStylingSummary(input, occasions, fabric, accessory);

  return {
    summary,
    occasions,
    bullets: [
      { label: 'Fabric', value: fabric },
      { label: 'Embroidery / Work', value: work },
      { label: 'Included Pieces', value: includedPieces },
      { label: 'Stitching Status', value: stitchingStatus },
    ],
  };
}
