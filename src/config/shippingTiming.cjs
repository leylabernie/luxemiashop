'use strict';

// Single source of truth for shipping timing copy and numbers (approved by the
// store owner 2026-11-27). Business days, shipping from India via DHL/FedEx.
//   Ready-to-Ship, standard sizes: dispatch 1–2 + transit 5–7 = 6–9 total
//   Custom sizes / alterations:    dispatch 3–5 + transit 5–7 = 8–12 total
const STANDARD_DISPATCH_MIN_DAYS = 1;
const STANDARD_DISPATCH_MAX_DAYS = 2;
const DEFAULT_READY_DISPATCH_MIN_DAYS = STANDARD_DISPATCH_MIN_DAYS;
const DEFAULT_READY_DISPATCH_MAX_DAYS = STANDARD_DISPATCH_MAX_DAYS;
const STANDARD_TRANSIT_MIN_DAYS = 5;
const STANDARD_TRANSIT_MAX_DAYS = 7;

const READY_TO_SHIP_TOTAL_MIN_DAYS = STANDARD_DISPATCH_MIN_DAYS + STANDARD_TRANSIT_MIN_DAYS;
const READY_TO_SHIP_TOTAL_MAX_DAYS = STANDARD_DISPATCH_MAX_DAYS + STANDARD_TRANSIT_MAX_DAYS;

const CUSTOM_DISPATCH_MIN_DAYS = 3;
const CUSTOM_DISPATCH_MAX_DAYS = 5;
// Legacy names kept for existing importers: they now describe custom-size dispatch.
const CUSTOM_TAILORING_PREP_MIN_DAYS = CUSTOM_DISPATCH_MIN_DAYS;
const CUSTOM_TAILORING_PREP_MAX_DAYS = CUSTOM_DISPATCH_MAX_DAYS;
const CUSTOM_TAILORED_TOTAL_MIN_DAYS = CUSTOM_DISPATCH_MIN_DAYS + STANDARD_TRANSIT_MIN_DAYS;
const CUSTOM_TAILORED_TOTAL_MAX_DAYS = CUSTOM_DISPATCH_MAX_DAYS + STANDARD_TRANSIT_MAX_DAYS;

const READY_TOTAL_LABEL = `${READY_TO_SHIP_TOTAL_MIN_DAYS}–${READY_TO_SHIP_TOTAL_MAX_DAYS}`;
const CUSTOM_TOTAL_LABEL = `${CUSTOM_TAILORED_TOTAL_MIN_DAYS}–${CUSTOM_TAILORED_TOTAL_MAX_DAYS}`;

const BASE_SHIPPING_TIMING_NOTICE =
  `Orders ship from India. Ready-to-Ship items in standard sizes dispatch in 1–2 business days after our 3-Point Quality Assurance Check and arrive in ${READY_TOTAL_LABEL} business days total to the US, UK & Canada via tracked DHL/FedEx (5–7 business days of transit after dispatch). Delivery dates are estimates and are not guaranteed.`;

const SHIPPING_TIMING_NOTICE =
  `Orders ship from India. Ready-to-Ship items in standard sizes dispatch in 1–2 business days after our 3-Point Quality Assurance Check and arrive in ${READY_TOTAL_LABEL} business days total to the US, UK & Canada via tracked DHL/FedEx. Custom sizes and alteration requests dispatch in 3–5 business days once measurements are confirmed (${CUSTOM_TOTAL_LABEL} business days total including 5–7 business days of transit). Express options, when offered, are separately quoted and confirmed before ordering. Delivery dates are estimates and are not guaranteed.`;

const SHIPPING_PROCESSING_NOTICE =
  `Each listing states the construction actually supplied — fully stitched, semi-stitched, or unstitched fabric, including unstitched lehenga, blouse or dupatta pieces. Ready-to-Ship pieces in standard sizes dispatch in 1–2 business days after our 3-Point Quality Assurance Check (${READY_TOTAL_LABEL} business days total to US/UK/CA via DHL/FedEx); custom sizes and requested alterations or finishing dispatch in 3–5 business days (${CUSTOM_TOTAL_LABEL} business days total, counted once per outfit, not stacked per service, after complete measurements and service details are confirmed).`;

const ALTERATION_TIMING_NOTICE =
  `Custom size / alteration timeline: ${CUSTOM_TOTAL_LABEL} business days total (3–5 business days to dispatch, counted once per outfit not per service, after complete measurements and service details are confirmed, plus 5–7 business days of tracked DHL/FedEx transit). Delivery dates are estimates and are not guaranteed.`;

const normalizeExplicitDays = (shipsWithinDays) =>
  Number.isFinite(shipsWithinDays) && Number(shipsWithinDays) > 0 ? Number(shipsWithinDays) : null;

