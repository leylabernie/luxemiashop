import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import RelatedOccasions from '@/components/seo/RelatedOccasions';
import SEOHead from '@/components/seo/SEOHead';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useShopifyProducts } from '@/hooks/useShopifyProducts';
import ProductCard from '@/components/ui/ProductCard';
import { sortProducts } from '@/lib/productFilters';
import { getIndexableRouteSeo } from '@/config/seoArchitecture';
import CommercialCollectionIntro from '@/components/collections/CommercialCollectionIntro';
import { SHIPPING_TIMING_NOTICE } from '@/config/shippingTiming.cjs';
import { US_FREE_SHIPPING_THRESHOLD, US_STANDARD_SHIPPING_RATE } from '@/config/shippingPolicy';

const weddingGuestSeo = getIndexableRouteSeo('/collections/wedding-guest-outfits');
const usShippingRateNotice = `U.S. USPS Standard is $${US_STANDARD_SHIPPING_RATE.toFixed(2)} below $${US_FREE_SHIPPING_THRESHOLD}; orders at $${US_FREE_SHIPPING_THRESHOLD}+ may qualify for free shipping after discounts, with eligibility confirmed at checkout.`;

const sortOptions = [
  { label: 'Featured', value: 'featured' },
  { label: 'Newest First', value: 'newest' },
  { label: 'Price: Low to High', value: 'price-asc' },
  { label: 'Price: High to Low', value: 'price-desc' },
];

const weddingGuestFaqs = [
  {
    question: 'How do I choose an outfit for an Indian wedding?',
    answer: 'Use the invitation and the host or family as the source of truth for each event’s dress code, color guidance, and formality. Customs vary. Then compare the exact product listing for included pieces, fabric, sizes, price, and availability.',
  },
  {
    question: 'Which colors should a wedding guest avoid?',
    answer: 'There is no single rule that applies to every Indian wedding. Follow the invitation and ask the couple, host, or family when a color or dress expectation is unclear.',
  },
  {
    question: 'How do I compare a saree and a salwar kameez?',
    answer: 'Compare the dressing method, movement, fabric, included pieces, available sizes, and measurements on each exact listing. Choose a silhouette that fits the event guidance and that you can wear comfortably.',
  },
  {
    question: 'Do you ship Indian wedding guest outfits to the United States?',
    answer: `LuxeMia ships Indian wedding guest outfits to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. ${usShippingRateNotice} ${SHIPPING_TIMING_NOTICE}`,
  },
  {
    question: 'Can I repeat an outfit at multiple wedding events?',
    answer: 'Ask the host if separate events have different dress codes. If one outfit satisfies the stated guidance for more than one event, repeating it is a personal choice.',
  },
];

