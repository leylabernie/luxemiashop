import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHash } from 'node:crypto';
import { META_PILOT_PRODUCTS, getMetaPilotProduct, verifyMetaPilotVariant, type MetaPilotNativeVariant } from '../src/lib/metaPilot.js';
import { collectRemainingNodePages } from '../src/lib/shopifyVariantPagination.js';

export interface MetaCatalogProduct {
  handle: string;
  title: string;
  description: string;
  availableForSale: boolean;
  images: { nodes: Array<{ url: string }> };
  priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
}
interface CatalogPage { nodes: MetaCatalogProduct[]; pageInfo: { hasNextPage: boolean; endCursor: string | null }; }
interface CatalogPayload { errors?: unknown[]; data?: { products?: CatalogPage }; }
interface PilotVariant extends MetaPilotNativeVariant { availableForSale: boolean; image: { url: string } | null; }
interface PilotProduct { id?: string; handle: string; variants: { nodes: PilotVariant[]; pageInfo: { hasNextPage: boolean; endCursor?: string | null } }; }
interface PilotPayload { errors?: unknown[]; data?: { product?: PilotProduct | null }; }
const query = `query($after:String){products(first:100,after:$after){nodes{id handle title description availableForSale images(first:1){nodes{url}} priceRange{minVariantPrice{amount currencyCode}}} pageInfo{hasNextPage endCursor}}}`;
const pilotQuery = `query($handle:String!){product(handle:$handle){id handle variants(first:100){nodes{id availableForSale requiresComponents price{amount currencyCode} selectedOptions{name value} image{url}} pageInfo{hasNextPage endCursor}}}}`;
const pilotVariantsQuery = `query($handle:String!,$after:String!){product(handle:$handle){id handle variants(first:100,after:$after){nodes{id availableForSale requiresComponents price{amount currencyCode} selectedOptions{name value} image{url}} pageInfo{hasNextPage endCursor}}}}`;
export const META_CATALOG_FIELDS = ['id','title','description','availability','condition','price','link','image_link','brand','item_group_id','size','color'];
const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;

