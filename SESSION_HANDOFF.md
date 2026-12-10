# Session handoff — GMC "Return cost: Incomplete" (2026-12-10)

Note: no earlier `SESSION_HANDOFF.md` existed on any branch, in git history or in
Google Drive when this session started. This file records the diagnosis so far.

## Constraint (unchanged)
The approved Utsav/Cbazaar-style paid-return terms stay unchanged. Canonical source:
`src/lib/returnPolicyCopy.ts` → https://luxemia.shop/returns (updated December 5, 2026):
- U.S. only: notify within 48 h of delivery, dispatch within 14 calendar days of delivery.
- Preference/change-of-mind returns: customer arranges and pays tracked return postage
  (no prepaid label), plus a 10% restocking fee. Original/express shipping and tailoring
  are not refunded.
- Verified defects or LuxeMia errors: no restocking fee, return postage reimbursed.
- Custom items, jewelry, cut fabric, bulk and marked final sale items are excluded from
  preference returns. Outside the U.S.: no voluntary change-of-mind returns.

## What "Return cost: Incomplete" means
It's a **Store Quality** metric, separate from the policy's Verified/Rejected status. Google
(Merchant Center Help 14261098, "About the Store Quality program"):
> The Store Quality program only processes the default return policy for a given country.
> Policies designated as "NO_RETURNS" or "DEFECTIVE_ONLY" are automatically filtered out.
> If your default return policy falls into one of these filtered categories, the associated
> return cost will not be displayed or factored into your score.
> It can take up to 30 days for changes to policies (such as returns) to reflect in your store quality.

A Merchant Center Community thread from 2026-12-09 (#480785885, made-to-order store
with a defective-only default policy) shows this exact symptom: the policy is Verified
but Store Quality still says "Return cost – Incomplete".
Store Quality has no penalty. An "Incomplete" metric just earns no score.

## Findings
1. **Repo and luxemia.shop are consistent.** The `/returns` page shows the approved terms.
   `/policies/refund-policy` on luxemia.shop redirects to `/returns`. Return tests pass
   (`returnsPolicy20261205`, `merchantPolicyConsistency`: 39/39), and
   `validate-trust-source-of-truth` reports OK. On-site JSON-LD intentionally has no
   `MerchantReturnPolicy`; Merchant Center settings are the source of truth.
2. **Root-cause candidate (fix needed in Shopify Admin):** the Shopify-hosted refund policy
   at https://checkout.luxemia.shop/policies/refund-policy is still the **August 26, 2026**
   version. It says *"LuxeMia does not accept returns or exchanges for change of mind,
   personal preference, or customer ordering errors"* and requires a continuous unboxing
   video. That is a defective-only policy, and it contradicts /returns. Shopify links it
   from checkout, and Google StoreBot can collect it as a "suggested" return policy. If
   anyone accepted that suggestion, the US default policy becomes DEFECTIVE_ONLY, so
   Return cost shows Incomplete. The conflict is also a policy-consistency (misrepresentation) risk.
3. **Expected for non-US countries:** CA, GB, AU, NZ, ZA and MU have no voluntary
   change-of-mind returns under the approved terms. Their default policy is effectively
   defective-only, which Google filters. "Return cost: Incomplete" there is **by design**.
   It can't be cleared without changing the terms, which is off the table. The
   November 2026 GMC performance email (2026-12-08) lists Store Quality scores only for
   South Africa (Good), India (Good) and New Zealand (Great). It lists no United States
   score. So confirm **which country** shows the Incomplete warning. Also check why India
   is targeted, because the site doesn't ship there.
4. **Timing:** the terms changed on 2026-12-05. Any GMC edit made since then can take
   up to 30 days to show in Store Quality (about 2027-01-04 at the latest).

## Done this session (no policy terms changed)
- `scripts/export-shopify-refund-policy.cjs`: renders `src/pages/Returns.tsx` into
  paste-ready HTML at `docs/policies/shopify-refund-policy.html`. It only strips layout
  markup and never rewrites copy. `--check` fails if the export is stale.
- `tests/shopifyRefundPolicyExport.test.cjs` (added to `npm test`) checks three things:
  the export is current, it carries every approved paragraph word for word, and it can't
  reintroduce the stale defective-only or unboxing-video wording.