const WeddingGuestOutfits = () => {
  const { products, isLoading } = useShopifyProducts('occasion:wedding-guest');
  const [sortBy, setSortBy] = useState('featured');
  const sortedProducts = useMemo(() => sortProducts(products, sortBy), [products, sortBy]);
  const currentSort = sortOptions.find(o => o.value === sortBy)?.label || 'Featured';

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={weddingGuestSeo.title}
        description={weddingGuestSeo.description}
        canonical="https://luxemia.shop/collections/wedding-guest-outfits"
        breadcrumbs={[
          { name: 'Home', url: '/' },
          { name: 'Occasions', url: '/collections' },
          { name: 'Wedding Guest Outfits', url: '/collections/wedding-guest-outfits' },
        ]}
        faqs={weddingGuestFaqs}
      />
      <Header />
      <main className="pt-[88px] lg:pt-[130px]">

        {/* Hero */}
        <div className="bg-secondary/40 border-b border-border/30 py-10 lg:py-14">
          <div className="container mx-auto px-4 lg:px-8 text-center">
            <span className="text-xs uppercase tracking-widest text-muted-foreground block mb-3">Wedding Season</span>
            <h1 className="font-serif text-3xl lg:text-5xl mb-4">{weddingGuestSeo.h1}</h1>
            <div className="max-w-4xl mx-auto">
              <CommercialCollectionIntro pathname="/collections/wedding-guest-outfits" /><div className="max-w-3xl mx-auto mt-6 p-4 rounded-lg bg-background/80 border border-border/50 text-left text-sm text-muted-foreground leading-relaxed"><p className="font-medium text-foreground mb-1">Quick Answer</p><p>For an Indian wedding in the USA, choose a lehenga choli or Anarkali suit for the Sangeet and Mehendi, and a draped saree or Indo-Western gown for the ceremony or Reception. At LuxeMia, ready-to-ship outfits include standard U.S. sizing (XS - 34 to XXL - 44) or custom blouse stitching (up to 3 business days handling), with free U.S. standard shipping on orders $150+ and no doorstep tariff collection.</p></div><p className="text-xs text-muted-foreground max-w-3xl mx-auto mt-4">Who this guide is for: U.S., Canadian, UK, and international wedding guests shopping online for authentic Indian wedding attire with clear delivery timelines and U.S.-based sizing support.</p><p className="text-xs text-muted-foreground mt-2">Last updated: December 2026</p>
            </div>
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
                  Sort: {currentSort} <ChevronDown className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {sortOptions.map(opt => (
                  <DropdownMenuItem key={opt.value} onClick={() => setSortBy(opt.value)} className={sortBy === opt.value ? 'font-medium' : ''}>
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
          ) : (
            <motion.div
              className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-6"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}
            >
              {sortedProducts.map((product, index) => (
                <ProductCard key={product.node.id} product={product} index={index} />
              ))}
            </motion.div>
          )}
        </section>

        {/* Ceremony-by-ceremony guide */}
        <section className="border-t border-border/30 bg-secondary/20 py-12">
          <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
            <h2 className="font-serif text-2xl mb-6 text-center">How to Choose a Wedding Guest Outfit</h2>
            <div className="space-y-5 text-sm text-muted-foreground leading-relaxed">
              <p>Wedding formats and customs vary by couple, family, community, venue, and event. Treat the invitation and the host or family as the source of truth instead of applying a universal rule.</p>

              <div>
                <h3 className="font-medium text-foreground mb-1">Check the Event Guidance</h3>
                <p>Confirm the ceremony, venue, dress code, and any requested palette. Ask the host when the invitation leaves a detail unclear.</p>
              </div>
              <div>
                <h3 className="font-medium text-foreground mb-1">Compare Product Facts</h3>
                <p>Open the exact listing to compare fabric, work, included pieces, sizes, measurements, current price, and availability. The collection name does not imply that tailoring or accessories are included.</p>
              </div>
              <div>
                <h3 className="font-medium text-foreground mb-1">Plan for Comfort and Timing</h3>
                <p>Choose a silhouette and footwear that you can wear for the stated activities and venue. For a fixed wedding date, contact LuxeMia before ordering to confirm product timing.</p>
              </div>

              <div className="border-t border-border/30 pt-5 mt-6">
                <h3 className="font-medium text-foreground mb-2">Color Guidance</h3>
                <p>There is no single color rule for every Indian wedding. Follow the invitation and ask the couple, host, or family when a color choice is unclear.</p>
              </div>

              <div className="border-t border-border/30 pt-5 mt-6">
                <h3 className="font-medium text-foreground mb-2">Not Indian? Read This First</h3>
                <p>If you are a non-Indian guest attending your first Indian wedding, an <Link to="/suits" className="text-primary underline">anarkali suit</Link> can be straightforward to wear, while a pre-draped saree offers the saree look without traditional draping. Review the listed sizes and included pieces, and confirm timing before ordering for the wedding date.</p>
                <p className="mt-2">For more ceremony-by-ceremony ideas, read our <Link to="/blog/wedding-guest-outfit-ideas" className="text-primary underline font-medium">Indian wedding guest outfit guide</Link>.</p>
              </div>

              <div className="border-t border-border/30 pt-5 mt-6">
                <h3 className="font-medium text-foreground mb-2">How Much Should You Spend on an Indian Wedding Guest Outfit?</h3>
                <p>Set your budget before browsing and compare the current prices, product details, included pieces, and available sizes shown on each listing. {usShippingRateNotice}</p>
              </div>

              <div className="border-t border-border/30 pt-5 mt-6">
                <h3 className="font-medium text-foreground mb-2">When to Order Your Indian Wedding Guest Outfit</h3>
                <p>For a fixed event or festival date, review the selected product and options, then contact LuxeMia before ordering to confirm timing. LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius, with tracking after dispatch.</p>
                <p className="mt-2">{SHIPPING_TIMING_NOTICE}</p>
              </div>

              <div className="border-t border-border/30 pt-5 mt-6">
                <h3 className="font-medium text-foreground mb-2">Related Guides</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li><Link to="/blog/wedding-guest-outfit-ideas" className="text-primary underline">Indian Wedding Guest Outfit Guide 2026</Link></li>
                  <li><Link to="/blog/lehenga-vs-sharara-vs-anarkali-comparison" className="text-primary underline">Lehenga vs Sharara vs Anarkali: Which to Choose</Link></li>
                  <li><Link to="/size-guide" className="text-primary underline">Size Guide — How to Measure for Indian Ethnic Wear</Link></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Related collections */}
        <section className="border-t border-border/20 py-10">
          <div className="container mx-auto px-4 lg:px-8 max-w-4xl text-center">
            <h2 className="font-serif text-xl mb-6">Shop by Wedding Ceremony</h2>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/lehengas"><Button variant="outline" size="sm">Bridal Lehengas</Button></Link>
              <Link to="/sarees"><Button variant="outline" size="sm">Silk Sarees</Button></Link>
              <Link to="/suits"><Button variant="outline" size="sm">Anarkali Suits</Button></Link>
              <Link to="/indowestern"><Button variant="outline" size="sm">Indo-Western</Button></Link>
              <Link to="/collections/mehendi-outfits"><Button variant="outline" size="sm">Mehendi Outfits</Button></Link>
              <Link to="/menswear"><Button variant="outline" size="sm">Menswear</Button></Link>
            </div>
          </div>
        </section>
      </main>

      <section className="border-t border-border bg-card/30 py-14">
        <div className="container mx-auto px-4 lg:px-8 max-w-3xl">
          <h2 className="font-serif text-2xl mb-8 text-center">Frequently Asked Questions — Indian Wedding Guest Outfits</h2>
          <Accordion type="single" collapsible className="space-y-3">
            {weddingGuestFaqs.map((faq, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="bg-background border border-border rounded-lg px-5">
                <AccordionTrigger className="text-sm font-medium text-left hover:no-underline py-4">{faq.question}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground pb-4">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <RelatedOccasions currentOccasion="wedding-guest" />

      <Footer />
    </div>
  );
};

export default WeddingGuestOutfits;
