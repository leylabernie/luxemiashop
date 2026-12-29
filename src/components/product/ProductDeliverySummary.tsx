import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  US_SHIPPING_RATE_NOTICE,
  usDeliveryWindowNotice,
} from '@/config/shippingPolicy';
import {
  ALTERATION_CREDIT_SUMMARY,
  US_RETURNS_SHORT_SUMMARY,
} from '@/lib/returnPolicyCopy';

interface ProductDeliverySummaryProps {
  hasAlterations: boolean;
  confirmAvailability?: boolean;
  isUnstitched?: boolean;
  children: ReactNode;
}

/** Keep availability warnings visible; place heavy legal/policy details in a closed-by-default accordion. */
export const ProductDeliverySummary = ({
  hasAlterations,
  confirmAvailability,
  isUnstitched,
  children,
}: ProductDeliverySummaryProps) => (
  <section
    className="space-y-2 rounded-sm border border-border/60 bg-card/50 px-4 py-3 text-xs"
    aria-label="Shipping, Tailoring & Returns Policy"
  >
    {confirmAvailability && <p className="font-medium">Confirm the selected size and availability before ordering.</p>}
    {isUnstitched && <p className="font-medium">Fabric-only selections are not finished garments. Separate local tailoring is outside this shipping estimate.</p>}
    <details className="group"><summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-foreground hover:text-link focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden">
        <span>Shipping, Tailoring &amp; Returns Policy</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="mt-3 space-y-3 border-t border-border/50 pt-3">
        <p className="font-medium text-foreground" role="status">
          {usDeliveryWindowNotice({ hasAlterations, isMadeToOrder: confirmAvailability, confirmAvailability })}
        </p>
        {hasAlterations && <p>The handling allowance is counted once per outfit, not stacked for each requested service.</p>}
        <p className="text-muted-foreground">
          Ships from India. {US_SHIPPING_RATE_NOTICE} No U.S. doorstep import fees; sales tax at checkout. Other-country shipping rates and import charges vary; see details.
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Returns &amp; Restocking Rules:</strong> {US_RETURNS_SHORT_SUMMARY}
        </p>
        <p className="text-muted-foreground">
          <strong className="text-foreground">Tailoring &amp; Fit Margin:</strong> {ALTERATION_CREDIT_SUMMARY}
        </p>
        {children}
      </div>
    </details>
  </section>
);

