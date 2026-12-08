export declare const HANDLING_MIN_DAYS = 0;
export declare const HANDLING_MAX_DAYS = 3;
export declare const READY_TO_SHIP_HANDLING_MIN_DAYS = 0;
export declare const READY_TO_SHIP_HANDLING_MAX_DAYS = 0;
export declare const CUSTOM_DISPATCH_MIN_DAYS = 0;
export declare const CUSTOM_DISPATCH_MAX_DAYS = 3;
export declare const CUSTOM_TAILORING_PREP_MIN_DAYS = 0;
export declare const CUSTOM_TAILORING_PREP_MAX_DAYS = 3;
export declare const USPS_STANDARD_TRANSIT_MIN_DAYS = 0;
export declare const USPS_STANDARD_TRANSIT_MAX_DAYS = 14;
export declare const DHL_EXPRESS_TRANSIT_MIN_DAYS = 5;
export declare const DHL_EXPRESS_TRANSIT_MAX_DAYS = 6;
export declare const STANDARD_DISPATCH_MIN_DAYS = 0;
export declare const STANDARD_DISPATCH_MAX_DAYS = 3;
export declare const DEFAULT_READY_DISPATCH_MIN_DAYS = 0;
export declare const DEFAULT_READY_DISPATCH_MAX_DAYS = 0;
export declare const STANDARD_TRANSIT_MIN_DAYS = 0;
export declare const STANDARD_TRANSIT_MAX_DAYS = 14;

export declare const READY_TO_SHIP_DISPATCH_NOTICE: string;
export declare const STANDARD_TRANSIT_NOTICE: string;
export declare const EXPRESS_TRANSIT_NOTICE: string;
export declare const CUSTOM_HANDLING_NOTICE: string;
export declare const BASE_SHIPPING_TIMING_NOTICE: string;
export declare const SHIPPING_TIMING_NOTICE: string;
export declare const SHIPPING_PROCESSING_NOTICE: string;
export declare const ALTERATION_TIMING_NOTICE: string;

export declare function getDispatchBusinessDayRange(options?: {
  hasAlterations?: boolean;
}): { min: number; max: number };
export declare function formatBusinessDayRange(min: number, max: number): string;
export declare function addBusinessDays(startDate: Date, businessDays: number): Date;
export declare function formatCalendarBusinessDayRange(
  minBusinessDays: number,
  maxBusinessDays: number,
  fromDate?: Date,
): { startDate: Date; endDate: Date; startLabel: string; endLabel: string };
export declare function productShippingTimingNotice(): string;
export declare function alterationShippingTimingNotice(): string;
