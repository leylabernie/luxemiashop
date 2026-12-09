export const CATEGORY_PRODUCT_TYPES: Record<string, string[]>;
export const CATEGORY_LABELS: Record<string, string>;
export function getPrimaryCategory(product: {productType?: string; _originalProductType?: string}): string | null;
export function getCatalogDisplayCategory(productType: string | undefined): string;
export const NEW_ARRIVAL_WINDOW_DAYS: number;
export const NEW_ARRIVALS_LIMIT: number;
export const NEW_ARRIVALS_PER_CATEGORY_LIMIT: number;
type ArrivalProduct =
  | {node: {createdAt: string; productType?: string; _originalProductType?: string}}
  | {createdAt: string; productType?: string; _originalProductType?: string};
export function selectLatestArrivals<T extends ArrivalProduct>(products: T[], now?: number, limit?: number): T[];
export function selectLatestArrivalsByCategory<T extends ArrivalProduct>(products: T[], now?: number, perCategoryLimit?: number): Map<string, T[]>;
export function selectLatestArrivalsAcrossCategories<T extends ArrivalProduct>(products: T[], now?: number, limit?: number, perCategoryLimit?: number): T[];
