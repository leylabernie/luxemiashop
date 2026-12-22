import { isConventionalProductSizeValue } from './productOptionNames.ts';

export interface VariantOptionLike {
  name: string;
  value: string;
}

export interface ProductVariantLike {
  availableForSale?: boolean;
  selectedOptions: VariantOptionLike[];
}

const INCLUDED_PIECE_PREFIXES = [
  'included:',
  'included pieces:',
  'pieces:',
  'set includes:',
  'package includes:',
];

export function selectedOptionsFromVariant(
  variant: ProductVariantLike,
): Record<string, string> {
  return Object.fromEntries(
    variant.selectedOptions.map((option) => [option.name, option.value]),
  );
}

/** Preserve an explicit catalog bullet list as text, never infer missing pieces. */
export function getWhatsIncludedItems(html: string): string[] {
  const lists: string[][] = [];
  const decode = (value: string) => value.replace(/&amp;/gi, '&').replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&apos;|&#39;|&#x27;/gi, "'").replace(/&rsquo;|&#8217;/gi, '’')
    .replace(/&quot;/gi, '"').replace(/\s+/g, ' ').trim();
  for (const match of html.matchAll(/<h([1-6])\b[^>]*>\s*What(?:'|’|&#39;|&apos;)s included\s*:?\s*<\/h\1\s*>\s*<(ul|ol)\b[^>]*>([\s\S]*?)<\/\2\s*>/gi)) {
    const body = match[3];
    const items = [...body.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)];
    if (!items.length || items.length > 12 || body.replace(/<li\b[^>]*>[\s\S]*?<\/li\s*>/gi, '').trim()) return [];
    const text = items.map(item => decode(item[1].replace(/<[^>]*>/g, ' ')));
    if (items.some(item => /<\/?(?!strong\b|b\b|em\b|i\b|span\b|br\b)[a-z]/i.test(item[1]))
      || text.some(item => !item || item.length > 200 || /&(?:#\w+|\w+);/.test(item))) return [];
    lists.push(text);
  }
  if (!lists.length || lists.some(list => JSON.stringify(list) !== JSON.stringify(lists[0]))) return [];
  return [...new Set(lists[0])];
}

const INCLUDED_PIECES_FIELD_BOUNDARY = /\s+(?:occasion|fabric|material|work|embroidery|embellishment|detailing(?:\s+and\s+color)?|color|care|construction|size and fit|stitching and fit|sizing|shipping|returns?|faq)\s*:/i;
const INCLUDED_PIECES_GARMENT = /\b(?:blouse|choli|lehenga|skirt|dupatta|saree|top|kurta|kurti|kameez|pants?|palazzo|sharara|gharara|jacket|vest|tunic|necklace|earrings?|bangles?)\b/i;

/**
 * Read a labeled value that spans lines or contiguous list items, e.g.
 * `<p>Set Includes: Blouse<br>Skirt<br>Dupatta</p>` or a labeled first
 * `<li>` followed by unlabeled item `<li>`s. Block sentinels must never
 * truncate such values to their first line. Returns `null` when distinct
 * labeled blocks disagree, so no arbitrary first match is ever returned.
 */
function includedPiecesFromLabeledBlocks(html: string): string | undefined | null {
  const plain = (value: string) => value
    .replace(/<br\b[^>]*>/gi, ', ')
    .replace(/<[^>]*>/g, ' ')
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
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .replace(/\s+,/g, ',')
    .trim();
  const cleanPart = (value: string) => {
    // Stop at the first sentence boundary: an unrelated sentence in the
    // same paragraph ("Blouse. Dry clean only.") is not a piece. Decimal
    // points such as "1.20 m" are not sentence endings and are preserved.
    const sentenceEnd = value.search(/[.!?](?=\s|$)/);
    const firstSentence = sentenceEnd >= 0 ? value.slice(0, sentenceEnd) : value;
    return firstSentence
      .split(INCLUDED_PIECES_FIELD_BOUNDARY)[0]
      .replace(/^[\s,;:]+/, '')
      .replace(/[\s,;.]+$/, '')
      .trim();
  };
  // A genuine continuation item is a short component noun phrase. Anything
  // else — a labeled field, a descriptive sentence, service/care copy —
  // ends the list instead of being appended as a piece.
  const isComponentContinuation = (rawText: string) => {
    if (/[.!?]\s+\S/.test(rawText)) return false;
    const part = cleanPart(rawText);
    if (!part || part.length > 120 || part.split(/\s+/).length > 6) return false;
    if (/\b(?:available|optional|may|might|can|could|not|without|unless|except|separately|exclud\w*|styling|shown|service|fee|price|charge|shipping|delivery|dry clean|care label)\b/i.test(part)) return false;
    if (/^(?:the|this|these|those|it)\b/i.test(part)) return false;
    const labelMatch = part.match(/^([A-Za-z][A-Za-z &/-]{0,40}):\s*(.*)$/);
    if (labelMatch && !INCLUDED_PIECES_GARMENT.test(labelMatch[1])) return false;
    return INCLUDED_PIECES_GARMENT.test(part);
  };
  const finalize = (raw: string) => {
    const value = cleanPart(raw);
    if (!value || value.length > 600) return undefined;
    if (/\$|\b(?:price|fee|charge|service|shipping|delivery|refund|tier)\b/i.test(value)) return undefined;
    if (!INCLUDED_PIECES_GARMENT.test(value)) return undefined;
    return value;
  };

  // Leaf blocks only, scanned by opening tag so leaves nested inside
  // containers are still found: a single regex pass would consume a whole
  // container (e.g. a div wrapping several paragraphs) as one match and
  // discard its leaves. Containers whose inner HTML holds nested blocks
  // are skipped; their leaves are matched on their own, preserving block
  // boundaries instead of flattening following fields into the value.
  interface LeafBlock { tag: string; inner: string; index: number; end: number }
  const blocks: LeafBlock[] = [];
  for (const open of html.matchAll(/<(li|p|div|tr|td|th)\b[^>]*>/gi)) {
    const tag = open[1].toLowerCase();
    const contentStart = open.index + open[0].length;
    const rest = html.slice(contentStart);
    const close = rest.match(new RegExp(`</${tag}\\s*>`, 'i'));
    if (!close || close.index === undefined) continue;
    const inner = rest.slice(0, close.index);
    if (/<\/?(?:p|li|div|tr|td|th|h[1-6]|ul|ol|table|section|article)\b/i.test(inner)) continue;
    blocks.push({ tag, inner, index: open.index, end: contentStart + close.index + close[0].length });
  }
  const candidates: string[] = [];
  blocks.forEach((block, index) => {
    const labelMatch = plain(block.inner).match(/^(?:set includes|included pieces|package includes|includes|included)\s*:\s*(.*)$/i);
    if (!labelMatch) return;
    const parts: string[] = [];
    const firstPart = cleanPart(labelMatch[1]);
    if (firstPart) parts.push(firstPart);

    // Continuations: immediately following sibling leaf blocks (the next
    // items of a list, or the next paragraphs wrapped with this one in a
    // container) that hold component-only phrases. Any intervening markup
    // or heading ends the run, as do labeled fields and descriptive copy.
    let previousEnd = block.end;
    for (let nextIndex = index + 1; nextIndex < blocks.length; nextIndex += 1) {
      const next = blocks[nextIndex];
      if (next.tag !== 'li' && next.tag !== 'p' && next.tag !== 'td' && next.tag !== 'th') break;
      if (html.slice(previousEnd, next.index).trim() !== '') break;
      const nextText = plain(next.inner);
      if (/^(?:occasion|fabric|material|work|embroidery|embellishment|detailing(?:\s+and\s+color)?|color|care|construction|size and fit|stitching and fit|sizing|shipping|returns?|faq|set includes|included pieces|package includes|includes|included)\s*:/i.test(nextText)) break;
      // Any other labeled field (e.g. "Color choices:") also ends the
      // list, as does descriptive copy that is not a component phrase.
      const nextLabel = nextText.match(/^([A-Za-z][A-Za-z &/-]{0,40}):\s*(.*)$/);
      if (nextLabel && !INCLUDED_PIECES_GARMENT.test(nextLabel[1])) break;
      if (!isComponentContinuation(nextText)) break;
      const part = cleanPart(nextText);
      if (part) parts.push(part);
      previousEnd = next.end;
    }

    const candidate = finalize(parts.join(', '));
    if (candidate) candidates.push(candidate);
  });

  if (!candidates.length) return undefined;
  return new Set(candidates).size === 1 ? candidates[0] : null;
}

/** Read only explicitly labeled catalog sections; never complete a set from its title. */
function includedPiecesFromHeadedDescription(html: string): string | undefined {
  const plain = (value: string) => value.replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/gi, '&').replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&apos;|&#39;|&#x27;/gi, "'").replace(/&rsquo;|&#8217;/gi, '’')
    .replace(/\s+/g, ' ').trim();
  const contents: string[] = [];
  for (const section of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>([\s\S]*?)(?=<h[1-6]\b|$)/gi)) {
    if (!/^(?:included pieces|set includes|set components|what['’]s included)\s*:?$/i.test(plain(section[2]))) continue;
    const body = section[3];
    // Unsupported structures, conditional availability, exclusions and service/price
    // copy are not evidence of included garments. Keep this fallback conservative.
    if (/<\/?(?!p\b|ul\b|ol\b|li\b|br\b|strong\b|b\b|em\b|i\b|span\b)[a-z]/i.test(body)) return undefined;
    const text = plain(body.replace(/<\/\s*(?:li|p)\s*>\s*(?=<(?:li|p)\b)/gi, '; '));
    if (!text || text.length > 600 || /&(?:#\w+|\w+);/.test(text)
      || /\b(?:available|optional|may|might|can|could|not|without|unless|except|separately|exclud\w*|styling|shown|service|fee|price|charge|shipping|delivery)\b|[$€£]/i.test(text)
      || !/\b(?:saree|blouse|lehenga|choli|dupatta|kurta|kameez|palazzo|sharara|gharara|pants|bottoms?|shirt|mundu|gown)\b/i.test(text)) return undefined;
    contents.push(text);
  }
  // Conflicting sections need catalog review rather than an arbitrary first match.
  return contents.length && new Set(contents).size === 1 ? contents[0] : undefined;
}

/** Narrow prose fallback: quote named components, never complete a partial list. */
function includedPiecesFromExplicitProse(html: string): string | undefined {
  const plain = (value: string) => value.replace(/<[^>]*>/g, ' ').replace(/&amp;/gi, '&')
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/\s+/g, ' ').trim();
  if (/<(?:script|style|iframe)\b/i.test(html)) return undefined;
  const listing = plain(html);
  // One exact affirmative packing statement contains an explicit exclusion.
  // Do not generalize "available with" or remove the no-dupatta qualification.
  if (/\b(?:subject to availability|(?:dupatta|blouse|skirt|top|palazzo|bottoms?|gown|jacket)\s+(?:may|might|could|can)\b)/i.test(listing)) return undefined;
  const twoPiece = /(?:^|>)\s*Available as a two-piece set: skirt and blouse \(no dupatta\)\s*(?:<|$)/i.test(html);
  if (twoPiece && /\b(?:(?:set includes|included pieces|package includes|what['’]s included)\s*:|dupatta (?:is )?included\b)/i.test(listing)) return undefined;
  if (twoPiece && !/\b(?:separately|optional|exclud\w*|not included|does not include|without)\b/i.test(listing)) {
    return 'Skirt and blouse (no dupatta)';
  }
  if (/\b(?:available with|optional|separately|exclud\w*|not included|does not include|without)\b/i.test(listing)) return undefined;
  const unsafe = /\b(?:available|optional|may|might|can|could|not|without|unless|except|separately|exclud\w*|styling|shown|pair(?:ed)?|service|fee|price|charge|shipping|delivery)\b|[$€£]/i;
  const garment = /\b(?:saree|blouse|choli|lehenga|skirt|dupatta|top|kurti|kurta|kameez|palazzo|sharara|bottoms?|gown|jacket)\b/i;
  const inline = [...html.matchAll(/<p\b[^>]*>\s*<(?:strong|b)\b[^>]*>\s*What['’]s included:\s*<\/(?:strong|b)>\s*([\s\S]*?)<\/p>/gi)]
    .map(match => plain(match[1]).replace(/\.$/, ''));
  if (inline.length) return new Set(inline).size === 1 && inline[0].length <= 300
    && garment.test(inline[0]) && !unsafe.test(inline[0]) ? inline[0] : undefined;
  const opening = listing.match(/^([^.!?]{1,600})\./)?.[1];
  if (!opening || unsafe.test(opening)) return undefined;
  // Exact gown + dupatta phrasing preserves attached cancan as attached, not another piece.
  if (/^[a-z -]*anarkali gown with (?:[a-z -]*dupatta|attached cancan, [a-z -]*dupatta)$/i.test(opening)) return opening;
  const list = opening.match(/^[a-z0-9 -]*(?:suit|set):\s*(.+)$/i)?.[1]
    ?? opening.match(/^[a-z -]*(?:suit|three-piece outfit) with\s+(.+)$/i)?.[1];
  if (!list) return undefined;
  const parts = list.split(list.includes(';') ? /;\s*/ : (list.match(/,/g)?.length ?? 0) >= 2 ? /,\s*/ : /,\s*|\s+and\s+/).map(part => part.replace(/^and\s+/i, '').trim());
  const count = /\b(?:3-piece|three-piece)\b/i.test(opening) || /^.+?\.\s*3 pieces\./i.test(listing) ? 3
    : /^.+?\.\s*2 pieces(?:\.| \(no dupatta listed\))/i.test(listing) ? 2 : undefined;
  // A named Anarkali top/bottom/dupatta list is explicit even without a count.
  const explicitAnarkali = /anarkali suit:/i.test(opening) && parts.length === 3;
  if ((!count && !explicitAnarkali) || parts.length !== (count ?? 3)
    || parts.some(part => !garment.test(part) || /\btop (?:hem|border)\b/i.test(part))) return undefined;
  return list + (/^.+?\.\s*2 pieces \(no dupatta listed\)/i.test(listing) ? ' (no dupatta listed)' : '');
}

/**
 * Resolves an option click to a real, available Shopify variant. If the
 * shopper's current combination does not exist, the closest variant that
 * contains the clicked value wins. This keeps linked options such as
 * `Custom / Custom Stitching` together instead of producing an impossible
 * selection.
 */
export function resolveAvailableVariantForOption<T extends ProductVariantLike>(
  variants: T[],
  currentSelections: Record<string, string>,
  optionName: string,
  optionValue: string,
): T | null {
  const candidates = variants.filter((variant) =>
    variant.availableForSale !== false
    && variant.selectedOptions.some(
      (option) => option.name === optionName && option.value === optionValue,
    ),
  );

  let bestCandidate: T | null = null;
  let bestScore = -1;

  for (const candidate of candidates) {
    const score = candidate.selectedOptions.reduce((matches, option) => {
      if (option.name === optionName) return matches;
      return matches + (currentSelections[option.name] === option.value ? 1 : 0);
    }, 0);

    if (score > bestScore) {
      bestCandidate = candidate;
      bestScore = score;
    }
  }

  return bestCandidate;
}

export function isVariantOptionValueAvailable(
  variants: ProductVariantLike[],
  optionName: string,
  optionValue: string,
): boolean {
  return variants.some((variant) =>
    variant.availableForSale !== false
    && variant.selectedOptions.some(
      (option) => option.name === optionName && option.value === optionValue,
    ),
  );
}

/** Standard and semi-stitched selections are fixed catalog choices, not a
 * request for a second measurement. Custom or explicitly stitched choices
 * may still require a measurement when no native Shopify size supplies it. */
export function selectionRequiresSeparateMeasurements(
  optionName: string,
  optionValue: string,
): boolean {
  const normalizedName = optionName.trim().toLowerCase();
  const normalizedValue = optionValue.trim().toLowerCase();

  // Imported products sometimes put native S–6XL or numeric sizes under an
  // option named "Stitching". The value is still a complete Shopify size,
  // not a request for another measurement or tailoring workflow.
  if (isConventionalProductSizeValue(normalizedValue)) return false;

  const isTailoringSelection = normalizedName.includes('stitch')
    || normalizedName.includes('tailor')
    || normalizedValue.includes('stitch')
    || normalizedValue.includes('made to measure')
    || normalizedValue.includes('made-to-measure');

  if (!isTailoringSelection) return false;

  // Custom intent always wins even when a supplier label also contains a
  // fixed-choice word such as "Standard".
  if (/\b(?:custom|bespoke|made[-\s]+to[-\s]+measure)\b/.test(normalizedValue)) {
    return true;
  }

  if (/\b(?:semi[-\s]?stitched|unstitched)\b/.test(normalizedValue)) return false;

  return ![
    /^standard(?:\s+(?:size|stitching))?$/,
    /^none$/,
    /^no\s+stitching$/,
    /^not\s+required$/,
  ].some((pattern) => pattern.test(normalizedValue));
}

export function inferIncludedPiecesFromTitle(
  productTitle = '',
  tags: string[] = [],
): string | undefined {
  const title = productTitle.replace(/\s+/g, ' ').trim();
  if (!title) return undefined;

  const normalizedTags = tags.map((tag) => tag.trim().toLowerCase());
  const hasThreePieceEvidence = /\b(?:three|3)[-\s]?piece\b/i.test(title)
    || normalizedTags.some((tag) => /^(?:three|3)[-\s]?piece(?:\s+suit|\s+set)?$/.test(tag));
  const hasDupatta = /\bwith\b[^|,;]{0,48}\bdupatta\b/i.test(title);

  // Only infer components when the title, or an explicit three-piece tag for
  // an imported suit set, names the garments. Product type alone is never
  // enough evidence.
  if (hasThreePieceEvidence && hasDupatta && /\bpalazzo\b/i.test(title)) {
    return 'Tunic, palazzo pants, and dupatta';
  }
  if (hasThreePieceEvidence && hasDupatta && /\bsharara\b/i.test(title)) {
    return 'Tunic, sharara pants, and dupatta';
  }
  if (hasThreePieceEvidence && hasDupatta && /\bgharara\b/i.test(title)) {
    return 'Tunic, gharara pants, and dupatta';
  }
  if (hasDupatta && /\bsalwar\s+kameez\b/i.test(title)) {
    return 'Kameez, salwar pants, and dupatta';
  }
  if (hasThreePieceEvidence && hasDupatta && /\b(?:salwar\s+)?suit\b/i.test(title)) {
    return 'Tunic, pants, and dupatta';
  }
  if (hasDupatta && /\blehenga\s+choli\b/i.test(title)) {
    return 'Lehenga, choli, and dupatta';
  }
  if (hasDupatta && /\blehenga\b/i.test(title)) {
    return 'Lehenga and dupatta';
  }
  if (/\bsaree\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bblouse\s+(?:piece|fabric|material)\b/i.test(title)) {
    return 'Saree and blouse fabric';
  }
  if (/\bsherwani\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bstole\b/i.test(title)) {
    return 'Sherwani and stole';
  }
  if (/\bkurta\s+(?:pajama|pyjama)\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bvest\b/i.test(title)) {
    return 'Kurta, pajama pants, and vest';
  }
  if (/\bkurta\s+(?:pajama|pyjama)\b/i.test(title) && /\bwith\b[^|,;]{0,48}\bjacket\b/i.test(title)) {
    return 'Kurta, pajama pants, and jacket';
  }

  return undefined;
}

/** Recognize only complete, explicitly enumerated Anarkali sets in listing prose. */
function includedAnarkaliPiecesFromDescription(listing: string): string | undefined {
  // Restrict this fallback to the opening statement followed by an explicit
  // three-piece count. Do not turn styling/availability suggestions into contents.
  if (/\b(?:does not include|not included|exclud(?:e|es|ed|ing)|without|separately|optional)\b/i.test(listing)) {
    return undefined;
  }
  const opening = listing.trim().match(/^([^.!?]{1,240})\.\s*3 pieces\./i)?.[1];
  if (!opening || /\b(?:available|optional|separately|not|without|may|can|could|style|styling|pair|paired)\b/i.test(opening)) {
    return undefined;
  }

  const enumerated = opening.match(/^[a-z -]*anarkali suit set:\s*(.+)$/i)?.[1];
  if (enumerated) {
    const pieces = enumerated.split(',').map((piece) => piece.trim());
    if (pieces.length === 3
      && /^[a-z -]*anarkali top$/i.test(pieces[0])
      && /^[a-z -]*palazzo$/i.test(pieces[1])
      && /^[a-z -]*dupatta(?: with [a-z -]*border)?$/i.test(pieces[2])) {
      return pieces.join(', ');
    }
  }
  if (/^[a-z -]*anarkali gown set with palazzo and dupatta$/i.test(opening)) {
    return 'Anarkali gown, palazzo, and dupatta';
  }
  return undefined;
}

/**
 * Uses only listing-backed set contents: normalized metadata first, then one
 * exact included-pieces tag, explicit description contents, then conservative title/tag evidence.
 * Product type alone is never used to invent set contents.
 */
export function resolveIncludedPieces(
  metadataIncludedComponents: string[] | null | undefined,
  tags: string[] = [],
  productTitle = '',
  productDescription = '',
): string | undefined {
  const metadataComponents = (metadataIncludedComponents ?? [])
    .map((component) => component.trim())
    .filter(Boolean);
  if (metadataComponents.length > 0) {
    return [...new Set(metadataComponents)].join(', ');
  }

  const includedPiecesTag = tags.find((tag) =>
    INCLUDED_PIECE_PREFIXES.some((prefix) =>
      tag.trim().toLowerCase().startsWith(prefix),
    ),
  );
  if (includedPiecesTag) {
    const trimmedTag = includedPiecesTag.trim();
    const matchedPrefix = INCLUDED_PIECE_PREFIXES.find((prefix) =>
      trimmedTag.toLowerCase().startsWith(prefix),
    );
    const includedPieces = matchedPrefix
      ? trimmedTag.slice(matchedPrefix.length).trim()
      : '';
    if (includedPieces) return includedPieces;
  }

  // A labeled value spanning `<br>` lines or contiguous list items is read
  // whole first; the sentinel flattening below would otherwise stop at the
  // first line break. Conflicting labeled blocks abort instead of guessing.
  const labeledBlockPieces = includedPiecesFromLabeledBlocks(productDescription);
  if (labeledBlockPieces === null) return undefined;
  if (labeledBlockPieces) return labeledBlockPieces;

  // Preserve HTML block boundaries with a sentinel before flattening, and
  // decode entities once: list items such as
  // `<li><strong>Set Includes:</strong> ... shrug</li><li><strong>Detailing
  // and Color:</strong> ...</li>` must end the included-pieces value at the
  // item boundary, not truncate it at the word "Color" mid-label.
  const listing = productDescription
    .replace(/<\/(?:li|p|h[1-6]|tr|div|ul|ol)\s*>/gi, ' \uE000 ')
    .replace(/<br\b[^>]*>/gi, ' \uE000 ')
    .replace(/<[^>]*>/g, ' ')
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
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ');
  const explicitMatch = listing.match(/\b(?:set includes|included pieces|package includes)\s*:\s*(.{1,180}?)(?=\uE000|\s+(?:occasion|fabric|material|work|detailing(?:\s+and\s+color)?|color|care|sizing|shipping|returns?|faq)\s*:|[.!?]|$)/i)?.[1];
  // A capture starting at a block sentinel (e.g. `<h3>Included Pieces:</h3>`
  // followed by a list) is only the first item of a spanning value. Reject
  // it here so the headed-section parser below can return the whole list,
  // and never let a sentinel leak into returned text.
  const explicit = explicitMatch && !/^[\s\uE000]*\uE000/.test(explicitMatch)
    ? explicitMatch.replace(/\uE000+/g, ' ').replace(/[\s\uE000]+$/, '').trim()
    : undefined;
  if (explicit
    && !/\$|\b(?:price|fee|charge|service|shipping|delivery|refund|tier)\b/i.test(explicit)
    && /\b(?:blouse|choli|lehenga|skirt|dupatta|saree|top|kurta|kameez|pants?|palazzo|sharara|gharara|jacket|vest|tunic|necklace|earrings?|bangles?)\b/i.test(explicit)) {
    return explicit;
  }
  // The prose fallback expects ordinary sentence punctuation; block
  // sentinels (e.g. before "3 pieces.") must not break its patterns.
  const descriptionPieces = includedAnarkaliPiecesFromDescription(
    listing.replace(/\uE000/g, ' ').replace(/\s+/g, ' '),
  );
  if (descriptionPieces) return descriptionPieces;
  // Preserve existing title-backed summaries and the build normalizer's tail anchor.
  if (!inferIncludedPiecesFromTitle(productTitle, tags)) {
    const headedPieces = includedPiecesFromHeadedDescription(productDescription);
    if (headedPieces) return headedPieces;
    const prosePieces = includedPiecesFromExplicitProse(productDescription);
    if (prosePieces) return prosePieces;
  }
  return inferIncludedPiecesFromTitle(productTitle, tags);
}
