/**
 * Keep merchant images separate from display-only thumbnail sizing.
 *
 * Storefront Image.url (without transform arguments) is already the original
 * asset. Imported/cached URLs can still carry legacy Shopify size suffixes or
 * CDN transforms: remove those before requesting our existing 1500px JPEG.
 * Shopify will not add real detail to a smaller source photograph.
 */
const SHOPIFY_IMAGE_HOST = /^(?:cdn\.shopify\.com|[a-z0-9][a-z0-9-]*\.myshopify\.com)$/i;
const LEGACY_SHOPIFY_IMAGE_SIZE =
  /_(?:pico|icon|thumb|small|compact|medium|large|grande|master|\d{1,4}x\d{0,4}|x\d{1,4})(?:_crop_(?:top|center|bottom|left|right))?(?:@[23]x)?(?:\.progressive)?(\.(?:jpe?g|png|gif|webp|avif))$/i;
const IMAGE_TRANSFORM_PARAMS = new Set([
  'width',
  'height',
  'maxwidth',
  'maxheight',
  'crop',
  'pad',
  'scale',
  'dpr',
  'fit',
  'quality',
  'format',
]);

export function normalizeShopifyMerchantImageUrl(rawUrl: string): string {
  let imageUrl: URL;
  try {
    imageUrl = new URL(rawUrl);
  } catch {
    return rawUrl;
  }
  if (!/^https?:$/.test(imageUrl.protocol) || !SHOPIFY_IMAGE_HOST.test(imageUrl.hostname)) {
    return rawUrl;
  }

  imageUrl.pathname = imageUrl.pathname.replace(LEGACY_SHOPIFY_IMAGE_SIZE, '$1');
  // URLSearchParams preserves ?v= even when a removed transform was the first
  // parameter; string replacements could turn that version into part of a path.
  for (const key of Array.from(imageUrl.searchParams.keys())) {
    if (IMAGE_TRANSFORM_PARAMS.has(key.toLowerCase().replace(/_/g, ''))) {
      imageUrl.searchParams.delete(key);
    }
  }
  imageUrl.searchParams.set('width', '1500');
  imageUrl.searchParams.set('quality', '90');
  imageUrl.searchParams.set('format', 'jpg');
  imageUrl.hash = '';
  return imageUrl.toString();
}
