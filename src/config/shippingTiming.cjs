'use strict';

// Shared shipping timeline (owner-confirmed 2026-12-08). Shipping method and
// handling are separate: USPS Standard is the U.S. standard option; DHL Express
// is 5–6 days after dispatch and its rate is quoted at checkout.
const HANDLING_MIN_DAYS = 0;
const HANDLING_MAX_DAYS = 3;
// Ready-to-Ship has no separate numeric handling promise; dispatch follows QA.
const READY_TO_SHIP_HANDLING_MIN_DAYS = 0;
const READY_TO_SHIP_HANDLING_MAX_DAYS = 0;
const CUSTOM_DISPATCH_MIN_DAYS = HANDLING_MIN_DAYS;
const CUSTOM_DISPATCH_MAX_DAYS = HANDLING_MAX_DAYS;
const CUSTOM_TAILORING_PREP_MIN_DAYS = CUSTOM_DISPATCH_MIN_DAYS;
const CUSTOM_TAILORING_PREP_MAX_DAYS = CUSTOM_DISPATCH_MAX_DAYS;

// The 0-day minimum is used only for a machine-readable range; customer copy
// states the verified maximum, not a promised fastest-case transit time.
const USPS_STANDARD_TRANSIT_MIN_DAYS = 0;
const USPS_STANDARD_TRANSIT_MAX_DAYS = 14;
const DHL_EXPRESS_TRANSIT_MIN_DAYS = 5;
const DHL_EXPRESS_TRANSIT_MAX_DAYS = 6;

// Backward-compatible names for importers that mean U.S. Standard transit.
const STANDARD_TRANSIT_MIN_DAYS = USPS_STANDARD_TRANSIT_MIN_DAYS;
const STANDARD_TRANSIT_MAX_DAYS = USPS_STANDARD_TRANSIT_MAX_DAYS;
const STANDARD_DISPATCH_MIN_DAYS = HANDLING_MIN_DAYS;
const STANDARD_DISPATCH_MAX_DAYS = HANDLING_MAX_DAYS;
const DEFAULT_READY_DISPATCH_MIN_DAYS = READY_TO_SHIP_HANDLING_MIN_DAYS;
const DEFAULT_READY_DISPATCH_MAX_DAYS = READY_TO_SHIP_HANDLING_MAX_DAYS;

const READY_TO_SHIP_DISPATCH_NOTICE =
  'Ready-to-Ship means the item is stocked; ready-made sizes dispatch promptly after our 3-Point Quality Assurance Check.';
const STANDARD_TRANSIT_NOTICE =
  'For U.S. orders, USPS Standard transit can take up to 14 days after dispatch (up to two weeks in transit).';
const EXPRESS_TRANSIT_NOTICE =
  'For U.S. orders, DHL Express transit is 5–6 days after dispatch; its rate is quoted at checkout.';
const CUSTOM_HANDLING_NOTICE =
  'Semi-stitched, Custom Fit, blouse-stitching, pico & fall, and other requested finishing add up to 3 business days of handling before dispatch once complete measurements and service details are confirmed; count this handling once per outfit, not once per service.';

const BASE_SHIPPING_TIMING_NOTICE =
  `Orders ship from India. ${READY_TO_SHIP_DISPATCH_NOTICE} ${STANDARD_TRANSIT_NOTICE} ${EXPRESS_TRANSIT_NOTICE} ${CUSTOM_HANDLING_NOTICE} With the full custom-handling window, allow up to 17 days from order with USPS Standard, or about 8–9 days total with DHL Express. Timing is an estimate, not a guarantee.`;

const SHIPPING_TIMING_NOTICE = BASE_SHIPPING_TIMING_NOTICE;

const SHIPPING_PROCESSING_NOTICE =
  `Each listing states the construction supplied — fully stitched, semi-stitched, or unstitched fabric, including unstitched lehenga, blouse or dupatta pieces. ${READY_TO_SHIP_DISPATCH_NOTICE} Semi-stitched selections and requested Custom Fit, blouse stitching, pico & fall, or other finishing add up to 3 business days of handling before dispatch after complete measurements and service details are confirmed. The handling allowance is counted once per outfit, not stacked for each service.`;

