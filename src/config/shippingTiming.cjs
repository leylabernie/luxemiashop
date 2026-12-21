'use strict';

// Shared customer-facing delivery estimates; destination and service qualifiers matter.
const HANDLING_MIN_DAYS = 0;
const HANDLING_MAX_DAYS = 3;
// Ready-to-Ship has no separate numeric handling promise; dispatch follows QA.
const READY_TO_SHIP_HANDLING_MIN_DAYS = 0;
const READY_TO_SHIP_HANDLING_MAX_DAYS = 0;
const CUSTOM_DISPATCH_MIN_DAYS = HANDLING_MIN_DAYS;
const CUSTOM_DISPATCH_MAX_DAYS = HANDLING_MAX_DAYS;
const CUSTOM_TAILORING_PREP_MIN_DAYS = CUSTOM_DISPATCH_MIN_DAYS;
const CUSTOM_TAILORING_PREP_MAX_DAYS = CUSTOM_DISPATCH_MAX_DAYS;

// Legacy numeric aliases are retained for existing importers; the published
// ready-to-ship delivery estimate is destination and carrier specific.
const USPS_STANDARD_TRANSIT_MIN_DAYS = 5;
const USPS_STANDARD_TRANSIT_MAX_DAYS = 7;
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
  'Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx.';
const OTHER_SHIPPING_METHODS_NOTICE =
  'Other shipping methods and rates, if available for your address and order, are shown at checkout.';
const CUSTOM_HANDLING_NOTICE =
  'Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed.';

const BASE_SHIPPING_TIMING_NOTICE =
  `Orders ship from India. ${READY_TO_SHIP_DISPATCH_NOTICE} ${STANDARD_TRANSIT_NOTICE} ${CUSTOM_HANDLING_NOTICE} ${OTHER_SHIPPING_METHODS_NOTICE} Timing is an estimate, not a guarantee.`;
const SHIPPING_TIMING_NOTICE = BASE_SHIPPING_TIMING_NOTICE;
const SHIPPING_PROCESSING_NOTICE =
  `Each listing states the included pieces and supplied construction. ${READY_TO_SHIP_DISPATCH_NOTICE} ${CUSTOM_HANDLING_NOTICE}`;
const ALTERATION_TIMING_NOTICE =
  `${CUSTOM_HANDLING_NOTICE} ${OTHER_SHIPPING_METHODS_NOTICE} Dates are estimates, not guarantees.`;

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
  `Orders ship from India. ${READY_TO_SHIP_DISPATCH_NOTICE} ${STANDARD_TRANSIT_NOTICE} ${OTHER_SHIPPING_METHODS_NOTICE} ${CUSTOM_HANDLING_NOTICE} Dates are estimates, not guarantees.`;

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
  STANDARD_DISPATCH_MIN_DAYS,
  STANDARD_DISPATCH_MAX_DAYS,
  DEFAULT_READY_DISPATCH_MIN_DAYS,
  DEFAULT_READY_DISPATCH_MAX_DAYS,
  STANDARD_TRANSIT_MIN_DAYS,
  STANDARD_TRANSIT_MAX_DAYS,
  READY_TO_SHIP_DISPATCH_NOTICE,
  STANDARD_TRANSIT_NOTICE,
  OTHER_SHIPPING_METHODS_NOTICE,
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
