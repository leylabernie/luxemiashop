import { Truck, Clock, PackageCheck } from 'lucide-react';
import {
  SHIPPING_ORIGIN_NOTICE,
  BASE_SHIPPING_TIMING_NOTICE,
  alterationShippingTimingNotice,
} from '@/config/shippingPolicy';

interface DeliveryEstimateProps {
  hasStitching: boolean;
  hasSemiStitchedVariant?: boolean;
  isMadeToOrder?: boolean;
  isUnstitched?: boolean;
  hasStitchedBlouse?: boolean;
  confirmAvailability?: boolean;
  requiresTailoringTimingConfirmation?: boolean;
  hasSelectedAlterations?: boolean;
}

export const DeliveryEstimate = ({
  hasStitching,
  hasSemiStitchedVariant = false,
  isMadeToOrder = false,
  isUnstitched = false,
  hasStitchedBlouse = false,
  confirmAvailability = false,
  requiresTailoringTimingConfirmation = false,
  hasSelectedAlterations = false,
}: DeliveryEstimateProps) => {
  const hasCustomHandling = requiresTailoringTimingConfirmation || hasSelectedAlterations || isMadeToOrder;
  const timingCopy = hasCustomHandling
    ? alterationShippingTimingNotice()
    : isUnstitched
      ? `Supplied as the listed fabric-only / unstitched selection; it is not a finished garment. ${BASE_SHIPPING_TIMING_NOTICE} Any separate local stitching before wearing is outside this shipping estimate.`
      : confirmAvailability
        ? `Confirm the selected size and availability before ordering. ${BASE_SHIPPING_TIMING_NOTICE}`
        : BASE_SHIPPING_TIMING_NOTICE;

  return (
    <div className="space-y-3 rounded-sm border border-border/50 bg-card/50 p-4">
      <div className="flex items-center gap-2 text-sm">
        <Truck className="h-4 w-4 text-primary" />
        <span className="font-medium">Availability &amp; Shipping</span>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex items-start gap-2">
          {hasCustomHandling || confirmAvailability ? (
            <Clock className="mt-0.5 h-3.5 w-3.5 text-amber-600" />
          ) : (
            <PackageCheck className="mt-0.5 h-3.5 w-3.5 text-green-700" />
          )}
          <div>
            <p className="font-medium text-foreground">
              {requiresTailoringTimingConfirmation || hasSelectedAlterations
                ? 'Alterations / finishing selected'
                : hasStitchedBlouse
                  ? 'Stitched blouse included; saree needs draping'
                  : isUnstitched
                    ? 'Unstitched fabric set'
                    : isMadeToOrder
                      ? 'Fit request — confirmation required'
                      : confirmAvailability
                        ? 'Confirm availability'
                        : 'Ready-to-Ship — stocked and ready-made sizes dispatch promptly after the quality check'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{timingCopy}</p>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <Truck className="mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
          <div>
            <p className="text-foreground">
              {SHIPPING_ORIGIN_NOTICE} Tracked shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa and Mauritius.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. USPS Standard transit can take up to 14 days after dispatch. DHL Express takes 5–6 days after dispatch, with its rate quoted at checkout. Other destinations use route-based rates shown on the Shipping page and at checkout. Tracking is sent after dispatch.
            </p>
          </div>
        </div>

        {hasStitching && !isMadeToOrder && !isUnstitched && !confirmAvailability && !requiresTailoringTimingConfirmation && !hasSelectedAlterations && (
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-3.5 w-3.5 text-amber-600" />
            <p className="text-muted-foreground">
              {hasSemiStitchedVariant ? 'Semi-stitched selections and requested Custom Fit' : 'Requested Custom Fit'}, blouse stitching, pico &amp; fall, or other finishing add up to 3 business days of handling before dispatch after complete measurements and service details are confirmed; count this handling once per outfit, not once per service. USPS Standard transit can take up to 14 days after dispatch; DHL Express transit is 5–6 days after dispatch, with its rate quoted at checkout. Confirm any fabric-piece stitching service separately; the listed construction is unchanged.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
