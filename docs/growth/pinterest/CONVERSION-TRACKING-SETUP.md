# Pinterest Conversion Tracking — Official Shopify App: Setup & Verification Runbook

**Status: INSTALLED · CHECKOUT VERIFIED IN ADS MANAGER** (verified 2026-12-04)
The official Pinterest app is installed and `checkout` events are firing and
deduplicating (evidence in §7). Full §6 protocol (Tag Helper steps 1–8, step 12
reconciliation) is still pending — do not mark this file VERIFIED until those pass
with recorded evidence (order number, screenshots, dates).

---

## 1. Who fires what, where (target architecture)

| Surface | Hosted by | Pinterest events | Source |
|---|---|---|---|
| Storefront `luxemia.shop` (SPA) | Vercel | `pagevisit`, `addtocart` (after marketing consent) | custom tag — `src/lib/marketingPixels.ts` |
| Checkout + order confirmation (`checkout.luxemia.shop`) | Shopify | `checkout` (Pinterest's **completed-purchase** event), plus the app's own browsing events on Shopify-rendered pages | official **Pinterest** app (published by PINTEREST inc) — installed 2026-12-04; tag `2613196280892`, Conversions API active |

Custom-tag rules, enforced by `tests/marketingPixels.test.mjs` (24 assertions, green
2026-12-04):

- Never fires `checkout` / purchase anywhere. PR #340 (merge `8a620cb`, live on
  `luxemia.shop`) removed the bug where `initiateCheckout()` fired Pinterest `checkout`
  on a mere checkout click — the source of 3 phantom checkouts / $432 in Pinterest
  Conversion Insights for Nov 2 – Dec 2, 2026 with zero real orders.
- Loads only after marketing consent, and only when `VITE_PINTEREST_TAG_ID` is set at
  build time. No ID ⇒ nothing loads.

## 2. Environment finding (2026-12-04)

- The Vercel project `luxemiashop` has **no `VITE_PINTEREST_TAG_ID`** (nor
  `VITE_META_PIXEL_ID` / `VITE_TIKTOK_PIXEL_ID`) in project env **or** team-shared env.
  The Nov 2 – Dec 2 event data proves builds in that window had a tag ID configured; it
  is absent from Vercel as of today's deploy.
- Consequence: today's production build (`8a620cb`, live at `luxemia.shop`) currently
  loads **no Pinterest tag at all**. "The custom tag sends pagevisit + addtocart" is true
  of the code, not of the current deployment.
- No CSP change is needed to re-enable it: `vercel.json` already allows
  `https://s.pinimg.com` and `https://ct.pinterest.com`.
- **Resolved 2026-12-04:** `VITE_PINTEREST_TAG_ID=2613196280892` set in Vercel
  production + preview (18:21 UTC) and redeployed; matches the app's tag ID (§7).

## 3. Dedup policy — how duplicate events are avoided

1. **Surface partition.** Each event fires from exactly one system per page: the custom
   tag runs only on the Vercel storefront; the app pixel runs only on Shopify-hosted
   pages (theme, checkout, order status). No page is served by both, so a page view or
   add-to-cart can only ever be counted once. Keep it that way: **never paste the custom
   base code into the Shopify theme** and never add a second Pinterest pixel to the
   storefront.
2. **One Pinterest base code per page.** Pinterest's own guidance: remove any manually
   installed tag (theme.liquid, order-status scripts, third-party apps) before connecting
   the official app — two base codes double every event. Sweep listed in §5A.
3. **Purchase = the app only, exactly once.** The app fires `checkout` on the order
   confirmation page only, with an order-scoped `event_id`, so its browser-tag and
   Conversions-API copies deduplicate (Pinterest keeps the first event and removes
   duplicates within 48h when `event_id` + `event_name` match) and thank-you-page
   refreshes do not inflate counts. The custom tag fires no purchase event at all
   (regression-tested), so there is no second purchase source.
4. **Tag-ID consistency.** The app installs the tag of the connected ad account.
   `VITE_PINTEREST_TAG_ID` (if restored) must equal that same 13-digit tag ID so
   storefront browsing events and checkout events land in one tag. Two tag IDs ⇒ split
   reporting and double-tagging in Tag Helper.
