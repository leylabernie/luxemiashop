import { Truck, Clock, PackageCheck } from 'lucide-react';
import {
  SHIPPING_ORIGIN_NOTICE,
  BASE_SHIPPING_TIMING_NOTICE,
  STANDARD_TRANSIT_NOTICE,
  OTHER_SHIPPING_METHODS_NOTICE,
  US_SHIPPING_RATE_NOTICE,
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
      ? `Supplied as fabric only; it is not a finished garment. ${BASE_SHIPPING_TIMING_NOTICE} Any separate local stitching before wearing is outside this shipping estimate.`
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
                    ? 'Fabric-only set'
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
              {US_SHIPPING_RATE_NOTICE} {STANDARD_TRANSIT_NOTICE} {OTHER_SHIPPING_METHODS_NOTICE} Tracking is sent after dispatch.
            </p>
          </div>
        </div>

        {hasStitching && !isMadeToOrder && !isUnstitched && !confirmAvailability && !requiresTailoringTimingConfirmation && !hasSelectedAlterations && (
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-3.5 w-3.5 text-amber-600" />
            <p className="text-muted-foreground">
              {hasSemiStitchedVariant ? 'Selected finishing and requested Custom Fit. ' : ''}{alterationShippingTimingNotice()} Confirm any fabric-piece stitching service separately; the listed construction is unchanged.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
