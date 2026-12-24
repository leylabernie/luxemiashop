/**
 * Category banner products pinned to verified, purchasable catalog listings
 * (re-verified live on 2026-12-24: every PDP/category page renders HTTP 200
 * with Add to Bag enabled). The Shop by Category tiles no longer auto-display
 * whatever the build-time "newest" refresh selects: `applyCuratedBridalVol3Slots`
 * swaps each incoming slot for its pinned pick in this file's source of truth
 * (`latestHomepageImagery.json`), and the tiles never duplicate a hero slot.
 *
 * Snapshot entries are read null-safely: if a future refresh ever writes a
 * `null` slot, the tile falls back to the same verified pin used by
 * `HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS` instead of dereferencing null.
 */

import latestHomepageImagery from '@/data/latestHomepageImagery.json';
import { HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS } from '@/lib/selectLatestHomepageImagery.mjs';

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
const verifiedPins = HOMEPAGE_VERIFIED_CATALOG_REPLACEMENTS as unknown as Record<
  string,
  CategoryImageryEntry
>;

const entryFor = (categoryKey: string, pinKey: string): CategoryImageryEntry =>
  latestCategories[categoryKey] ?? verifiedPins[pinKey];

const lehengas = entryFor('lehengas', 'categoryLehengas');
const sarees = entryFor('sarees', 'categorySarees');
const suits = entryFor('suits', 'categorySuits');
const kids = entryFor('kids', 'categoryKids');
const menswear = entryFor('menswear', 'categoryMenswear');
const indowestern = entryFor('indowestern', 'categoryIndowestern');
const jewelry = entryFor('jewelry', 'categoryJewelry');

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
