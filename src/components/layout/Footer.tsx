import { canPromoteCollection } from '@/lib/collectionPromotion';
import reviewedShoppingLinks from '@/config/reviewedShoppingLinks.json';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Instagram, Facebook, Mail, Phone, Clock, Shield, Lock, CreditCard, Truck, Check } from 'lucide-react';
import { subscribeFooterNewsletter } from '@/lib/newsletter';
import { toast } from 'sonner';
import { WELCOME_OFFER } from '@/config/welcomeOffer';

// Google Customer Reviews badge — loads the merchant widget script and renders
// the badge showing our seller rating. Positioned in the footer so it appears
// on every page. Shows "no rating available" until we collect enough reviews.
declare global {
  interface Window {
    merchantwidget?: {
      start: (config: { merchant_id: number; position?: string; region?: string }) => void;
    };
  }
}

const footerLinks = {
  shop: [
    { name: 'New Arrivals', href: '/new-arrivals' },
    { name: 'Sarees', href: '/sarees' },
    { name: 'Lehengas', href: '/lehengas' },
    { name: 'Suits', href: '/suits' },
    { name: 'Indo-Western', href: '/indowestern' },
    { name: 'Menswear', href: '/menswear' },
    { name: 'Festive Wear', href: '/festive-wear' },
    { name: 'Wedding Guest Outfits', href: '/indian-wedding-guest-outfits' },
    { name: 'Shop by Fulfillment', href: '/shop-by-fulfillment' },
  ],
  collections: [
    { name: 'Bridal Lehengas', href: '/collections/bridal-lehengas' },
    { name: 'Designer Sarees', href: '/collections/designer-sarees' },
    { name: 'Silk Sarees', href: '/collections/silk-sarees' },
    ...reviewedShoppingLinks.sarees,
    { name: 'Jewelry', href: '/jewelry' },
  ],
  about: [
    { name: 'About LuxeMia', href: '/about' },
    { name: 'Style Quiz', href: '/style-quiz' },
    { name: 'Product Directory', href: '/sitemap' },
    { name: 'Indian Attire Guides', href: '/blog' },
    { name: 'Editorial Policy', href: '/editorial-policy' },
    { name: 'Review Policy', href: '/review-policy' },
    { name: 'Plus-Size Indian Wear Guide', href: '/blog/plus-size-indian-ethnic-wear-guide' },
    { name: 'Manish Malhotra Profile', href: '/blog/manish-malhotra-bollywood-bridal-designer-profile' },
    { name: 'Indian Wedding Glossary', href: '/blog/indian-wedding-terms-glossary-50-events-rituals-roles' },
    { name: 'Press', href: '/press' },
  ],
  help: [
    { name: 'Review us on Google', href: 'https://search.google.com/local/writereview?placeid=ChIJw2TQgyx3_WgRbxjTw6E4KhY', external: true },
    { name: 'Contact Us', href: '/contact' },
    { name: 'FAQ', href: '/faq' },
    { name: 'Shipping Policy', href: '/shipping' },
    { name: 'Returns & Quality Guarantee', href: '/returns' },
    { name: 'Alterations & $20 Fit Credit', href: '/alterations' },
    { name: 'Duties & Customs', href: '/pages/shipping-customs' },
    { name: 'Privacy Policy', href: '/privacy' },
    { name: 'Terms of Service', href: '/terms' },
    { name: 'U.S. Customer Support', href: '/us-support' },
    { name: 'Size Guide', href: '/size-guide' },
    { name: 'Measurement Worksheet', href: '/sizing-measurements-guide' },
    { name: 'Care Guide', href: '/care-guide' },
    { name: 'Wedding Party Orders', href: '/wedding-party-orders' },
  ],
};

// The qualified FIRST10 sentence required wherever the code is advertised
// (tests/activeDiscountCopy.test.cjs, src/config/welcomeOffer.ts).
const QUALIFIED_OFFER_COPY =
  '10% off an eligible first order. One use per customer. Final eligibility is confirmed at checkout.';