const getDispatchBusinessDayRange = ({ shipsWithinDays, hasAlterations = false } = {}) => {
  const explicit = normalizeExplicitDays(shipsWithinDays);
  if (hasAlterations) {
    // Custom sizes dispatch in 3–5 business days; an item that already needs
    // longer than that keeps its own (longer) listed dispatch time.
    return {
      min: Math.max(CUSTOM_DISPATCH_MIN_DAYS, explicit || 0),
      max: Math.max(CUSTOM_DISPATCH_MAX_DAYS, explicit || 0),
    };
  }
  if (!explicit) {
    return { min: DEFAULT_READY_DISPATCH_MIN_DAYS, max: DEFAULT_READY_DISPATCH_MAX_DAYS };
  }
  return { min: explicit, max: explicit };
};

const getEstimatedTotalDeliveryBusinessDayRange = ({ shipsWithinDays, hasAlterations = false } = {}) => {
  const explicit = normalizeExplicitDays(shipsWithinDays);
  if (hasAlterations) {
    const dispatch = getDispatchBusinessDayRange({ shipsWithinDays: explicit, hasAlterations: true });
    return {
      min: dispatch.min + STANDARD_TRANSIT_MIN_DAYS,
      max: dispatch.max + STANDARD_TRANSIT_MAX_DAYS,
    };
  }
  if (!explicit) {
    return {
      min: READY_TO_SHIP_TOTAL_MIN_DAYS,
      max: READY_TO_SHIP_TOTAL_MAX_DAYS,
    };
  }
  return {
    min: explicit + STANDARD_TRANSIT_MIN_DAYS,
    max: explicit + STANDARD_TRANSIT_MAX_DAYS,
  };
};

const formatBusinessDayRange = (min, max) =>
  min === max ? `${min} business days` : `${min}–${max} business days`;

const addBusinessDays = (startDate, businessDays) => {
  const date = new Date(startDate.getTime());
  let remaining = Math.max(0, Math.round(businessDays));
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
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

const productShippingTimingNotice = (shipsWithinDays) => {
  const explicit = normalizeExplicitDays(shipsWithinDays);
  if (!explicit) return BASE_SHIPPING_TIMING_NOTICE;
  const totalMin = explicit + STANDARD_TRANSIT_MIN_DAYS;
  const totalMax = explicit + STANDARD_TRANSIT_MAX_DAYS;
  return (
    'Orders ship from India. Ships within ' +
    explicit +
    ' business days without alterations; tracked DHL/FedEx transit is approximately ' +
    STANDARD_TRANSIT_MIN_DAYS +
    '–' +
    STANDARD_TRANSIT_MAX_DAYS +
    ' business days after dispatch (' +
    totalMin +
    '–' +
    totalMax +
    ' business days total). Custom sizes or alteration selections dispatch in 3–5 business days (' + CUSTOM_TOTAL_LABEL + ' business days total) after required details are confirmed. Delivery dates are estimates and are not guaranteed.'
  );
};

const alterationShippingTimingNotice = (shipsWithinDays) => {
  const explicit = normalizeExplicitDays(shipsWithinDays);
  if (!explicit) return ALTERATION_TIMING_NOTICE;
  const dispatch = getDispatchBusinessDayRange({ shipsWithinDays: explicit, hasAlterations: true });
  const range = getEstimatedTotalDeliveryBusinessDayRange({
    shipsWithinDays: explicit,
    hasAlterations: true,
  });
  return (
    'Orders ship from India. With requested alterations or finishing, allow ' +
    (dispatch.min === dispatch.max ? String(dispatch.min) : dispatch.min + '–' + dispatch.max) +
    ' business days before dispatch (counted once per outfit, not per service) plus tracked DHL/FedEx transit (' +
    range.min +
    '–' +
    range.max +
    ' business days total after complete measurements and service details are confirmed). Delivery dates are estimates and are not guaranteed.'
  );
};

module.exports = {
  STANDARD_DISPATCH_MIN_DAYS,
  STANDARD_DISPATCH_MAX_DAYS,
  DEFAULT_READY_DISPATCH_MIN_DAYS,
  DEFAULT_READY_DISPATCH_MAX_DAYS,
  STANDARD_TRANSIT_MIN_DAYS,
  STANDARD_TRANSIT_MAX_DAYS,
  READY_TO_SHIP_TOTAL_MIN_DAYS,
  READY_TO_SHIP_TOTAL_MAX_DAYS,
  CUSTOM_TAILORING_PREP_MIN_DAYS,
  CUSTOM_TAILORING_PREP_MAX_DAYS,
  CUSTOM_TAILORED_TOTAL_MIN_DAYS,
  CUSTOM_TAILORED_TOTAL_MAX_DAYS,
  CUSTOM_DISPATCH_MIN_DAYS,
  CUSTOM_DISPATCH_MAX_DAYS,
  BASE_SHIPPING_TIMING_NOTICE,
  SHIPPING_TIMING_NOTICE,
  SHIPPING_PROCESSING_NOTICE,
  ALTERATION_TIMING_NOTICE,
  getDispatchBusinessDayRange,
  getEstimatedTotalDeliveryBusinessDayRange,
  formatBusinessDayRange,
  addBusinessDays,
  formatCalendarBusinessDayRange,
  productShippingTimingNotice,
  alterationShippingTimingNotice,
};
