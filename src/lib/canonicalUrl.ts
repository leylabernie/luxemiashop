const CANONICAL_ORIGIN = 'https://luxemia.shop';

/** One canonical for server HTML and Helmet, independent of host or variant. */
export function getCanonicalUrl(pathOrUrl: string): string {
  const { pathname } = new URL(pathOrUrl, `${CANONICAL_ORIGIN}/`);
  const path = pathname.replace(/\/+$/, '') || '/';
  return `${CANONICAL_ORIGIN}${path}`;
}
