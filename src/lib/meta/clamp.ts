const DEFAULT_BRAND = 'LuxeMia';
const TITLE_MAX_LENGTH = 59;
const DESCRIPTION_MAX_LENGTH = 154;

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/**
 * Collapse separator runs left behind after a brand mention is removed, e.g.
 * "Lookbook 2026 — | Editorial …" -> "Lookbook 2026 — Editorial …".
 */
function tidySeparators(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/([|\u2014\u2013,:-])\s*[|\u2014\u2013,:]+/g, '$1')
    .replace(/^\s*[|\u2014\u2013,:]+\s*/, '')
    .replace(/\s*[|\u2014\u2013,:]+\s*$/, '')
    .trim();
}

function truncateAtWord(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;

  const available = Math.max(1, maxLength - 1);
  const candidate = value.slice(0, available + 1);
  const lastSpace = candidate.lastIndexOf(' ');
  const truncated = (lastSpace > 0
    ? candidate.slice(0, lastSpace)
    : value.slice(0, available))
    .replace(/\s+(?:&|and|or|of|for|the|with|in|on|at|to)$/i, '')
    .replace(/[|,:;\-/]+$/, '');

  return `${truncated.trimEnd()}…`;
}

/**
 * Keep document and social titles within a predictable search-result length.
 * The brand is normalized to a suffix so high-intent keywords stay first.
 */
export function clampTitle(
  raw: string,
  brand = DEFAULT_BRAND,
  maxLength = TITLE_MAX_LENGTH,
): string {
  const cleaned = normalizeWhitespace(raw);
  const escapedBrand = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Product titles arrive as "... | LuxeMia USA" (see ProductDetail.tsx).
  // The plain brand regex does not match that suffix, so without stripping
  // the geographic qualifier the brand was appended a second time:
  // "Purple Palazzo Set | LuxeMia USA | LuxeMia".
  const geoSuffix = brand === DEFAULT_BRAND ? '(?:\\s+USA)?' : '';
  // Preserve the public domain as a brand suffix on the homepage.
  const domainSuffix = brand === DEFAULT_BRAND ? '(?:\\.shop)?' : '';
  const brandAtStart = new RegExp(`^${escapedBrand}${domainSuffix}${geoSuffix}\\s*(?:[|\u2014\u2013:\\-]\\s*)?`, 'i');
  const brandAtEnd = new RegExp(`\\s*(?:[|\u2014\u2013:\\-]\\s*)?(${escapedBrand}${domainSuffix})${geoSuffix}$`, 'i');
  const brandCasing = cleaned.match(brandAtEnd)?.[1] || brand;
  const withoutBrand = cleaned
    .replace(brandAtStart, '')
    .replace(brandAtEnd, '')
    .trim();

  if (!withoutBrand) return brand.slice(0, maxLength);

  // A brand mention can also appear mid-title ("Lookbook 2026 — LuxeMia | …").
  // Left in place it survived truncation and produced SERP titles such as
  // "Lookbook 2026 — LuxeMia | Editorial Indian… | LuxeMia". Remove it before
  // the brand is appended so every emitted title names the brand exactly once.
  const interiorBrand = new RegExp(`\\s*[|\u2014\u2013:,-]?\\s*${escapedBrand}${domainSuffix}${geoSuffix}\\b`, 'gi');
  const core = withoutBrand.replace(interiorBrand, ' ');
  const deduped = tidySeparators(core) || withoutBrand;

  const suffix = ` | ${brandCasing}`;
  const title = `${deduped}${suffix}`;
  if (title.length <= maxLength) return title;

  const coreMaxLength = Math.max(1, maxLength - suffix.length);
  return `${truncateAtWord(deduped, coreMaxLength)}${suffix}`;
}

/** Clamp a meta description on a word boundary without altering its meaning. */
export function clampDescription(
  raw: string,
  maxLength = DESCRIPTION_MAX_LENGTH,
): string {
  const cleaned = normalizeWhitespace(raw).replace(/[.…]+$/, '').trim();
  if (cleaned.length < maxLength) return /[!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
  const endings = [...cleaned.matchAll(/[.!?](?=\s|$)/g)]
    .map((match) => match.index + 1)
    .filter((end) => end >= 60 && end <= maxLength
      && !/\b(?:U\.S|U\.K|No)\.$/.test(cleaned.slice(0, end)));
  if (endings.length) return cleaned.slice(0, endings[endings.length - 1]);
  return truncateAtWord(cleaned, maxLength).replace(/…$/, '.');
}