/** All nine historical fields remain identical for every non-pilot product. */
export function metaCatalogRows(product: MetaCatalogProduct, pilot?: PilotProduct): string[][] {
  if (product.handle === 'luxemia-tailoring-saree-finishing-add-ons') return [];
  const family = getMetaPilotProduct(product.handle);
  const image = product.images.nodes[0]?.url;
  const title = product.title.slice(0,150);
  const description = (product.description || product.title).slice(0,5000);
  if (family) {
    if (!pilot || pilot.handle !== product.handle || pilot.variants.pageInfo.hasNextPage) throw new Error('Meta pilot product data incomplete');
    return family.variants.map(approved => {
      const matches = pilot.variants.nodes.filter(value => value.id === approved.variantId);
      if (matches.length !== 1) throw new Error('Meta pilot variant missing or duplicated');
      const variant = matches[0];
      verifyMetaPilotVariant(product.handle, variant);
      const variantImage = variant.image?.url || image;
      if (!variantImage) throw new Error('Meta pilot image missing');
      return [approved.contentId,title,description,product.availableForSale && variant.availableForSale ? 'in stock' : 'out of stock','new',`${Number(variant.price.amount).toFixed(2)} ${variant.price.currencyCode}`,`https://luxemia.shop/product/${product.handle}?variant=${approved.variantId.split('/').pop()}`,variantImage,'LuxeMia',family.handle,approved.size,approved.color];
    });
  }
  const price = product.priceRange.minVariantPrice;
  if (!image || Number(price.amount) <= 0) throw new Error('Catalog product missing required data');
  const id = product.handle.length <= 100 ? product.handle : `lm-${createHash('sha256').update(product.handle).digest('hex').slice(0,24)}`;
  return [[id,title,description,product.availableForSale ? 'in stock' : 'out of stock','new',`${Number(price.amount).toFixed(2)} ${price.currencyCode}`,`https://luxemia.shop/product/${product.handle}`,image,'LuxeMia','','','']];
}
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).end();
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN || process.env.VITE_SHOPIFY_STOREFRONT_TOKEN;
  if (!token) return res.status(503).send('Catalog temporarily unavailable');
  try {
    const read = async (operation: string, variables: Record<string, string | null>): Promise<unknown> => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch('https://lovable-project-zlh0w.myshopify.com/api/2025-10/graphql.json', {
            method:'POST',headers:{'Content-Type':'application/json','X-Shopify-Storefront-Access-Token':token},
            body:JSON.stringify({query:operation,variables}),signal:AbortSignal.timeout(15000),
          });
          if (!response.ok) {
            if (attempt === 0 && (response.status === 429 || response.status >= 500)) continue;
            throw new Error(`Shopify catalog request failed (${response.status})`);
          }
          return await response.json();
        } catch (err) {
          if (attempt === 1) throw err;
        }
      }
      throw new Error('Shopify catalog request failed');
    };
    const pilots = new Map<string, PilotProduct>();
    for (const family of META_PILOT_PRODUCTS) {
      const payload = await read(pilotQuery, {handle:family.handle}) as PilotPayload;
      if (payload.errors) throw new Error('Meta pilot source unavailable');
      if (!payload.data?.product) {
        // Pilot family retired/archived in Shopify: Storefront returns null.
        // Skip that family instead of 503-ing the whole feed — Meta would
        // otherwise keep serving its last stale import indefinitely.
        console.error('[meta-catalog] pilot product not in Shopify, skipping family', family.handle);
        continue;
      }
      const product = payload.data.product;
      if (product.handle !== family.handle) throw new Error('Meta pilot source unavailable');
      if (product.variants.pageInfo.hasNextPage && !product.id) throw new Error('Meta pilot parent identity is incomplete');
      const variants = await collectRemainingNodePages(product.variants, async (after) => {
        const page = await read(pilotVariantsQuery, { handle: family.handle, after }) as PilotPayload;
        if (page.errors?.length || !page.data?.product) throw new Error('Meta pilot variant page unavailable');
        const nextProduct = page.data.product;
        if (nextProduct.handle !== family.handle || (product.id && nextProduct.id !== product.id)) {
          throw new Error('Meta pilot parent changed during variant pagination');
        }
        return nextProduct.variants;
      });
      pilots.set(family.handle, { ...product, variants });
    }
    const rows: string[][] = [];
    const seenPilots = new Set<string>();
    const seenHandles = new Set<string>();
    const visitedCursors = new Set<string>();
    let after: string | null = null;
    let completed = false;
    for (let page = 0; page < 100; page++) {
      const payload = await read(query,{after}) as CatalogPayload;
      if (payload.errors || !payload.data?.products) throw new Error('Shopify catalog response invalid');
      const products = payload.data.products;
      if (!Array.isArray(products.nodes) || typeof products.pageInfo?.hasNextPage !== 'boolean'
        || (products.pageInfo.endCursor !== undefined && products.pageInfo.endCursor !== null
          && typeof products.pageInfo.endCursor !== 'string')) {
        throw new Error('Shopify catalog response invalid');
      }
      for (const product of products.nodes) {
        if (!product || typeof product.handle !== 'string' || !product.handle || seenHandles.has(product.handle)) {
          throw new Error('Duplicate or missing Meta catalog product');
        }
        seenHandles.add(product.handle);
        if (getMetaPilotProduct(product.handle)) {
          if (seenPilots.has(product.handle)) throw new Error('Duplicate Meta pilot product');
          seenPilots.add(product.handle);
        }
        try {
          rows.push(...metaCatalogRows(product,pilots.get(product.handle)));
        } catch (err) {
          // A pilot mismatch still fails closed (exact-variant validation),
          // but one invalid ordinary product must not kill the whole feed.
          if (getMetaPilotProduct(product.handle)) throw err;
          console.error('[meta-catalog] skipping invalid product', product.handle, err instanceof Error ? err.message : '');
        }
      }
      if (!products.pageInfo.hasNextPage) {
        completed = true;
        break;
      }
      const nextCursor = products.pageInfo.endCursor;
      if (page === 99 || !nextCursor || nextCursor === after || visitedCursors.has(nextCursor)) {
        throw new Error('Catalog pagination incomplete');
      }
      visitedCursors.add(nextCursor);
      after = nextCursor;
    }
    if (!completed || !rows.length || seenPilots.size !== pilots.size) throw new Error('Catalog incomplete');
    res.setHeader('Content-Type','text/csv; charset=utf-8');
    // Meta's checkout validator compares the imported item title with Shopify's
    // checkout line item. Never let Vercel serve a previous catalog title while
    // that validation is running; the consumer can still cache its own import.
    res.setHeader('Cache-Control','no-store, max-age=0, must-revalidate');
    res.setHeader('X-Catalog-Products',String(rows.length));
    res.setHeader('X-Robots-Tag','noindex');
    return res.status(200).send([META_CATALOG_FIELDS,...rows].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n');
  } catch (error) {
    console.error('[meta-catalog]', error instanceof Error ? error.message : 'Catalog generation failed');
    return res.status(503).send('Catalog temporarily unavailable; retry later');
  }
}
