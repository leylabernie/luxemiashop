# Utsav comparison — 8 October 2026

> **Shipping-policy update (2026-12-08):** The competitor observations and product prices below are historical. Current LuxeMia copy must use U.S.-specific route timing from `src/config/shippingTiming.cjs`; do not reuse the old express-rate note or any fixed handling/arrival window.

## Verified pictured designs

Live Utsav product pages and the active Shopify catalog were inspected on 8 October 2026. Matching model, photoshoot, neckline, embroidery and garment silhouette establish the same pictured designs. Different retailer SKUs do not establish identical manufacture, measurements, fabric grade or fulfilled quality.

| LuxeMia product / source code | Utsav product / SKU | LuxeMia USD | Utsav displayed USD | Listed garment difference |
| --- | --- | ---: | ---: | ---: |
| Bead Embroidered Hot Pink Sharara Suit / Divya 20007 | Embroidered Georgette Scalloped Sharara Suit in Fuchsia / KCH15744 | 99.99 | 133.00 | 33.01 (24.82%) |
| Bead Embroidered Peach Sharara Suit / Divya 20015 | Embroidered Georgette Palazzo Suit in Peach / KCH15747 | 99.99 | 133.00 | 33.01 (24.82%) |
| Bead Embroidered Cream Sharara Suit / Divya 20016 | Embroidered Georgette Scalloped Palazzo Suit in Off White / KCH15748 | 99.99 | 133.00 | 33.01 (24.82%) |

Sources:
- https://www.utsavfashion.com/product/embroidered-georgette-scalloped-sharara-suit-in-fuchsia-kch15744-sh26
- https://www.utsavfashion.com/product/embroidered-georgette-palazzo-suit-in-peach-kch15747-sh26
- https://www.utsavfashion.com/product/embroidered-georgette-scalloped-palazzo-suit-in-ivory-kch15748-sh26
- Active Shopify products: bead-embroidered-sharara-suit-hot-pink-divya, bead-embroidered-sharara-suit-peach-divya, bead-embroidered-sharara-suit-cream-divya.

Utsav describes all three as readymade faux georgette outfits with matching dupatta and beads/cutbeads work. Pink has sharara bottoms; peach and ivory have palazzo bottoms. LuxeMia's peach and cream titles/types need supplier confirmation because they currently say sharara. Do not overwrite product facts using another retailer's claims.

## Price and delivery caveats

Prices above are displayed garment prices, not completed checkout totals. Utsav currently advertises “up to 20% off” and free shipping on carts US$100+, with duty-free USA delivery. The exact discount for these products was not verified at checkout. A hypothetical 20% discount on $133 gives $106.40, so it would be misleading to advertise a guaranteed 24.82% delivered saving.

LuxeMia's U.S. Standard shipping is $14.99 below $150 and free at $150+ after discounts; a single $99.99 item therefore totals $114.98 before discounts and taxes. A two-item $199.98 subtotal is above the free-shipping threshold. DHL Express is quoted at checkout. For U.S. orders, USPS Standard can take up to 14 days after dispatch and DHL Express takes 5–6 days after dispatch; requested Custom Fit/finishing adds up to 3 business days of handling before dispatch after complete details are confirmed, once per outfit. Dates are estimates, not guarantees. Do not copy Utsav's shipping or promise event-date arrival.

## Implemented storefront adaptation

Prominent desktop catalog search, one category navigation row, category discovery earlier on the homepage, product-sourced fabric/set contents/work highlights near price, shared QA-based Ready-to-Ship dispatch copy and U.S. route-specific transit estimates separated from requested Custom Fit/finishing handling. No fixed Ready-to-Ship dispatch duration or event-date promise. Keyboard users can open and dismiss category dropdowns; closed dropdown links are hidden from tab order. LuxeMia retains its own design and confirmed terms.

## Validation

36 existing tests passed; Vite production bundle passed; TypeScript passed after repairing four pre-existing undefined color references and removing two unused constants; shipping policy validator passed. Competitor merchandising build transformation was run and preserved these changes. Full deployment/prerender/feed/IndexNow pipeline has not been run locally. Changes are on a draft review branch, not deployed.
