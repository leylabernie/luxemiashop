import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import SEOHead from '@/components/seo/SEOHead';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useShopifyProducts } from '@/hooks/useShopifyProducts';
import ProductCard from '@/components/ui/ProductCard';
import { sortProducts } from '@/lib/productFilters';
import ImageCategoryHero from '@/components/collections/ImageCategoryHero';
import { FEATURED_CATEGORY_PRODUCTS } from '@/config/featuredCategoryProducts';
import { getIndexableRouteSeo } from '@/config/seoArchitecture';
import indowesternGuide from '@/config/indowesternBuyingGuide.json';
import { RETURN_POLICY_FAQ_ANSWER } from '@/lib/returnPolicyCopy';

const indowesternSeo = getIndexableRouteSeo('/indowestern');

const indowesternFaqs = [
  {
    question: 'What is included with an Indo-Western product?',
    answer: 'Included pieces vary by design. Review the individual product title and description for the exact garments or accessories included.',
  },
  {
    question: 'How do I choose a size?',
    answer: 'Use the size options and measurements shown on the individual product page. Contact our U.S.-based support before ordering if you need help comparing the listing to your measurements.',
  },
  {
    question: 'Do you ship Indo-Western outfits in the United States?',
    answer: 'LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
  },
  {
    question: 'Which fabrics and embellishments are available?',
    answer: 'Fabrics, colors, and decorative work differ by product. The individual listing is the source of truth for the exact material and details of each available style.',
  },
  {
    question: 'Can I return an Indo-Western outfit?',
    answer: RETURN_POLICY_FAQ_ANSWER,
  },
];

const sortOptions = [
  { label: 'Featured', value: 'featured' },
  { label: 'Newest First', value: 'newest' },
  { label: 'Price: Low to High', value: 'price-asc' },
  { label: 'Price: High to Low', value: 'price-desc' },
];

const Indowestern = () => {
  const { products, isLoading } = useShopifyProducts('indowestern');
  const [sortBy, setSortBy] = useState('newest');

  const sortedProducts = useMemo(() => sortProducts(products, sortBy), [products, sortBy]);

  const currentSort = sortOptions.find(o => o.value === sortBy)?.label || 'Featured';

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={indowesternSeo.title}
        description={indowesternSeo.description}
        canonical="https://luxemia.shop/indowestern"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Indo-Western', url: '/indowestern' },
        ]}
        faqs={indowesternFaqs}
      />
      <Header />
      <main className="pt-[88px] lg:pt-[130px]">
        {/* Hero Banner */}
        <ImageCategoryHero
          image={FEATURED_CATEGORY_PRODUCTS.indowestern.image}
          imageWebp={FEATURED_CATEGORY_PRODUCTS.indowestern.imageWebp}
          alt={FEATURED_CATEGORY_PRODUCTS.indowestern.alt}
          eyebrow="Fusion Fashion"
          title={indowesternSeo.h1}
          description="Browse the Indo-Western and fusion styles currently available. Each listing shows the exact design, included pieces, size options, price, and availability."
        />

        {/* Short orientation line — the full buying guide sits below the grid */}
        <div className="bg-background border-b border-border/20 py-6">
          <div className="container mx-auto px-4 lg:px-8 max-w-4xl">
            <p className="text-sm text-muted-foreground leading-relaxed text-center">
              Compare embroidered Indo-Western dresses and fusion wedding-guest outfits for receptions, sangeet, mehendi, and office Diwali parties. Open the exact listing for its fabric, embellishment, included pieces, sizes, and availability. LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius; standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.
            </p>
          </div>
        </div>

        {/* Toolbar */}
        <div className="border-b border-border/30 bg-background sticky top-[90px] lg:top-[132px] z-30">
          <div className="container mx-auto px-4 lg:px-8 py-3 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {isLoading ? 'Loading…' : `${sortedProducts.length} styles`}
            </p>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-2 text-sm font-light">
                  Sort: {currentSort}
                  <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {sortOptions.map(opt => (
                  <DropdownMenuItem
                    key={opt.value}
                    onClick={() => setSortBy(opt.value)}
                    className={sortBy === opt.value ? 'font-medium' : ''}
                  >
                    {opt.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Product Grid */}
        <section className="container mx-auto px-4 lg:px-8 py-8 lg:py-12">
          {isLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] bg-muted rounded-sm mb-4" />
                  <div className="h-3 bg-muted rounded w-1/3 mb-2" />
                  <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                  <div className="h-4 bg-muted rounded w-1/4" />
                </div>
              ))}
            </div>
          ) : sortedProducts.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-muted-foreground font-light mb-4">No Indo-Western styles available right now.</p>
              <p className="text-sm text-muted-foreground">Check back soon — new fusion pieces arrive regularly.</p>
            </div>
          ) : (
            <motion.div
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
            >
              {sortedProducts.map((product, index) => (
                <ProductCard key={product.node.id} product={product} index={index} />
              ))}
            </motion.div>
          )}
        </section>

        {/* Buying guide — 150–200 words of long-tail, high-intent guidance for
            shoppers comparing fusion outfits, and for search engines that need
            on-page text (not just a product grid) to rank the collection. */}
        <section
          id="indowestern-buying-guide"
          aria-labelledby="indowestern-buying-guide-heading"
          className="border-t border-border bg-card/30 py-14"
        >
          <div className="container mx-auto max-w-4xl px-4 lg:px-8">
            <h2 id="indowestern-buying-guide-heading" className="font-serif text-2xl mb-5 text-center">
              {indowesternGuide.heading}
            </h2>
            <div className="space-y-4 text-sm leading-7 text-muted-foreground md:text-base">
              <p>{indowesternGuide.intro}</p>
              {indowesternGuide.sections.map((section) => (
                <div key={section.heading}>
                  <h3 className="mt-6 mb-2 font-serif text-lg text-foreground">{section.heading}</h3>
                  <p>{section.body}</p>
                </div>
              ))}
            </div>
            <nav aria-label="Indo-Western shopping links" className="mt-6">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {indowesternGuide.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      to={link.href}
                      className="font-medium text-link underline underline-offset-4 hover:text-link/80"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </section>
      </main>

      {/* FAQ Section */}
      <section className="border-t border-border bg-card/30 py-14">
        <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
          <h2 className="font-serif text-2xl mb-8 text-center">Frequently Asked Questions — Indo-Western Fashion</h2>
          <Accordion type="single" collapsible className="space-y-3">
            {indowesternFaqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="bg-background border border-border rounded-lg px-5">
                <AccordionTrigger className="text-sm font-medium text-left hover:no-underline py-4">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground pb-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Indowestern;
