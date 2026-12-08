# LuxeMia catalog fulfillment rule

The storefront, Shopify catalog, prerendered HTML, Merchant feed, filters and release validators use one fulfillment classification:

- Every purchasable product is **Ready to Ship** unless Shopify identifies it as **Made to Order** or **Made to Measure**.
- A stocked product can also offer a **Custom Size**, **Custom Stitching** or **Made-to-Measure** selection. Its standard stocked selections remain Ready to Ship; the custom selection requires additional processing.
- Fully custom products must carry `Made to Order` and `availability:Made to Order` tags and must not carry Ready-to-Ship tags or claims.
- Ready to Ship means stocked for order handling and dispatch. It does not mean same-day dispatch or a fixed carrier-delivery date.
- Product handling and carrier transit are stated separately. Ready-to-Ship means stocked; dispatch follows the 3-Point Quality Assurance Check, with no fixed numeric handling promise.
- U.S. Standard shipping is $14.99 below $150 and free at $150+ after discounts; other destination prices are listed in `src/config/shippingPolicy.ts`.
- For U.S. orders, USPS Standard can take up to 14 days after dispatch; DHL Express takes 5–6 days after dispatch and its rate is quoted at checkout. Requested Custom Fit/finishing adds up to 3 business days of handling before dispatch after complete measurements and service details are confirmed, counted once per outfit. These are estimates, not guarantees. Do not infer non-U.S. transit times from U.S. copy.
- Voluntary change-of-mind returns are not accepted except where applicable law provides otherwise; genuine damage, defects, incorrect items or missing items must follow the current published reporting process.

The release build scans the full active Shopify catalog and fails if stale shipping, return or fulfillment statements reappear or if custom-only products are not classified as Made to Order.
