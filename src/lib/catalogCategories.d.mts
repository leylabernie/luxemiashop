export const CATEGORY_PRODUCT_TYPES: Record<string, string[]>;
export const CATEGORY_LABELS: Record<string, string>;
export function getPrimaryCategory(product: {productType?: string; _originalProductType?: string}): string | null;
export function getCatalogDisplayCategory(productType: string | undefined): string;
export const NEW_ARRIVAL_WINDOW_DAYS: number;
export const NEW_ARRIVALS_LIMIT: number;
export const NEW_ARRIVALS_PER_CATEGORY: number;
/** @deprecated Use NEW_ARRIVALS_PER_CATEGORY. */
export const NEW_ARRIVALS_PER_CATEGORY_LIMIT: number;
type ArrivalNode = {
  id?: string;
  handle?: string;
  createdAt?: string | null;
  publishedAt?: string | null;
  productType?: string;
  _originalProductType?: string;
  category?: string;
  status?: string;
  state?: string;
  isActive?: boolean;
  is_active?: boolean;
  active?: boolean;
};
type ArrivalProduct =
  | {node: ArrivalNode}
  | ArrivalNode;
export function getArrivalTimestamp(product: ArrivalProduct): number;
export function compareArrivalsNewestFirst<T extends ArrivalProduct>(left: T, right: T): number;
export function getNewArrivalCategory(product: ArrivalProduct): string;
export function isActiveArrival(product: ArrivalProduct): boolean;
export function selectLatestArrivals<T extends ArrivalProduct>(products: T[], now?: number, limit?: number): T[];
export function selectLatestArrivalsByCategory<T extends ArrivalProduct>(products: T[], now?: number, perCategoryLimit?: number): Map<string, T[]>;
export function selectLatestArrivalsAcrossCategories<T extends ArrivalProduct>(products: T[], now?: number, limit?: number, perCategoryLimit?: number): T[];