5. **App-side browsing toggles** (Page visit / Add to cart in the app's conversion
   tracking settings) can stay on: they only fire on Shopify-rendered pages the custom
   tag never sees. If the Shopify theme receives no shopper traffic they will simply
   report nothing.

## 4. Prerequisites (Pinterest side — your accounts)

- Pinterest **business** account and an **advertiser (ads) account** (free — no ad spend
  required to have one).
- You must be signed in as an **account owner**; profiles with only Business Manager
  permissions cannot connect a Shopify store. Log into the correct Pinterest business
  account in the same browser before starting the app flow.
- One Shopify store connects to one Pinterest business account at a time.

## 5. Install runbook (needs your Shopify / Pinterest access — never share passwords)

### A. Pre-install sweep (Shopify admin) — must be clean before the app goes in

1. **Theme code:** Online Store → Themes → ⋯ → Edit code → search `pintrk`, `pinimg`,
   `pinterest` in `theme.liquid` and snippets. Remove any Pinterest base code found.
2. **Order-status scripts:** Settings → Checkout → "Order status page additional
   scripts" — remove any `pintrk('track', 'checkout', …)` block (legacy purchase
   snippets here also silently break as Shopify retires these scripts).
3. **Settings → Customer events:** note any custom pixel that sends Pinterest events;
   it must be removed or it will duplicate the app.

### B. Install the official app (Shopify admin)

1. Apps → Shopify App Store → search **"Pinterest"** → open the listing whose developer
   is **PINTEREST inc** (app support is by Pinterest, not Shopify) → **Install → Add
   app**.
2. In the app: **Connect Pinterest account** → **Authorize access**.
3. On the app's conversion-tracking screen confirm: **tag active**, **Conversions API
   active**, correct **ad account** selected. Record the **13-digit Tag ID** (Pinterest
   Ads → Conversions overview) — it must later match `VITE_PINTEREST_TAG_ID`.
4. Catalog: the app connects the Shopify product feed automatically. ⚠️ See §8 before
   letting it replace the existing `luxemia.shop` catalog source.

### C. Domain claim (Pinterest)

- Pinterest → Settings → Claimed accounts: confirm `luxemia.shop` is claimed. The
  `p:domain_verify` meta tag (`b17dac3ccfc98d12ec596843262152c7`) is already published
  from `index.html`, so claiming is a paste-and-confirm step. Also confirm whatever
  domain the app claims — events from an unclaimed domain get flagged and partially
  dropped.

### D. Restore the storefront tag (recommended)

1. ~~Decision needed: restore `VITE_PINTEREST_TAG_ID`~~ Done 2026-12-04: set to
   `2613196280892` in Vercel production + preview and redeployed (see §2). The code
   supports it; no code or CSP change was required.
2. No code or CSP change required.

## 6. Verification protocol — purchase fires only after a completed order, exactly once

Tools: **Pinterest Tag Helper** (Chrome extension; disable ad blockers for the test), a
**Shopify test order** (Shopify Payments test mode **or** a 100%-off discount code
reserved for the owner — never charge a real card), and Pinterest **Ads → Conversions →
Events Overview / Deduplication** (post-dedup counts; allow up to 24h for tag reporting).

**Phase 1 — storefront regression (`luxemia.shop`):**

1. Before marketing consent: Tag Helper shows no `pintrk` load and no events (consent
   gate holds).
2. After consent, browsing: exactly ONE `pagevisit` per page view; **one tag ID only**.
3. Add to cart: exactly one `addtocart` with correct value / currency / content id.
4. Click through to checkout: **no Pinterest `checkout` event** (PR #340 regression
   check). Meta/TikTok `InitiateCheckout` is expected and fine.

**Phase 2 — test order (`checkout.luxemia.shop`):**

5. Complete a paid test order. During checkout: **no** Pinterest `checkout` event at
   checkout start.
6. On the order confirmation page: **exactly one** Pinterest `checkout` event carrying
   the order value, currency, and order id. Record the order number and payload.
7. Refresh the thank-you page once. Tag Helper may show the event again — it must carry
   the **same event id**; reporting must still count **1** conversion afterwards (dedup
   check).
8. Cancel / refund the test order in Shopify afterwards (keeps the orders list clean;
   the conversion event stands).