const ALTERATION_TIMING_NOTICE =
  `For semi-stitched selections and requested Custom Fit, blouse stitching, pico & fall, or other finishing, allow up to 3 business days of handling before dispatch once complete measurements and service details are confirmed (counted once per outfit, not per service). For U.S. orders, USPS Standard transit can take up to 14 days after dispatch. With the full handling window, allow up to 17 days from order via USPS Standard. DHL Express transit is 5–6 days after dispatch, or about 8–9 days total with the full handling window; its rate is quoted at checkout. Dates are estimates, not guarantees.`;

const getDispatchBusinessDayRange = ({ hasAlterations = false } = {}) => (
  hasAlterations
    ? { min: HANDLING_MIN_DAYS, max: CUSTOM_DISPATCH_MAX_DAYS }
    : { min: READY_TO_SHIP_HANDLING_MIN_DAYS, max: READY_TO_SHIP_HANDLING_MAX_DAYS }
);

const formatBusinessDayRange = (min, max) =>
  min === max ? `${min} business days` : `${min}–${max} business days`;

const addBusinessDays = (startDate, businessDays) => {
  const date = new Date(startDate.getTime());
  let remaining = Math.max(0, Math.round(businessDays));
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return date;
};

const formatCalendarBusinessDayRange = (minBusinessDays, maxBusinessDays, fromDate = new Date()) => {
  const start = addBusinessDays(fromDate, minBusinessDays);
  const end = addBusinessDays(fromDate, maxBusinessDays);
  const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  return {
    startDate: start,
    endDate: end,
    startLabel: fmt.format(start),
    endLabel: fmt.format(end),
  };
};

const productShippingTimingNotice = () =>
  `Orders ship from India. ${READY_TO_SHIP_DISPATCH_NOTICE} ${STANDARD_TRANSIT_NOTICE} ${EXPRESS_TRANSIT_NOTICE} ${CUSTOM_HANDLING_NOTICE} Dates are estimates, not guarantees.`;

const alterationShippingTimingNotice = () => ALTERATION_TIMING_NOTICE;

module.exports = {
  HANDLING_MIN_DAYS,
  HANDLING_MAX_DAYS,
  READY_TO_SHIP_HANDLING_MIN_DAYS,
  READY_TO_SHIP_HANDLING_MAX_DAYS,
  CUSTOM_DISPATCH_MIN_DAYS,
  CUSTOM_DISPATCH_MAX_DAYS,
  CUSTOM_TAILORING_PREP_MIN_DAYS,
  CUSTOM_TAILORING_PREP_MAX_DAYS,
  USPS_STANDARD_TRANSIT_MIN_DAYS,
  USPS_STANDARD_TRANSIT_MAX_DAYS,
  DHL_EXPRESS_TRANSIT_MIN_DAYS,
  DHL_EXPRESS_TRANSIT_MAX_DAYS,
  STANDARD_DISPATCH_MIN_DAYS,
  STANDARD_DISPATCH_MAX_DAYS,
  DEFAULT_READY_DISPATCH_MIN_DAYS,
  DEFAULT_READY_DISPATCH_MAX_DAYS,
  STANDARD_TRANSIT_MIN_DAYS,
  STANDARD_TRANSIT_MAX_DAYS,
  READY_TO_SHIP_DISPATCH_NOTICE,
  STANDARD_TRANSIT_NOTICE,
  EXPRESS_TRANSIT_NOTICE,
  CUSTOM_HANDLING_NOTICE,
  BASE_SHIPPING_TIMING_NOTICE,
  SHIPPING_TIMING_NOTICE,
  SHIPPING_PROCESSING_NOTICE,
  ALTERATION_TIMING_NOTICE,
  getDispatchBusinessDayRange,
  formatBusinessDayRange,
  addBusinessDays,
  formatCalendarBusinessDayRange,
  productShippingTimingNotice,
  alterationShippingTimingNotice,
};
