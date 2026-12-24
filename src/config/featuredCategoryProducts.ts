/**
 * Category banner imagery for the Shop by Category tiles and category-page
 * heroes. Entries come from the build-time homepage imagery snapshot
 * (`latestHomepageImagery.json`), which `refresh-latest-homepage-imagery.cjs`
 * regenerates from the live Shopify catalog on every production build and
 * `applyCuratedBridalVol3Slots` fills dynamically — no product is hard-coded
 * here, so a retired featured product is replaced by the next live listing
 * at the next build instead of linking to a retired PDP. Tiles link to the
 * evergreen category pages (`/lehengas`, `/sarees`, ...), never to a PDP.
 *
 * Snapshot entries are read null-safely: if a future refresh ever writes a
 * `null` slot, the tile falls back to generic brand imagery instead of
 * dereferencing null.
 */

import latestHomepageImagery from '@/data/latestHomepageImagery.json';

export interface FeaturedCategoryProduct {
  category: string;
  title: string;
  handle: string;
  price: number;
  href: string;
  image: string;
  imageWebp: string;
  alt: string;
}

interface CategoryImageryEntry {
  title: string;
  handle: string;
  price: number;
  url: string;
  webpUrl: string;
  alt: string;
}

const latestCategories = latestHomepageImagery.categories as unknown as Record<
  string,
  CategoryImageryEntry | null
>;
const FALLBACK_IMAGE = '/images/social/luxemia-brand-preview-2026.jpg';

const entryFor = (categoryKey: string, categoryLabel: string): CategoryImageryEntry => {
  const snapshotEntry = latestCategories[categoryKey];
  if (snapshotEntry) return snapshotEntry;
  // Display-only generic fallback (handle is a stable list key, never linked
  // to a PDP): used only if a future catalog refresh leaves a slot empty.
  return {
    title: categoryLabel,
    handle: categoryKey,
    price: 0,
    url: FALLBACK_IMAGE,
    webpUrl: FALLBACK_IMAGE,
    alt: categoryLabel,
  };
};

const lehengas = entryFor('lehengas', 'Lehengas');
const sarees = entryFor('sarees', 'Sarees');
const suits = entryFor('suits', 'Salwar Kameez');
const kids = entryFor('kids', 'Kids');
const menswear = entryFor('menswear', 'Menswear');
const indowestern = entryFor('indowestern', 'Indo-Western');
const jewelry = entryFor('jewelry', 'Jewelry');

export const FEATURED_CATEGORY_PRODUCTS = {
  lehengas: {
    category: 'Lehengas',
    title: lehengas.title,
    handle: lehengas.handle,
    price: lehengas.price,
    href: '/lehengas',
    image: lehengas.url,
    imageWebp: lehengas.webpUrl,
    alt: lehengas.alt,
  },
  sarees: {
    category: 'Sarees',
    title: sarees.title,
    handle: sarees.handle,
    price: sarees.price,
    href: '/sarees',
    image: sarees.url,
    imageWebp: sarees.webpUrl,
    alt: sarees.alt,
  },
  suits: {
    category: 'Salwar Kameez',
    title: suits.title,
    handle: suits.handle,
    price: suits.price,
    href: '/suits',
    image: suits.url,
    imageWebp: suits.webpUrl,
    alt: suits.alt,
  },
  kids: {
    category: 'Kids',
    title: kids.title,
    handle: kids.handle,
    price: kids.price,
    href: '/kids',
    image: kids.url,
    imageWebp: kids.webpUrl,
    alt: kids.alt,
  },
  menswear: {
    category: 'Menswear',
    title: menswear.title,
    handle: menswear.handle,
    price: menswear.price,
    href: '/menswear',
    image: menswear.url,
    imageWebp: menswear.webpUrl,
    alt: menswear.alt,
  },
  indowestern: {
    category: 'Indo-Western',
    title: indowestern.title,
    handle: indowestern.handle,
    price: indowestern.price,
    href: '/indowestern',
    image: indowestern.url,
    imageWebp: indowestern.webpUrl,
    alt: indowestern.alt,
  },
  jewelry: {
    category: 'Jewelry',
    title: jewelry.title,
    handle: jewelry.handle,
    price: jewelry.price,
    href: '/jewelry',
    image: jewelry.url,
    imageWebp: jewelry.webpUrl,
    alt: jewelry.alt,
  },
} as const satisfies Record<string, FeaturedCategoryProduct>;

export const FEATURED_CATEGORY_PRODUCT_LIST = [
  FEATURED_CATEGORY_PRODUCTS.lehengas,
  FEATURED_CATEGORY_PRODUCTS.sarees,
  FEATURED_CATEGORY_PRODUCTS.suits,
  FEATURED_CATEGORY_PRODUCTS.menswear,
  FEATURED_CATEGORY_PRODUCTS.indowestern,
  FEATURED_CATEGORY_PRODUCTS.jewelry,
] as const;