## Owner actions (need Shopify/GMC access, which this sandbox doesn't have)
1. **Shopify Admin → Settings → Policies → Refund policy:** replace the body with
   `docs/policies/shopify-refund-policy.html` (use the HTML view). Then confirm that
   checkout.luxemia.shop/policies/refund-policy shows "Last updated: December 5, 2026".
   Optional, in the same screen: set Return rules to match (customer buys own label, 10% restocking fee).
2. **GMC → Shipping and returns → Return policies → United States default policy.**
   Set it to match the website. Don't make it more generous than the site.

   | Field | Value |
   |---|---|
   | Policy URL | `https://luxemia.shop/returns` |
   | Countries | United States only (keep other countries in their own policy) |
   | Accept returns | **Defective and non-defective products** (not "defective only") |
   | Exchanges | No (no direct exchanges) |
   | Item condition | New only |
   | Return method | By mail |
   | Return label | Customer's responsibility |
   | Return shipping cost (customer remorse) | Customer pays actual shipping cost |
   | Return shipping cost (item defect), if the UI splits by reason | Free |
   | Restocking fee | 10% of price (if per-reason, item defect = no cost) |
   | Refund processing time | 15 days |
   | Return window | Leave as currently verified. The site has a 48-hour notification deadline and a 14-day dispatch deadline. Changing the window is a separate decision and doesn't affect Return cost. |
3. **GMC → Store Quality / Return policies:** if a *suggested* return policy collected from the
   website is pending, **disregard** it if it says defective-only. The stale Shopify page is
   the likely source.
4. Don't re-edit the policy repeatedly. Recheck Store Quality after the 30-day lookback window.

## Open questions for next session
- Which country is the "Return cost: Incomplete" warning shown for? Is the US default policy
  currently "defective only", and is it Verified?
- Did the Shopify refund policy get replaced? Recheck checkout.luxemia.shop/policies/refund-policy.

## Update — Dec 10, 2026: stale final-sale / unboxing-video copy in SSR fallbacks (fixed in repo)
- Bhamini reported collection pages (e.g. `/suits`) and product pages still
  rendered an outdated "Shipping and Final-Sale Policy" block in the HTML/SSR
  fallback. Root cause, verified by running the code: `normalizeLegacyReturnCopy`
  (`src/lib/returnPolicyCopy.ts`) replaced the "does not accept voluntary
  change-of-mind returns" sentence but did NOT strip the second sentence,
  "Report shipping damage ... with clear photos and a continuous
  unboxing/opening video." That sentence flowed through every sanitizer into
  product descriptions, meta descriptions, and the collection ItemList JSON-LD
  (`scripts/prerender.js` `buildVerifiedProductCopy`), which is how it reached
  `/suits`. The heading itself was also never renamed by the normalizer.
- A second hole: `fetchCollectionByHandle` (`src/lib/shopify.ts`) returned the
  Shopify collection `description`/`descriptionHtml` raw, while products were
  sanitized. It now applies `sanitizeShopifyProductCopy`.
- Fixes (branch `arena/738ec1c5-luxemiashop`): normalizer now renames the
  heading to "Shipping and Returns" and rewrites the damage-report sentence
  (plus any other continuous / unboxing-opening / package-opening video
  sentence) to the approved reporting sentence (48 hours, 2–3 clear photos,
  no unboxing video required); `scripts/prerender.js`
  `applyCustomizableProductDetails` sanitizes the joined description;
  `docs/schema/product-jsonld-reference.html` stale FAQ answer replaced with
  the approved `RETURN_POLICY_FAQ_ANSWER` text.
- New `tests/returnPolicyEverywhere.test.cjs` (in `npm test`) unit-tests the
  normalizer against the exact stale fixtures and scans all render inputs
  (src, scripts, docs/policies, docs/schema) for the stale patterns, with a
  documented allowlist for the guards that must name the wording to remove it
  (the normalizer's own search patterns and the build-time codemods, whose
  self-healing is verified by `returnsPolicy20261205.test.cjs`).
- `docs/policies/shopify-refund-policy.html` re-verified current
  (`--check` passes). The Shopify-hosted policy at
  checkout.luxemia.shop/policies/refund-policy STILL needs the manual paste
  in Shopify Admin — nothing in the repo updates it automatically.
- Live-page note: the example product URL Bhamini cited
  (`/product/muslin-cotton-multi-color-navratri-wear-mirror-work-lehenga-choli-029`)
  returned HTTP 410 when checked Dec 10, and the live `/suits` text no longer
  shows the stale block in a text fetch; the stale wording lived in the
  JSON-LD/descriptions inside the HTML. Re-verify after the next deploy.
