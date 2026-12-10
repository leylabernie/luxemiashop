import { Truck } from 'lucide-react';
import {
  DHL_EXPRESS_TRANSIT_MIN_DAYS,
  DHL_EXPRESS_TRANSIT_MAX_DAYS,
  US_FREE_SHIPPING_THRESHOLD,
  US_STANDARD_SHIPPING_RATE,
  alterationShippingTimingNotice,
  productShippingTimingNotice,
} from '../../config/shippingPolicy';

export interface EstimatedDeliveryBadgeProps {
  isCustomTailored?: boolean;
  confirmAvailability?: boolean;
  isUnstitched?: boolean;
  /** Retained for callers; dates are intentionally not inferred from transit maxima. */
  referenceDate?: Date;
  className?: string;
}

export function buildEstimatedDeliveryBadgeModel({
  isCustomTailored = false,
  confirmAvailability = false,
  isUnstitched = false,
}: Omit<EstimatedDeliveryBadgeProps, 'className' | 'referenceDate'>) {
  const headline = confirmAvailability
    ? 'Confirm size and availability before ordering'
    : isCustomTailored
      ? 'Custom or finishing requests add handling before dispatch'
      : 'Ready-to-Ship ready-made sizes dispatch promptly';
  const timing = isCustomTailored
    ? alterationShippingTimingNotice()
    : productShippingTimingNotice();
  const subline = `${timing}${isUnstitched ? ' Listed unstitched pieces are not finished garments.' : ''} U.S. Standard: $${US_STANDARD_SHIPPING_RATE.toFixed(2)} below $${US_FREE_SHIPPING_THRESHOLD}; orders at $${US_FREE_SHIPPING_THRESHOLD}+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. DHL Express: ${DHL_EXPRESS_TRANSIT_MIN_DAYS}–${DHL_EXPRESS_TRANSIT_MAX_DAYS} days after dispatch; rate quoted at checkout.`;

  return { headline, subline };
}

export const EstimatedDeliveryBadge = ({
  isCustomTailored = false,
  confirmAvailability = false,
  isUnstitched = false,
  className = '',
}: EstimatedDeliveryBadgeProps) => {
  const model = buildEstimatedDeliveryBadgeModel({
    isCustomTailored,
    confirmAvailability,
    isUnstitched,
  });

  return (
    <div
      data-testid="estimated-delivery-badge"
      className={`rounded-sm border border-emerald-200/80 bg-emerald-50/70 dark:border-emerald-800/50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-left ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Truck
          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs sm:text-sm font-medium text-emerald-950 dark:text-emerald-100 leading-snug">
            {model.headline}
          </p>
          <p className="text-[11px] sm:text-xs text-emerald-800/90 dark:text-emerald-300/90 leading-snug">
            {model.subline}
          </p>
        </div>
      </div>
    </div>
  );
};

export default EstimatedDeliveryBadge;
