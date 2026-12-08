import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import SEOHead from '@/components/seo/SEOHead';
import { Clock, Globe2, Mail, MessageSquare, Package, ShieldCheck, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DELIVERY_WINDOW_TIERS,
  DESTINATION_IMPORT_NOTICE,
  SHIPPING_PROCESSING_NOTICE,
  SHIPPING_TIMING_NOTICE,
  SHIPPING_ZONES,
  SUPPORTED_DESTINATION_LIST,
  US_IMPORT_COVERAGE_NOTICE,
  formatShippingThreshold,
} from '@/config/shippingPolicy';

const Shipping = () => {
  return (
    <div className="min-h-screen flex flex-col">
      <SEOHead
        title="U.S. Shipping Rates & Delivery Policy | LuxeMia"
        description="U.S. USPS transit: up to 14 days after dispatch; DHL Express: 5–6 days after dispatch. Requested finishing may add up to 3 business days of handling."
        canonical="https://luxemia.shop/shipping"
      />
      <Header />

      <main className="flex-1">
        <section className="py-12 lg:py-16 bg-secondary/30">
          <div className="container mx-auto px-4 max-w-4xl text-center">
            <span className="text-xs uppercase tracking-[0.3em] text-primary mb-2 block">
              Policies &amp; Express Transit
            </span>
            <h1 className="font-serif text-3xl lg:text-5xl mb-4">
              Shipping Rates, Delivery Windows &amp; Policy
            </h1>
            <p className="text-muted-foreground font-light leading-relaxed max-w-3xl mx-auto">
              Orders ship from India to {SUPPORTED_DESTINATION_LIST}. For U.S. orders, <strong className="text-foreground font-medium">USPS Standard transit can take up to 14 days after dispatch</strong>. <strong className="text-foreground font-medium">DHL Express takes 5–6 days after dispatch</strong>; its rate is quoted at checkout. Ready-to-Ship ready-made sizes dispatch promptly; customization or finishing can add up to 3 business days before dispatch.
            </p>
          </div>
        </section>

        {/* Explicit Delivery Windows Matrix */}
        <section className="py-10 lg:py-12 border-b border-border">
          <div className="container mx-auto px-4 max-w-4xl">
            <div className="mb-6 rounded-sm border border-primary/30 bg-primary/5 p-5" aria-label="DHL Express event-date option">
              <h2 className="font-serif text-xl text-foreground">Shopping for an event date? Compare DHL Express at checkout.</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                DHL Express transit is 5–6 days after dispatch. Its rate is quoted at checkout and the option may depend on destination and order. Ready-to-Ship ready-made sizes dispatch promptly; semi-stitched, Custom Fit, blouse-stitching, pico &amp; fall, or other finishing can add up to 3 business days before dispatch. USPS Standard transit can take up to 14 days after dispatch.
              </p>
            </div>
            <h2 className="font-serif text-2xl mb-2">U.S. delivery timing by shipping method</h2>
            <p className="text-sm text-muted-foreground mb-5">
              Handling happens before dispatch; carrier transit starts after dispatch. The windows below are estimates, not guaranteed arrival dates.
            </p>
            <div className="overflow-x-auto border border-border rounded-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/40 text-foreground">
                  <tr>
                    <th className="p-4 font-medium">Outfit Selection</th>
                    <th className="p-4 font-medium">Dispatch / Tailoring</th>
                    <th className="p-4 font-medium">Courier Transit</th>
                    <th className="p-4 font-medium">Total Delivery Window</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {DELIVERY_WINDOW_TIERS.map((tier) => (
                    <tr key={tier.id}>
                      <td className="p-4 font-medium text-foreground">
                        <div>{tier.category}</div>
                        <div className="text-xs font-normal text-muted-foreground mt-0.5">{tier.notes}</div>
                      </td>
                      <td className="p-4 text-muted-foreground">{tier.processingWindow}</td>
                      <td className="p-4 text-muted-foreground">{tier.transitWindow}</td>
                      <td className="p-4 font-semibold text-foreground">{tier.totalWindow}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Route-Based Shipping Rates */}
        <section className="py-10 lg:py-12 border-b border-border">
          <div className="container mx-auto px-4 max-w-4xl">
            <h2 className="font-serif text-2xl mb-4">Standard Shipping Rates</h2>
            <div className="overflow-x-auto border border-border rounded-sm">
              <table className="w-full text-sm text-left">
                <thead className="bg-secondary/40 text-foreground">
                  <tr>
                    <th className="p-4 font-medium">Destination</th>
                    <th className="p-4 font-medium">Standard Rate (USD)</th>
                    <th className="p-4 font-medium">Free Standard Shipping</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {SHIPPING_ZONES.map((zone) => (
                    <tr key={zone.id}>
                      <td className="p-4 font-medium text-foreground">{zone.name}</td>
                      <td className="p-4 text-muted-foreground">${zone.standardRate.toFixed(2)} USD</td>
                      <td className="p-4 text-muted-foreground">{formatShippingThreshold(zone)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Free-shipping thresholds apply to order merchandise subtotal after discounts and before applicable tax. Local currency display may appear during checkout; billing and threshold rules follow Shopify checkout settings.
            </p>
          </div>
        </section>

        <section className="py-12 lg:py-16">
          <div className="container mx-auto px-4 max-w-4xl space-y-10 text-sm text-muted-foreground leading-relaxed">
            <div>
              <div className="flex items-center gap-2.5 mb-2 text-foreground">
                <Clock className="h-5 w-5 text-primary shrink-0" />
                <h2 className="font-serif text-2xl">Processing and Transit Timing</h2>
              </div>
              <p>{SHIPPING_PROCESSING_NOTICE}</p>
              <p className="mt-3">{SHIPPING_TIMING_NOTICE}</p>
              <p className="mt-3">
                Browse{' '}
                <a href="/ready-to-ship" className="text-primary underline underline-offset-4">
                  Ready-to-Ship styles
                </a>{' '}
                or review our{' '}
                <a href="/alterations" className="text-primary underline underline-offset-4">
                  Alterations &amp; $20 Fit Credit Policy
                </a>.
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2.5 mb-2 text-foreground">
                <Truck className="h-5 w-5 text-primary shrink-0" />
                <h2 className="font-serif text-2xl">Carriers and Tracking</h2>
              </div>
              <p>
                For U.S. orders, USPS Standard transit can take up to 14 days after dispatch. DHL Express takes 5–6 days after dispatch; its rate is quoted at checkout and the option is confirmed only when it appears for your order. Other destinations use tracked route-based services selected for destination and parcel details. Tracking is emailed after dispatch.
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2.5 mb-2 text-foreground">
                <Globe2 className="h-5 w-5 text-primary shrink-0" />
                <h2 className="font-serif text-2xl">Customs, Duties, VAT, and Import Taxes</h2>
              </div>
              <p>{US_IMPORT_COVERAGE_NOTICE}</p>
              <p className="mt-3">{DESTINATION_IMPORT_NOTICE}</p>
              <p className="mt-3">
                Read destination guidance on{' '}
                <a href="/pages/shipping-customs" className="text-primary underline underline-offset-4">
                  International Shipping, Duties &amp; Taxes
                </a>.
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2.5 mb-2 text-foreground">
                <Package className="h-5 w-5 text-primary shrink-0" />
                <h2 className="font-serif text-2xl">Pre-Dispatch 3-Point Quality Assurance &amp; Support</h2>
              </div>
              <p>
                Every order undergoes our 3-Point Quality Assurance Check (fabric &amp; embroidery audit, tape-measurement verification, and moisture-barrier packaging) before courier handoff. Verify your delivery address at checkout and see{' '}
                <a href="/returns" className="text-primary underline underline-offset-4">
                  Returns, Quality Guarantee &amp; Cancellations
                </a>{' '}
                for return deadlines, postage costs, restocking fees, item exclusions and covered-order-issue protection.
              </p>
            </div>

            <div className="bg-secondary/30 rounded-sm p-6 lg:p-8">
              <div className="flex items-center gap-2.5 mb-2 text-foreground">
                <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
                <h2 className="font-serif text-xl">Planning for a wedding or event deadline?</h2>
              </div>
              <p className="mb-4">
                For a fixed event date, select DHL Express at checkout if it is offered for your order (5–6 days after dispatch; rate quoted there). Add up to 3 business days before dispatch for requested Custom Fit, blouse stitching, pico &amp; fall, semi-stitched finishing, or other alterations; allow up to 17 days from order for USPS Standard on a customized outfit. Confirm the selected product and details before ordering.
              </p>
              <div className="flex flex-wrap gap-3">
                <Button asChild variant="luxury" size="sm">
                  <a href="mailto:hello@luxemia.shop">
                    <Mail className="h-4 w-4 mr-2" />
                    hello@luxemia.shop
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href="tel:+12153419990">
                    <MessageSquare className="h-4 w-4 mr-2" />
                    +1-215-341-9990
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Shipping;