const Footer = forwardRef<HTMLElement>((_props, ref) => {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterSubmitted, setNewsletterSubmitted] = useState(false);
  const [newsletterDiscountCode, setNewsletterDiscountCode] = useState<string | null>(null);
  // Appended last: tests/footerNewsletterRouting.test.cjs drives useState by
  // call position, so new state must not be inserted above the existing four.
  const [newsletterDuplicate, setNewsletterDuplicate] = useState(false);
  const newsletterRequestPending = useRef(false);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || newsletterRequestPending.current) return;

    newsletterRequestPending.current = true;
    setNewsletterSubmitting(true);
    try {
      const { duplicate } = await subscribeFooterNewsletter(newsletterEmail);
      // Use the same verified first-order offer as the welcome popup and header.
      const discountCode = WELCOME_OFFER.enabled ? WELCOME_OFFER.code : null;
      setNewsletterDiscountCode(discountCode);
      setNewsletterDuplicate(duplicate);
      setNewsletterSubmitted(true);
      // A repeat address is a confirmed subscription, not a failure — but it is
      // not a welcome either, so the toast and the panel both say "subscribed".
      const successTitle = duplicate
        ? discountCode ? `You're subscribed — use ${discountCode}` : "You're subscribed"
        : discountCode ? `Welcome — use ${discountCode}` : 'Thank you for subscribing';
      toast.success(successTitle, {
        description: discountCode
          ? '10% off eligible first orders. One use per customer. Eligibility is confirmed at checkout.'
          : 'We\'ll send new arrivals and offers.',
      });
    } catch {
      toast.error('Something went wrong', {
        description: 'Please try again or contact us directly.',
      });
    } finally {
      newsletterRequestPending.current = false;
      setNewsletterSubmitting(false);
    }
  };
  // Google Customer Reviews badge — load script and render badge
  useEffect(() => {
    // Skip if script already loaded (e.g., on client-side navigation)
    if (document.querySelector('script[src*="merchantwidget.js"]')) {
      return;
    }
    const script = document.createElement('script');
    script.id = 'merchantWidgetScript';
    script.src = 'https://www.gstatic.com/shopping/merchant/merchantwidget.js';
    script.defer = true;
    script.addEventListener('load', () => {
      if (window.merchantwidget) {
        window.merchantwidget.start({
          merchant_id: 5773333098,
          position: 'BOTTOM_LEFT',
        });
      }
    });
    document.body.appendChild(script);
  }, []);

  return (
    <footer ref={ref} className="bg-card border-t border-border/50">
      {/* ─── Newsletter Section ─────────────────────────────────────────── */}
      <div className="border-b border-border/50">
        <div className="container mx-auto px-4 lg:px-8 py-12 lg:py-16">
          <div className="max-w-xl mx-auto text-center">
            <h3 className="font-serif text-2xl lg:text-3xl mb-3">
              Join Our World
            </h3>
            <p className="text-foreground/60 text-sm mb-6 font-light">
              Be the first to discover new collections, exclusive offers, and styling inspiration.
            </p>
            {newsletterSubmitted ? (
              <div
                className="flex items-center justify-center gap-2 py-3 text-sm text-green-700 dark:text-green-400"
                role="status"
                aria-live="polite"
              >
                <Check className="h-4 w-4" />
                <span>
                  {/* A repeat signup is a success, not an error: submit-email answers it
                      with { success: true, duplicate: true }. Never advertise the code
                      when the offer is disabled. */}
                  {/* Apostrophes belong in JS strings, never in JSX text: `\'`
                      inside JSX text renders a literal backslash. */}
                  {newsletterDuplicate && newsletterDiscountCode
                    ? (
                      <>
                        {"You're subscribed! Use code "}
                        <strong>{newsletterDiscountCode}</strong>
                        {` at checkout — ${QUALIFIED_OFFER_COPY}`}
                      </>
                    )
                    : newsletterDiscountCode
                      ? <>Thank you! Use <strong>{newsletterDiscountCode}</strong> for 10% off an eligible first order. One use per customer. Eligibility is confirmed at checkout.</>
                      : 'Thank you! You\'re on the list.'}
                </span>
              </div>
            ) : (
              <form className="flex flex-col sm:flex-row gap-3" onSubmit={handleNewsletterSubmit}>
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="flex-1 bg-background border border-border/50 px-4 py-3 text-base sm:text-sm focus:outline-none focus:border-foreground transition-colors font-light placeholder:text-foreground/40 rounded-md"
                />
                <button
                  type="submit"
                  disabled={newsletterSubmitting}
                  className="bg-foreground text-background px-8 py-3 text-sm tracking-editorial uppercase hover:bg-foreground/90 transition-colors rounded-md whitespace-nowrap disabled:opacity-50"
                >
                  {newsletterSubmitting ? 'Subscribing...' : 'Subscribe'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* ─── Main Links Section ─────────────────────────────────────────── */}
      <div className="container mx-auto px-4 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8 lg:gap-10">

          {/* Brand Column — spans 2 cols on all screens for breathing room */}
          <div className="col-span-2 md:col-span-1 lg:col-span-2">
            <Link to="/" className="font-serif text-2xl">
              LuxeMia
            </Link>
            <p className="mt-4 text-sm text-foreground/60 font-light leading-relaxed max-w-xs">
              Indian ethnic wear available online for weddings and festivals coming up soon.
            </p>
            {/* Social icons */}
            <div className="flex gap-3 mt-6">
              <a href="https://www.instagram.com/luxemiausa" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-background hover:bg-primary/10 rounded-full transition-colors" aria-label="Follow us on Instagram">
                <Instagram className="w-4 h-4" />
              </a>
              <a href="https://www.facebook.com/LuxeMia" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-background hover:bg-primary/10 rounded-full transition-colors" aria-label="Follow us on Facebook">
                <Facebook className="w-4 h-4" />
              </a>
              <a href="https://www.pinterest.com/luxemiashop" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-background hover:bg-primary/10 rounded-full transition-colors" aria-label="Follow us on Pinterest">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z"/>
                </svg>
              </a>
              <a href="https://www.tiktok.com/@shopluxemia" target="_blank" rel="noopener noreferrer" className="p-2.5 bg-background hover:bg-primary/10 rounded-full transition-colors" aria-label="Follow us on TikTok">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.8 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.84-.1z"/>
                </svg>
              </a>
            </div>
            {/* Contact info — consolidated here, removed from separate column */}
            <div className="mt-6 space-y-2 text-sm text-foreground/60 font-light">
              <div className="text-xs font-medium uppercase tracking-wider text-foreground/80">
                Philadelphia, PA &middot; U.S. Support Desk
              </div>
              <a href="tel:+1-215-341-9990" className="flex items-center gap-2 hover:text-foreground transition-colors">
                <Phone className="w-4 h-4 flex-shrink-0" />
                +1-215-341-9990
              </a>
              <a href="mailto:hello@luxemia.shop" className="flex items-center gap-2 hover:text-foreground transition-colors">
                <Mail className="w-4 h-4 flex-shrink-0" />
                hello@luxemia.shop
              </a>
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>Mon-Sat 10am-7pm EST<br />Sun 11am-5pm EST</span>
              </div>
            </div>
          </div>

          {/* Shop Links */}
          <div>
            <h4 className="text-xs tracking-luxury uppercase mb-4 font-medium">Shop</h4>
            <ul className="space-y-2.5">
              {footerLinks.shop.map((link) => (
                <li key={link.name}>
                  <Link to={link.href} className="text-sm text-foreground/60 hover:text-foreground transition-colors font-light">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Collections Links */}
          <div>
            <h4 className="text-xs tracking-luxury uppercase mb-4 font-medium">Collections</h4>
            <ul className="space-y-2.5">
              {footerLinks.collections.filter(link => canPromoteCollection(link.href)).map((link) => (
                <li key={link.name}>
                  <Link to={link.href} className="text-sm text-foreground/60 hover:text-foreground transition-colors font-light">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* About Links */}
          <div>
            <h4 className="text-xs tracking-luxury uppercase mb-4 font-medium">About &amp; Guides</h4>
            <ul className="space-y-2.5">
              {footerLinks.about.map((link) => (
                <li key={link.name}>
                  <Link to={link.href} className="text-sm text-foreground/60 hover:text-foreground transition-colors font-light">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help Links */}
          <div>
            <h4 className="text-xs tracking-luxury uppercase mb-4 font-medium">Help</h4>
            <ul className="space-y-2.5">
              {footerLinks.help.map((link) => (
                <li key={link.name}>
                  {'external' in link && link.external ? (
                    <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-sm text-foreground/60 hover:text-foreground transition-colors font-light">
                      {link.name}
                    </a>
                  ) : (
                    <Link to={link.href} className="text-sm text-foreground/60 hover:text-foreground transition-colors font-light">
                      {link.name}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* ─── Trust Badges Bar ───────────────────────────────────────────── */}
      <div className="border-t border-border/50 bg-background/50">
        <div className="container mx-auto px-4 lg:px-8 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 text-center">
            <div className="flex flex-col items-center gap-1.5">
              <Lock className="h-5 w-5 text-foreground/50" />
              <span className="text-xs font-medium">SSL Secure Checkout</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Shield className="h-5 w-5 text-foreground/50" />
              <span className="text-xs font-medium">Published Policies</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Truck className="h-5 w-5 text-foreground/50" />
              <span className="text-xs font-medium">Tracked Shipping</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <CreditCard className="h-5 w-5 text-foreground/50" />
              <span className="text-xs font-medium">Safe Payments</span>
            </div>
          </div>
          <div className="mt-6 text-center text-xs text-foreground/60">
            Payment methods available for each order are shown at secure Shopify checkout.
          </div>
        </div>
      </div>

      {/* ─── Bottom Bar — copyright + legal links + business info ──────── */}
      <div className="border-t border-border/50 bg-secondary/30">
        <div className="container mx-auto px-4 lg:px-8 py-6">
          {/* Legal links — top row */}
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-foreground/60 mb-4">
            <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <span className="text-foreground/20">·</span>
            <Link to="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
            <span className="text-foreground/20">·</span>
            <Link to="/returns" className="hover:text-foreground transition-colors">Returns &amp; Quality Guarantee</Link>
            <span className="text-foreground/20">·</span>
            <Link to="/shipping" className="hover:text-foreground transition-colors">Shipping Policy</Link>
            <span className="text-foreground/20">·</span>
            <Link to="/alterations" className="hover:text-foreground transition-colors">Alterations &amp; $20 Fit Credit</Link>
            <span className="text-foreground/20">·</span>
            <Link to="/pages/shipping-customs" className="hover:text-foreground transition-colors">International Shipping, Duties &amp; Taxes</Link>
          </div>

          {/* Copyright + business info — bottom row, centered */}
          <div className="text-center text-xs text-foreground/50 space-y-1">
            <p>© 2026 LuxeMia. All rights reserved.</p>
            <p>LuxeMia &middot; Online Indian ethnic wear &middot; Philadelphia, PA &middot; +1-215-341-9990 &middot; hello@luxemia.shop</p>
            <p>LuxeMia is operated by Glamour Retail & Events.</p>
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';

export default Footer;
