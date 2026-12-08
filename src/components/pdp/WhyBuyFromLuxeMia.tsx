import { Truck, ShieldCheck, Scissors, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { US_RETURNS_SHORT_SUMMARY } from '@/lib/returnPolicyCopy';
import {
  US_FREE_SHIPPING_THRESHOLD,
  US_STANDARD_SHIPPING_RATE,
  US_STANDARD_TRANSIT_MAX_DAYS,
  US_EXPRESS_TRANSIT_MIN_DAYS,
  US_EXPRESS_TRANSIT_MAX_DAYS,
} from '@/config/shippingPolicy';

/** Trust highlights mirror published delivery, returns and alteration policies. */
export const WhyBuyFromLuxeMia = () => (
  <section
    className="space-y-2 rounded-sm border border-border/50 bg-card/50 p-4 text-xs"
    aria-labelledby="why-luxemia-heading"
  >
    <h3 id="why-luxemia-heading" className="font-medium text-foreground">
      Why Buy From LuxeMia?
    </h3>
    <ul className="space-y-2 text-muted-foreground">
      <li className="flex gap-2">
        <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong className="text-foreground">Tracked delivery:</strong> Ready-to-Ship ready-made sizes dispatch promptly. U.S. USPS Standard transit can take up to {US_STANDARD_TRANSIT_MAX_DAYS} days after dispatch; DHL Express takes {US_EXPRESS_TRANSIT_MIN_DAYS}–{US_EXPRESS_TRANSIT_MAX_DAYS} days after dispatch, with its rate quoted at checkout. U.S. Standard shipping is ${US_STANDARD_SHIPPING_RATE.toFixed(2)} below $150; orders at ${US_FREE_SHIPPING_THRESHOLD}+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.
        </span>
      </li>
      <li className="flex gap-2">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong className="text-foreground">Return deadlines &amp; costs:</strong> {US_RETURNS_SHORT_SUMMARY} No unboxing video required for covered-issue claims.
        </span>
      </li>
      <li className="flex gap-2">
        <Scissors className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong className="text-foreground">Fit allowance:</strong> eligible custom-stitched blouses, cholis and suit tops
          include a 2-inch internal seam allowance where construction permits, plus up to $20 USD Local Alteration Credit.
        </span>
      </li>
      <li className="flex gap-2">
        <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong className="text-foreground">U.S. support:</strong> Philadelphia, PA ·{' '}
          <a href="tel:+12153419990" className="text-link underline">+1-215-341-9990</a>.{' '}
          <Link to="/returns" className="text-link underline">See terms</Link>.
        </span>
      </li>
    </ul>
  </section>
);
