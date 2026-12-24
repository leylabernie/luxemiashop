export interface VariantSelectionNode {
  id: string;
  availableForSale?: boolean;
}

export interface VariantSelectionEdge<T extends VariantSelectionNode> {
  node: T;
}

/**
 * Return true only when the URL actually contains a variant parameter.
 * `null` and `undefined` mean no parameter; an empty string is an explicit,
 * invalid selection and must not be treated as a request for the default.
 */
export function hasExplicitVariantId(requestedId: string | null | undefined): requestedId is string {
  return requestedId !== null && requestedId !== undefined;
}

/**
 * Resolve an explicit variant reference without substituting another edge.
 * Shopify merchant links commonly use the numeric suffix, while the local
 * jewelry/Bridal preview catalogs use non-numeric SKU suffixes. Both forms are
 * accepted only when the complete ID or final `/`-delimited segment matches an
 * actual edge. Availability is deliberately not part of matching.
 */
export function findRequestedVariant<T extends VariantSelectionNode>(
  edges: Array<VariantSelectionEdge<T>>,
  requestedId: string | null | undefined,
): T | undefined {
  if (!hasExplicitVariantId(requestedId) || requestedId.length === 0) return undefined;
  return edges.find(({ node }) =>
    node.id === requestedId || node.id.endsWith(`/${requestedId}`)
  )?.node;
}

/** Select the exact requested edge, or the normal default only when absent. */
export function selectVariantForRequest<T extends VariantSelectionNode>(
  edges: Array<VariantSelectionEdge<T>>,
  requestedId: string | null | undefined,
): T | undefined {
  if (hasExplicitVariantId(requestedId)) return findRequestedVariant(edges, requestedId);
  return edges.find(({ node }) => node.availableForSale !== false)?.node ?? edges[0]?.node;
}

/** A complete authoritative variant list can prove an explicit ID is absent. */
export class VariantNotFoundError extends Error {
  readonly variantId: string;

  constructor(variantId: string) {
    super(`Shopify variant not found: ${variantId || '(empty)'}`);
    this.name = 'VariantNotFoundError';
    this.variantId = variantId;
  }
}
