import {
  HANDLING_MIN_DAYS,
  HANDLING_MAX_DAYS,
  READY_TO_SHIP_HANDLING_MIN_DAYS,
  READY_TO_SHIP_HANDLING_MAX_DAYS,
  CUSTOM_DISPATCH_MIN_DAYS,
  CUSTOM_DISPATCH_MAX_DAYS,
  USPS_STANDARD_TRANSIT_MIN_DAYS,
  USPS_STANDARD_TRANSIT_MAX_DAYS,
  DHL_EXPRESS_TRANSIT_MIN_DAYS,
  DHL_EXPRESS_TRANSIT_MAX_DAYS,
  BASE_SHIPPING_TIMING_NOTICE,
  ALTERATION_TIMING_NOTICE,
  SHIPPING_TIMING_NOTICE,
  SHIPPING_PROCESSING_NOTICE,
  READY_TO_SHIP_DISPATCH_NOTICE,
  STANDARD_TRANSIT_NOTICE,
  EXPRESS_TRANSIT_NOTICE,
  CUSTOM_HANDLING_NOTICE,
  getDispatchBusinessDayRange,
  formatBusinessDayRange,
  addBusinessDays,
  formatCalendarBusinessDayRange,
  productShippingTimingNotice,
  alterationShippingTimingNotice,
} from './shippingTiming.cjs';

export const SHIPPING_COUNTRIES = ['US', 'CA', 'GB', 'AU', 'NZ', 'ZA', 'MU'] as const;

export const US_STANDARD_SHIPPING_RATE = 14.99;
export const US_FREE_SHIPPING_THRESHOLD = 150;

// U.S. handling and transit are separate. Standard is USPS; DHL Express is
// quoted at checkout and is intentionally not assigned a rate here.
export const US_HANDLING_MIN_DAYS = HANDLING_MIN_DAYS;
export const US_HANDLING_MAX_DAYS = HANDLING_MAX_DAYS;
export const US_READY_STOCK_DISPATCH_MIN_DAYS = READY_TO_SHIP_HANDLING_MIN_DAYS;
export const US_READY_STOCK_DISPATCH_MAX_DAYS = READY_TO_SHIP_HANDLING_MAX_DAYS;
export const US_STANDARD_TRANSIT_MIN_DAYS = USPS_STANDARD_TRANSIT_MIN_DAYS;
export const US_STANDARD_TRANSIT_MAX_DAYS = USPS_STANDARD_TRANSIT_MAX_DAYS;
export const US_EXPRESS_TRANSIT_MIN_DAYS = DHL_EXPRESS_TRANSIT_MIN_DAYS;
export const US_EXPRESS_TRANSIT_MAX_DAYS = DHL_EXPRESS_TRANSIT_MAX_DAYS;

export {
  HANDLING_MIN_DAYS,
  HANDLING_MAX_DAYS,
  READY_TO_SHIP_HANDLING_MIN_DAYS,
  READY_TO_SHIP_HANDLING_MAX_DAYS,
  CUSTOM_DISPATCH_MIN_DAYS,
  CUSTOM_DISPATCH_MAX_DAYS,
  USPS_STANDARD_TRANSIT_MIN_DAYS,
  USPS_STANDARD_TRANSIT_MAX_DAYS,
  DHL_EXPRESS_TRANSIT_MIN_DAYS,
  DHL_EXPRESS_TRANSIT_MAX_DAYS,
  BASE_SHIPPING_TIMING_NOTICE,
  ALTERATION_TIMING_NOTICE,
  SHIPPING_TIMING_NOTICE,
  SHIPPING_PROCESSING_NOTICE,
  READY_TO_SHIP_DISPATCH_NOTICE,
  STANDARD_TRANSIT_NOTICE,
  EXPRESS_TRANSIT_NOTICE,
  CUSTOM_HANDLING_NOTICE,
  getDispatchBusinessDayRange,
  formatBusinessDayRange,
  addBusinessDays,
  formatCalendarBusinessDayRange,
  productShippingTimingNotice,
  alterationShippingTimingNotice,
};

export interface DeliveryWindowTier {
  id: string;
  category: string;
  processingWindow: string;
  transitWindow: string;
  totalWindow: string;
  notes: string;
}

export const DELIVERY_WINDOW_TIERS: DeliveryWindowTier[] = [
  {
    id: 'ready-to-ship',
    category: 'Ready-to-Ship (stocked, ready-made sizes)',
    processingWindow: 'Dispatch promptly after the 3-Point Quality Assurance Check; no fixed handling duration is promised',
    transitWindow: 'U.S. USPS Standard: up to 14 days after dispatch; DHL Express: 5–6 days after dispatch',
    totalWindow: 'Transit estimates begin at dispatch; no fixed order-to-door window is promised for ready-made sizes',
    notes: 'Ready to Ship means stocked and ready-made, not same-day dispatch. DHL Express rate is quoted at checkout.',
  },
  {
    id: 'custom-tailored',
    category: 'Semi-stitched, Custom Fit, blouse stitching, pico & fall, or other finishing',
    processingWindow: 'Up to 3 business days of handling before dispatch after complete measurements and service details are confirmed',
    transitWindow: 'U.S. USPS Standard: up to 14 days after dispatch; DHL Express: 5–6 days after dispatch',
    totalWindow: 'Up to 17 days from order via USPS Standard; about 8–9 days total via DHL Express with the full handling window',
    notes: 'Count handling once per outfit, not once per service. DHL Express rate is quoted at checkout; estimates are not guarantees.',
  },
];

