# Free Listings + WhatsApp Setup Checklist

**Property**: luxemia.shop · **Date**: 2026-09-18
**Why this matters**: free product listings (Google Shopping tab, Bing) put your products in front of buyers *without rankings or ads*. The site feed (`merchant-feed.xml`) is generated and validated on every build — the remaining work is account-side, which needs your logins.

> **Policy-copy refreshed 2026-12-08:** For U.S. orders, keep handling separate from transit. Ready-to-Ship means stocked and dispatch follows QA with no fixed numeric handling promise; USPS Standard can take up to 14 days after dispatch; DHL Express takes 5–6 days after dispatch and is quoted at checkout. Requested Custom Fit/finishing adds up to 3 business days of handling before dispatch after complete measurements and service details are confirmed, once per outfit. Timing estimates are not guarantees. No transit timeframe is stated here for non-U.S. destinations; use current policy and checkout data.

---

## 1. Google Merchant Center — free listings (highest priority)

Feed URL: `https://luxemia.shop/merchant-feed.xml` (regenerated and validated on every deploy).

**Steps (Admin → [merchants.google.com](https://merchants.google.com)):**

1. **Website claim**: Settings → Website → verify luxemia.shop is claimed (if another MC account holds the claim, reclaim it — orphaned claims from old agencies are common).
2. **Check "Surfaces across Google" / free listings status**: Growth → Programs. If it shows "Approved" — confirm products are actually showing (search Google Shopping for a few of your product names). If "Pending", fix the diagnostics in step 3 and re-submit. If "Not approved", open the issues list — they are usually specific feed attributes, not the whole account.
3. **Products → Diagnostics**: clear every "item issue". The common ones for ethnic wear:
   - Missing `size`/`color` on variant items (feed generator covers these — confirm per-item)
   - Image quality/min-size rejections (feed validator enforces product-specific images already)
   - Price/availability mismatch between feed and landing page (the storefront reads live Shopify data, so this stays in sync automatically)
4. **Shipping settings**: must match the site and checkout exactly — U.S. Standard is **$14.99 below $150 and free at $150+ after discounts**. U.S. transit: USPS Standard can take up to 14 days after dispatch; DHL Express takes 5–6 days after dispatch and its rate is quoted at checkout. Requested Custom Fit/finishing adds up to 3 business days of handling before dispatch after complete measurements and service details are confirmed, counted once per outfit. Dates are estimates, not guarantees. Use the current `/shipping` and checkout policy for other destinations; do not apply U.S. transit times to them. Mismatches between GMC shipping and checkout are a common cause of item disapprovals.
5. **Returns policy**: declare it exactly as `/returns` states (final sale; 48-hour defect/damage claims window). Accuracy here matters more than attractiveness — GMC penalizes mismatched policies.
6. **Sales tax**: configure by state (Shopify collects at checkout; MC needs a matching tax setting for US listings).
7. Re-submit the feed after any fix, then give Google 3–7 days to approve and start serving.

**Success check**: search `site:google.com/shopping` won't work — instead search Google Shopping for "kundan necklace set", "green lehenga", "chaniya choli" and confirm LuxeMia items appear. impressions then show in MC → Performance.

## 2. Microsoft Merchant Center — Bing free listings (10 minutes, zero competition)

1. [Microsoft Advertising](https://about.ads.microsoft.com) → Merchant Center → create store.
2. Same feed URL; mirror current U.S. shipping charges ($14.99 below $150, free at $150+ after discounts) and the verified U.S. route/service data in GMC. Keep non-U.S. timing blank unless independently published and verified.
3. Bing's Shopping tab has a fraction of Google's traffic but almost **no Indian-ethnic-wear competitors run free listings there** — cheap incremental demand.

## 3. WhatsApp Business (the widget is already live on the site)

The floating WhatsApp button is installed; make the other side convert:

1. Download **WhatsApp Business** (separate from personal WhatsApp) and register the store number.
2. **Business profile**: luxemia.shop link, address, email, category "Clothing Store", catalog enabled.
3. **Catalog**: add up to 20 current in-stock products with approved photos, current price + short description; catalog items link back to product pages. Recheck availability before each seasonal post.
4. **Greeting message** (auto-reply when someone first messages):
   > Hi! Thanks for reaching out to LuxeMia 🪷 Orders ship from India. Ask me about sizing, fabrics, or current U.S. shipping options. FIRST10 gives 10% off an eligible first order, one use per customer; checkout confirms eligibility. Custom Fit and stitching options are available. See https://luxemia.shop/shipping for current U.S. routes and estimates.
5. **Away message** (off-hours):
   > Thanks for messaging LuxeMia! We're away right now — leave your question and we'll reply when available. You can also browse [luxemia.shop](https://luxemia.shop). FIRST10 gives 10% off an eligible first order, one use per customer; checkout confirms eligibility.
6. **Quick replies** (type `/` in chat): `/sizing` (size chart link + measurement instructions), `/shipping` (U.S. USPS/DHL transit and handling, separated and labeled as estimates), `/fit` (eligible up-to-$20 USD Local Alteration Credit terms; no fit guarantee), `/custom` (Custom Fit and stitching process, including the up-to-3-business-day handling window after complete details, once per outfit).
7. Add a WhatsApp status post 2–3×/week (new arrivals, festival countdowns) — status views are free reach to every saved contact.

## 4. Quick wins to do alongside

- **Bing Places**: if the business has a real US address, register it — Bing local results are underserved.
- **Google Business Profile**: same, if there's a physical/registered office address — "Indian clothing store near me" demand is real and free.
- Pin the FIRST10 offer and current route-based, estimate-qualified shipping summary into the site's Instagram-agnostic surfaces you DO control: email footer and order-confirmation pages. Do not use a single fixed delivery window.

---

**Owner time estimate**: GMC check ~20 min (if claimed and pending, up to 1–2 h for diagnostics), Microsoft MC ~15 min, WhatsApp Business ~45 min with catalog seeding.