**Phase 3 — Pinterest reporting (wait up to 24h):**

9. Ads → Conversions → Events Overview: exactly one `checkout` conversion matching the
   test order value; no second conversion for that order.
10. Any event → **Deduplication** tab: healthy event_id coverage; "duplicates removed"
    ≥ 1 (from step 7); tag + CAPI overlap present for `checkout`.
11. `pagevisit` / `addtocart` volumes ≈ real browsing volume, **not 2×** (no double
    tagging anywhere).
12. Reconcile reported checkouts against Shopify orders over a 7-day window before
    trusting Pinterest numbers for decisions.

**Only when 1–12 pass with recorded evidence may this file's status become VERIFIED.**

## 7. What is verified already (2026-12-04)

- ✅ Code: custom tag sends only `pagevisit` + `addtocart`; no `checkout`/purchase event
  exists anywhere in the storefront (`grep` + 24/24 tests, incl. the PR #340 regression
  test asserting `checkout` never fires from `initiateCheckout`).
- ✅ PR #340 (`8a620cb`) is deployed to production (`luxemia.shop`).
- ✅ CSP already permits the Pinterest tag domains.
- ✅ Official app installed: tag `2613196280892` active on the LuxeMia ad account
  (advertiser `549770556474`); Conversions API active; `luxemia.shop` claimed
  (Settings → Claimed accounts). App tag ID == `VITE_PINTEREST_TAG_ID` (see §2).
- ✅ Checkout events firing + deduplicating: Ads Manager → Conversions → Events
  overview (checked 2026-12-04) shows **6 deduplicated `checkout` events / 30 days**
  (4 from Pinterest Tag, 2 from Conversions API; 7 raw → 6 after dedup), last
  received **2026-12-04 21:33 UTC** — matching the **$48.29 USD** test order.
  `value` + `currency` present on 100% of CAPI events. (Events overview shows
  aggregates only, so the exact $48.29 value is confirmed by timing + dedup
  signature, not by a per-order value readout — use Conversions → Test Events for
  per-order values on future test orders.)
- ✅ Storefront tag restored: `VITE_PINTEREST_TAG_ID=2613196280892` in Vercel
  production + preview, redeployed 2026-12-04 18:21 UTC.
- ⚠️ Still pending (why this is not yet VERIFIED per §6): Tag Helper checks
  (steps 1–8), per-order value confirmation via Test Events, and the 7-day
  reconciliation (step 12).

## 8. Open items / decisions for the owner

1. ~~Restore `VITE_PINTEREST_TAG_ID`?~~ Done 2026-12-04: set to `2613196280892`
   (production + preview) and redeployed; pagevisit/addtocart resumed on
   `luxemia.shop`.
2. **Catalog source.** The app will sync the Shopify product feed (Shopify product
   URLs). The existing kit (`README.md` in this folder) points Pinterest at
   `https://luxemia.shop/merchant-feed.xml` with canonical headless URLs. Before letting
   the app's catalog replace it, verify the app's pin destination URLs resolve to
   shopable pages; otherwise keep the `luxemia.shop` feed as the catalog source.
3. Whether the Shopify Online Store theme receives any real traffic (affects nothing in
   the dedup plan, but explains any page visits the app reports on theme pages).

## 9. History

- 2026-12-03 — PR #340 (merge `8a620cb`): stopped the custom tag firing Pinterest
  `checkout` from `initiateCheckout()` (3 phantom checkouts / $432, Nov 2 – Dec 2 2026,
  zero real orders). Meta/TikTok keep `InitiateCheckout`.
- 2026-12-04 — full tracking audit + this runbook (branch `arena/a0bd6c48-luxemiashop`).
- 2026-12-04 — `VITE_PINTEREST_TAG_ID=2613196280892` restored in Vercel (prod +
  preview), redeployed 18:21 UTC.
- 2026-12-04 — Official Pinterest app confirmed installed (tag `2613196280892`
  active, CAPI active, `luxemia.shop` claimed). $48.29 test order produced a
  `checkout` event received 21:33 UTC via tag + CAPI, deduplicated (7 raw → 6).
  Verified in Ads Manager Events overview.
- 2026-12-05 — PR #341 merged; this file's status line updated with the
  verification evidence above.
