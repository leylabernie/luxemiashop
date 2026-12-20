import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { FEATURED_CATEGORY_PRODUCTS } from '@/config/featuredCategoryProducts';
import {
  useLatestHomepageImagery,
  type CategorySlotId,
} from '@/hooks/useLatestHomepageImagery';
import { canPromoteCollection } from '@/lib/collectionPromotion';

interface CategoryTile {
  slot: CategorySlotId;
  name: string;
  subtitle: string;
  href: string;
  fallbackImage: string;
  fallbackWebp: string;
  fallbackAlt: string;
}

const ALL_CATEGORIES: readonly CategoryTile[] = [
  {
    slot: 'sarees',
    name: 'Sarees',
    subtitle: 'Banarasi, Silk & Drapes',
    href: '/sarees',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.sarees.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.sarees.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.sarees.alt,
  },
  {
    slot: 'lehengas',
    name: 'Lehengas',
    subtitle: 'Bridal, Wedding & Festive',
    href: '/lehengas',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.lehengas.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.lehengas.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.lehengas.alt,
  },
  {
    slot: 'suits',
    name: 'Salwar Suits',
    subtitle: 'Anarkali, Sharara & Palazzo',
    href: '/suits',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.suits.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.suits.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.suits.alt,
  },
  {
    slot: 'indowestern',
    name: 'Indo-Western',
    subtitle: 'Contemporary Fusion',
    href: '/indowestern',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.indowestern.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.indowestern.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.indowestern.alt,
  },
  {
    slot: 'menswear',
    name: 'Menswear',
    subtitle: 'Kurtas, Jackets & Sherwanis',
    href: '/menswear',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.menswear.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.menswear.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.menswear.alt,
  },
  {
    slot: 'kids',
    name: 'Kids',
    subtitle: 'Festive Kurta & Ethnic Sets',
    href: '/kids',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.kids.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.kids.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.kids.alt,
  },
  {
    slot: 'jewelry',
    name: 'Jewelry',
    subtitle: 'Bridal & Festive Sets',
    href: '/jewelry',
    fallbackImage: FEATURED_CATEGORY_PRODUCTS.jewelry.image,
    fallbackWebp: FEATURED_CATEGORY_PRODUCTS.jewelry.imageWebp,
    fallbackAlt: FEATURED_CATEGORY_PRODUCTS.jewelry.alt,
  },
];

const CategoryShowcase = () => {
  const latestImagery = useLatestHomepageImagery();
  const categories = ALL_CATEGORIES.filter((cat) => canPromoteCollection(cat.href));

  return (
    <section aria-labelledby="shop-by-category-heading" className="border-b border-[#eaded6] bg-[#fcf8f4] py-10 sm:py-14 lg:py-16">
      <div className="container mx-auto max-w-7xl px-4 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-link">
              Curated Departments
            </p>
            <h2 id="shop-by-category-heading" className="mt-1 font-serif text-2xl text-[#291f20] sm:text-3xl lg:text-4xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/collections"
            className="group inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-link underline underline-offset-4 hover:text-link/80"
          >
            All Collections
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Single-appearance category row: swipeable strip on mobile, single row on desktop */}
        <div className="-mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 scrollbar-hide sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-7 lg:gap-5">
          {categories.map((category) => {
            const localBannerOverride = ({
              menswear: '/images/banners/black-suiting-blend-floral-indo-western-sherwani.jpg',
              suits: '/images/banners/peach-silk-blend-sequins-salwar-suit.jpg',
            } as Partial<Record<CategorySlotId, string>>)[category.slot];
            const bannerOverride = ({
              sarees: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/saffron-mustard-red-blouse-soft-silk-blend-saree-full.jpg?v=1797727257',
              lehengas: 'https://cdn.shopify.com/s/files/1/0746/4707/7035/files/hot-pink-georgette-jacket-lehenga-front.jpg?v=1797727247',
            } as Partial<Record<CategorySlotId, string>>)[category.slot];
            const bannerAltOverride = ({
              sarees: 'Saffron Mustard Red Blouse Soft Silk Blend Embroidered Saree',
              lehengas: 'Hot Pink Georgette & Crepe Silk Blend Embroidered Jacket-Style Shrug Lehenga Set',
              menswear: 'Floral Indo-Western Sherwani in Black Suiting Blend for Reception',
              suits: 'Sequins Work Salwar Suit in Peach Silk Blend for Eid & Weddings',
            } as Partial<Record<CategorySlotId, string>>)[category.slot];
            const live = latestImagery.categories[category.slot];
            const imageSrc = localBannerOverride
              ? localBannerOverride
              : bannerOverride
                ? `${bannerOverride}&width=480`
                : (live?.url || category.fallbackImage);
            const imageWebp = localBannerOverride
              ? undefined
              : bannerOverride
                ? `${bannerOverride}&width=360&format=webp 360w, ${bannerOverride}&width=480&format=webp 480w, ${bannerOverride}&width=720&format=webp 720w`
                : (live?.webpUrl || category.fallbackWebp);
            const imageAlt = (localBannerOverride || bannerOverride)
              ? (bannerAltOverride || category.fallbackAlt)
              : (live?.alt || category.fallbackAlt);
            return (
              <Link
                key={category.href}
                to={category.href}
                aria-label={`Shop ${category.name} — ${category.subtitle}`}
                className="group w-[42vw] max-w-[210px] shrink-0 snap-start sm:w-auto sm:max-w-none"
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-sm border border-[#e6d7cf] bg-[#efe6df] shadow-sm transition-shadow duration-300 group-hover:shadow-md">
                  <picture>
                    {imageWebp ? (
                      <source
                        srcSet={imageWebp}
                        sizes={bannerOverride ? "(max-width: 639px) 42vw, (max-width: 1023px) 33vw, 200px" : undefined}
                        type="image/webp"
                      />
                    ) : null}
                    <img
                      src={imageSrc}
                      alt={imageAlt}
                      width={360}
                      height={480}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </picture>
                </div>
                <div className="mt-2.5 text-center">
                  <h3 className="font-serif text-base font-medium text-[#291f20] transition-colors group-hover:text-link sm:text-lg">
                    {category.name}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#756664] line-clamp-1">
                    {category.subtitle}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default CategoryShowcase;
