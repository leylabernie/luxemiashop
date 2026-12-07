/**
 * Category banner products pinned to verified, purchasable catalog listings
 * (re-verified live on 2026-12-06: every PDP renders HTTP 200 with Add to Bag
 * enabled). The Shop by Category tiles no longer auto-display whatever the
 * build-time "newest" refresh selects: `applyCuratedBridalVol3Slots` swaps each
 * incoming slot for its pinned pick in this file's source of truth
 * (`latestHomepageImagery.json`), and the tiles never duplicate a hero slot.
 * The previous jewelry fallback pointed at a gone handle and unverifiable
 * local asset; it is replaced by a live-verified wedding jewelry set.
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

const latestCategories = latestHomepageImagery.categories;
const latestJewelry = latestCategories.jewelry as {
  title: string;
  handle: string;
  price: number;
  url: string;
  webpUrl: string;
  alt: string;
} | null;

export const FEATURED_CATEGORY_PRODUCTS = {
  lehengas: {
    category: 'Lehengas',
    title: latestCategories.lehengas.title,
    handle: latestCategories.lehengas.handle,
    price: latestCategories.lehengas.price,
    href: '/lehengas',
    image: latestCategories.lehengas.url,
    imageWebp: latestCategories.lehengas.webpUrl,
    alt: latestCategories.lehengas.alt,
  },
  sarees: {
    category: 'Sarees',
    title: latestCategories.sarees.title,
    handle: latestCategories.sarees.handle,
    price: latestCategories.sarees.price,
    href: '/sarees',
    image: latestCategories.sarees.url,
    imageWebp: latestCategories.sarees.webpUrl,
    alt: latestCategories.sarees.alt,
  },
  suits: {
    category: 'Salwar Kameez',
    title: latestCategories.suits.title,
    handle: latestCategories.suits.handle,
    price: latestCategories.suits.price,
    href: '/suits',
    image: latestCategories.suits.url,
    imageWebp: latestCategories.suits.webpUrl,
    alt: latestCategories.suits.alt,
  },
  kids: {
    category: 'Kids',
    title: latestCategories.kids.title,
    handle: latestCategories.kids.handle,
    price: latestCategories.kids.price,
    href: '/kids',
    image: latestCategories.kids.url,
    imageWebp: latestCategories.kids.webpUrl,
    alt: latestCategories.kids.alt,
  },
  menswear: {
    category: 'Menswear',
    title: latestCategories.menswear.title,
    handle: latestCategories.menswear.handle,
    price: latestCategories.menswear.price,
    href: '/menswear',
    image: latestCategories.menswear.url,
    imageWebp: latestCategories.menswear.webpUrl,
    alt: latestCategories.menswear.alt,
  },
  indowestern: {
    category: 'Indo-Western',
    title: latestCategories.indowestern.title,
    handle: latestCategories.indowestern.handle,
    price: latestCategories.indowestern.price,
    href: '/indowestern',
    image: latestCategories.indowestern.url,
    imageWebp: latestCategories.indowestern.webpUrl,
    alt: latestCategories.indowestern.alt,
  },
  jewelry: {
    category: 'Jewelry',
    title: latestJewelry?.title || 'Green Floral Scalloped Statement Jewelry Set For Indian Weddings',
    handle: latestJewelry?.handle || 'green-scalloped-floral-statement-jewelry',
    price: latestJewelry?.price || 88.33,
    href: '/jewelry',
    image: latestJewelry?.url || 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/green-2650-statement-jewelry.png?v=1793390573&width=900',
    imageWebp: latestJewelry?.webpUrl || 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/green-2650-statement-jewelry.png?v=1793390573&width=900&format=webp',
    alt: latestJewelry?.alt || 'Green and clear scalloped floral statement jewelry set displayed together',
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
