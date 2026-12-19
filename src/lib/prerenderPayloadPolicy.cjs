'use strict';

const fs = require('node:fs');
const path = require('node:path');

// These routes previously emitted an oversized combination of product cards,
// a full product hydration payload, and a near-complete duplicate link list.
// Keep a useful initial assortment while the client refreshes the full catalog;
// every active product remains discoverable from the sitemap and live category.
const COMPACT_PRERENDER_ROUTES = new Set([
  '/collections/eid-outfits',
  '/menswear',
  '/collections',
  '/indian-ethnic-wear-usa',
]);

const COMPACT_PRODUCT_CARD_LIMIT = 8;
const COMPACT_OVERFLOW_LINK_LIMIT = 48;
const MAX_COMPACT_HTML_BYTES = 150 * 1024;

function isCompactPrerenderRoute(routePath) {
  return COMPACT_PRERENDER_ROUTES.has(routePath);
}

function getPrerenderProductLimit(routePath, defaultLimit) {
  return isCompactPrerenderRoute(routePath) ? COMPACT_PRODUCT_CARD_LIMIT : defaultLimit;
}

function getPrerenderOverflowLinkLimit(routePath, defaultLimit = Number.POSITIVE_INFINITY) {
  return isCompactPrerenderRoute(routePath) ? COMPACT_OVERFLOW_LINK_LIMIT : defaultLimit;
}

function validateCompactPrerenderOutputs(prerenderDir, maxBytes = MAX_COMPACT_HTML_BYTES) {
  const results = [];
  for (const routePath of COMPACT_PRERENDER_ROUTES) {
    const filePath = path.join(prerenderDir, `${routePath.slice(1)}.html`);
    if (!fs.existsSync(filePath)) throw new Error(`Missing compact prerender output for ${routePath}: ${filePath}`);
    const bytes = fs.statSync(filePath).size;
    if (bytes > maxBytes) {
      throw new Error(`${routePath} prerender is ${bytes} bytes; must be at most ${maxBytes} bytes.`);
    }
    results.push({ routePath, filePath, bytes });
  }
  return results;
}

module.exports = {
  COMPACT_PRERENDER_ROUTES,
  COMPACT_PRODUCT_CARD_LIMIT,
  COMPACT_OVERFLOW_LINK_LIMIT,
  MAX_COMPACT_HTML_BYTES,
  isCompactPrerenderRoute,
  getPrerenderProductLimit,
  getPrerenderOverflowLinkLimit,
  validateCompactPrerenderOutputs,
};