export interface UsDeliveryWindowOptions {
  hasAlterations?: boolean;
  isMadeToOrder?: boolean;
  confirmAvailability?: boolean;
}

/** Concise U.S. handling + method-specific transit copy; no invented dates. */
export function usDeliveryWindowNotice({
  hasAlterations = false,
  isMadeToOrder = false,
  confirmAvailability = false,
}: UsDeliveryWindowOptions = {}): string {
  if (confirmAvailability || isMadeToOrder || hasAlterations) {
    return `${confirmAvailability || isMadeToOrder ? 'Confirm size and availability before ordering. ' : ''}${ALTERATION_TIMING_NOTICE}`;
  }
  return `${READY_TO_SHIP_DISPATCH_NOTICE} ${STANDARD_TRANSIT_NOTICE} ${EXPRESS_TRANSIT_NOTICE} ${CUSTOM_HANDLING_NOTICE} Dates are estimates, not guarantees.`;
}

export interface ShippingZonePolicy {
  id: string;
  name: string;
  countries: readonly string[];
  standardRate: number;
  freeShippingThreshold: number | null;
  duties: string;
}

// Owner-confirmed U.S. customer-facing import policy.
export const US_IMPORT_COVERAGE_NOTICE = 'For US deliveries, no tariffs or import fees are collected at your doorstep. Applicable sales tax is calculated at checkout.';
export const NON_US_IMPORT_NOTICE = 'Outside the United States, the customer is responsible for duties, import taxes, brokerage and carrier fees unless checkout explicitly states that they are included.';
export const DESTINATION_IMPORT_NOTICE = `${US_IMPORT_COVERAGE_NOTICE} ${NON_US_IMPORT_NOTICE}`;

export const SHIPPING_ZONES: readonly ShippingZonePolicy[] = [
  {
    id: 'us',
    name: 'United States',
    countries: ['US'],
    standardRate: 14.99,
    freeShippingThreshold: 150,
    duties: US_IMPORT_COVERAGE_NOTICE,
  },
  {
    id: 'canada-uk',
    name: 'Canada & United Kingdom',
    countries: ['CA', 'GB'],
    standardRate: 24.99,
    freeShippingThreshold: 299,
    duties: 'Duties, import taxes, brokerage and carrier fees may apply unless checkout states otherwise.',
  },
  {
    id: 'australia-new-zealand',
    name: 'Australia & New Zealand',
    countries: ['AU', 'NZ'],
    standardRate: 29.99,
    freeShippingThreshold: 349,
    duties: 'Duties, import taxes, brokerage and carrier fees may apply unless checkout states otherwise.',
  },
  {
    id: 'south-africa',
    name: 'South Africa',
    countries: ['ZA'],
    standardRate: 49.99,
    freeShippingThreshold: null,
    duties: 'Duties, import taxes, brokerage and carrier fees may apply unless checkout states otherwise.',
  },
  {
    id: 'mauritius',
    name: 'Mauritius',
    countries: ['MU'],
    standardRate: 59.99,
    freeShippingThreshold: null,
    duties: 'Duties, import taxes, brokerage and carrier fees may apply unless checkout states otherwise.',
  },
] as const;

export const SHIPPING_DESTINATION_NAMES =
  'the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius';

export const SUPPORTED_DESTINATION_LIST = SHIPPING_DESTINATION_NAMES;

export const SHIPPING_POLICY_SUMMARY =
  'Tracked shipping is available to seven countries. For U.S. orders, USPS Standard transit can take up to 14 days after dispatch; DHL Express takes 5–6 days after dispatch and is quoted at checkout. Ready-to-Ship ready-made sizes dispatch promptly after the 3-Point Quality Assurance Check. Requested Custom Fit, semi-stitched selections, blouse stitching, pico & fall, or other finishing add up to 3 business days of handling before dispatch after complete measurements and service details are confirmed; count handling once per outfit, not once per service. With the full handling window, allow up to 17 days from order via USPS Standard or about 8–9 days via DHL Express. Timing is an estimate, not a guarantee. U.S. Standard shipping is $14.99 below $150; orders at $150+ may qualify for free shipping after discounts, with eligibility confirmed at checkout. Canada and the UK are $24.99 below $299; orders at $299+ may qualify for free standard shipping, with eligibility confirmed at checkout. Australia and New Zealand are $29.99 below $349; orders at $349+ may qualify for free standard shipping, with eligibility confirmed at checkout. South Africa is $49.99 and Mauritius is $59.99 per order.';

export const SHIPPING_ORIGIN_NOTICE = 'Orders ship from India.';

export const SHIPPING_CONSOLIDATION_NOTICE =
  'Multi-item orders are normally consolidated into one shipment after every item is ready. DHL Express is shown at checkout where available; its rate is quoted there. Contact LuxeMia before ordering for a separately quoted split shipment.';

export function formatShippingThreshold(zone: ShippingZonePolicy): string {
  if (!zone.freeShippingThreshold) return 'Flat standard rate per order';
  return `May qualify for free standard shipping at $${zone.freeShippingThreshold}+ USD (after discounts; checkout confirms eligibility)`;
}
