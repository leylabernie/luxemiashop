'use strict';

/**
 * Reviewed material omissions for the Merchant Center feed.
 *
 * WHY THIS EXISTS
 * `scripts/validate-merchant-feed.cjs` compares the freshly generated feed with
 * the retained baseline in `scripts/product-retirement-20260908.json`
 * (`feedBaseline.materialOfferIds`). That baseline records which offers carried
 * a source-backed `<g:material>` value before retirement. Losing a material
 * value silently weakens Google Shopping data, so the check fails the build.
 *
 * A product can legitimately lose the attribute without any code change: when
 * live copy stops stating a fabric and the `custom.material` metafield is empty,
 * `getCatalogMaterial` (src/lib/catalogMaterial.ts) has no catalog fact left to
 * publish. This file records those cases so the build fails only on *unreviewed*
 * regressions. Every entry is time-boxed and must name the evidence and the
 * action needed to remove it. An expired file stops suppressing anything.
 *
 * HOW TO REMOVE AN ENTRY
 * 1. Set the product's `custom.material` metafield (or restore the fabric noun in
 *    the product title) in Shopify to the fabric the listing actually supplies.
 * 2. Delete its entry here and rerun the build; the gate re-checks it.
 *
 * Never add an entry to hide a material that the source no longer supports: that
 * is the regression this validator exists to catch.
 */

const fs = require('node:fs');
const path = require('node:path');

const EXCEPTIONS_PATH = path.resolve(__dirname, 'merchant-feed-material-exceptions.json');

function loadExceptions(now = new Date()) {
  const raw = JSON.parse(fs.readFileSync(EXCEPTIONS_PATH, 'utf8'));
  const expiresAt = new Date(`${raw.expiresOn}T23:59:59Z`);
  const active = Number.isFinite(expiresAt.getTime()) && now.getTime() <= expiresAt.getTime();
  return {
    expiresOn: raw.expiresOn,
    reason: raw.reason || '',
    active,
    entries: Array.isArray(raw.exceptions) ? raw.exceptions : [],
  };
}

function matchesOfferId(offerId, entry) {
  const prefixes = [entry.productIdPrefix, entry.handlePrefix].filter(Boolean);
  return prefixes.some((prefix) => offerId === prefix || offerId.startsWith(`${prefix}-`));
}

/**
 * Split validator failures into reviewed-and-accepted omissions and everything
 * still worth failing the build over. Only `retained material missing:` failures
 * are exceptionable: a missing offer, or a missing size, always fails.
 */
function splitMaterialFailures(failures, options = {}) {
  const entries = Array.isArray(options.entries) ? options.entries : [];
  const active = options.active !== false;
  const accepted = [];
  const remaining = [];

  for (const failure of failures) {
    const match = /^retained material missing: (\S+)$/.exec(failure);
    const entry = match && active ? entries.find(candidate => matchesOfferId(match[1], candidate)) : null;
    if (match && entry) accepted.push({ offerId: match[1], entry });
    else remaining.push(failure);
  }

  return { accepted, remaining };
}

module.exports = {
  EXCEPTIONS_PATH,
  loadExceptions,
  matchesOfferId,
  splitMaterialFailures,
};
