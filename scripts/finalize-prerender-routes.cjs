#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ROUTE_GENERATOR = path.join(ROOT, 'scripts/generate-routes.cjs');
const PRERENDER = path.join(ROOT, 'scripts/prerender.js');

function updateFile(file, updater, label) {
  const before = fs.readFileSync(file, 'utf8');
  const after = updater(before);
  if (after === before) {
    console.log(`[prerender-routes] ${label} already aligned.`);
    return;
  }
  fs.writeFileSync(file, after, 'utf8');
  console.log(`[prerender-routes] ${label} updated.`);
}

updateFile(ROUTE_GENERATOR, (source) => {
  let output = source;
  if (!output.includes("  '/ready-to-ship',")) {
    output = output.replace("  '/shipping',", "  '/shipping',\n  '/ready-to-ship',");
  }
  // The empty Manthrakodi collection now redirects to the current saree catalog;
  // it must not remain a standalone zero-product prerender route.
  output = output.replace("  '/collections/manthrakodi-sarees',\n", '');
  // Remove the historical duplicate without changing route order.
  output = output.replace("  '/jewelry',\n  '/jewelry',", "  '/jewelry',");
  return output;
}, 'static route manifest');

const shippingBlock = `  {
    path: '/shipping',
    title: 'Shipping Policy & International Rates | LuxeMia',
    description: 'Review tracked shipping rates for seven countries, plus processing, carrier transit, customs, duties, tracking and event-date guidance.',
    h1: 'Shipping Policy & International Rates',
    content: \`
      <p>LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa and Mauritius. Processing time happens before carrier transit, and checkout shows the final available service and converted amount where supported.</p>
      <h2>Standard shipping rates</h2>
      <h3>United States</h3>
      <ul><li>$14.99 below $150</li><li>Free at $150+ after discounts; checkout confirms eligibility</li></ul>
      <h3>Canada and the United Kingdom</h3>
      <ul><li>$24.99 below $299</li><li>Free standard shipping at $299 and above</li></ul>
      <h3>Australia and New Zealand</h3>
      <ul><li>$29.99 below $349</li><li>Free standard shipping at $349 and above</li></ul>
      <h3>South Africa</h3><p>$49.99 per order.</p>
      <h3>Mauritius</h3><p>$59.99 per order.</p>
      <h2>U.S. delivery timing by shipping method</h2>
      <p>\${escapeHtml(SHIPPING_TIMING_NOTICE)}</p>
      <h2>Processing and carrier transit</h2>
      <p>\${escapeHtml(SHIPPING_PROCESSING_NOTICE)}</p>
      <p>\${escapeHtml(SHIPPING_TIMING_NOTICE)} Review the exact product page for any requested alterations or finishing, or see our <a href="/alterations">Alterations &amp; $20 Fit Credit Policy</a>.</p>
      <h2>Carriers, consolidation and express service</h2>
      <p>U.S. Standard shipping uses USPS, with transit up to 14 days after dispatch. DHL Express transit is 5–6 days after dispatch and its rate is quoted at checkout where the option is available. Multi-item orders are normally consolidated; contact LuxeMia before ordering if you need a separately quoted split shipment.</p>
      <h2>Customs and duties</h2>
      <p>\${escapeHtml(DESTINATION_IMPORT_NOTICE)}</p>
    \`,
  },
  {
    path: '/ready-to-ship',
    category: 'ready-to-ship',
    title: 'Ready-to-Ship Indian Ethnic Wear | LuxeMia',
    description: 'Shop LuxeMia ready-to-ship sarees, lehengas, suits, menswear and jewelry. Review the selected construction and allow extra processing for requested alterations or finishing.',
    h1: 'Ready-to-Ship Indian Ethnic Wear',
    content: \`
      <p>Ready to Ship means the style is stocked and currently purchasable; it does not mean same-day dispatch or a finished, wearable outfit. \${escapeHtml(SHIPPING_TIMING_NOTICE)} Each listing states whether the garment is stitched, semi-stitched or unstitched; unstitched pieces need assembly and any tailoring separately.</p>
      <h2>Stocked and custom selections are different</h2>
      <p>Some stocked products also offer Custom Size, Custom Stitching or Made-to-Measure selections. Standard stocked selections remain Ready to Ship, while a custom selection requires the additional processing stated on the product page.</p>
      <h2>Shipping rates and timing</h2>
      <p><a href="/shipping">View route-based rates</a> for the United States, Canada, United Kingdom, Australia, New Zealand, South Africa and Mauritius.</p>
    \`,
  },
  {
    path: '/pages/shipping-customs',
    title: 'International Shipping, Duties & Customs | LuxeMia',
    description: 'Review international shipping, duties, customs, brokerage and tracking guidance for all seven LuxeMia destination countries.',
    h1: 'International Shipping, Duties & Customs',
    content: \`
      <p>\${escapeHtml(SHIPPING_ORIGIN_NOTICE)} Tracked shipping is available to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa and Mauritius.</p>
      <h2>Duties, taxes and brokerage</h2>
      <p>\${escapeHtml(DESTINATION_IMPORT_NOTICE)}</p>
      <h2>Carrier routing</h2>
      <p>LuxeMia may compare qualified carriers and consolidation services by destination, parcel weight, dimensions, customs requirements and cost. A standard rate does not guarantee a particular carrier.</p>
      <h2>Processing and delivery</h2>
      <p>\${escapeHtml(SHIPPING_TIMING_NOTICE)} Review the product page for requested alterations or finishing.</p>
      <h2>Questions?</h2>
      <p>Contact <a href="mailto:hello@luxemia.shop">hello@luxemia.shop</a> before ordering if a customs, timing or checkout detail is unclear, or review the <a href="/shipping">Shipping Policy</a>.</p>
    \`,
  },
`;

updateFile(PRERENDER, (source) => {
  let output = source;

  // \r?\n keeps this codemod working on CRLF checkouts (Windows clones).
  const routeBlockPattern = /  \{\r?\n    path: '\/shipping',[\s\S]*?\r?\n  \},\r?\n  \{\r?\n    path: '\/pages\/shipping-customs',[\s\S]*?\r?\n  \},\r?\n(?=  \{\r?\n    path: '\/returns')/;
  if (!routeBlockPattern.test(output)) {
    throw new Error('[prerender-routes] Shipping/static route block was not found');
  }
  output = output.replace(routeBlockPattern, shippingBlock);

  if (!output.includes("if (category === 'ready-to-ship')")) {
    const categoryFunctionMarker = "function filterProductsForCategory(allProducts, category, newestFirst = false, maxProducts = MAX_COLLECTION_PRODUCTS) {\n";
    if (!output.includes(categoryFunctionMarker)) {
      throw new Error('[prerender-routes] Product category filter function was not found');
    }
    const readyFilter = `function filterProductsForCategory(allProducts, category, newestFirst = false, maxProducts = MAX_COLLECTION_PRODUCTS) {\n  if (category === 'ready-to-ship') {\n    return allProducts\n      .filter((product) => product.availableForSale !== false)\n      .filter((product) => !isMadeToOrderProduct(product))\n      .slice(0, maxProducts);\n  }\n`;
    output = output.replace(categoryFunctionMarker, readyFilter);
  }

  // Keep the build-time FAQ schema aligned with the live policies and rates.
  output = output
    .replace(
      "text: 'LuxeMia ships to United States addresses only. U.S. standard shipping is $12 below $150 and free at $150 and above.'",
      "text: 'LuxeMia ships to seven supported countries. U.S. standard shipping is $14.99 below $150 and free at $150 and above; other destinations use route-based rates.'",
    )
    .replace(
      "text: 'All sales are final and exchanges are not accepted, subject to applicable law. Report shipping damage, a defective or incorrect item, or a missing item within 48 hours of delivery with clear photos and a continuous unboxing video.'",
      "text: RETURN_POLICY_FAQ_ANSWER",
    );

  // The return-policy FAQ answer must be the approved December 5, 2026
  // RETURN_POLICY_FAQ_ANSWER; fail loudly if the rewrite above did not land.
  if (!output.includes('text: RETURN_POLICY_FAQ_ANSWER')) {
    throw new Error('[prerender-routes] FAQ return answer is not the approved RETURN_POLICY_FAQ_ANSWER');
  }

  return output;
}, 'prerender shipping and Ready-to-Ship pages');

for (const [file, required] of [
  [ROUTE_GENERATOR, ["'/ready-to-ship'", "'/shipping'", "'/pages/shipping-customs'"]],
  [PRERENDER, ["path: '/ready-to-ship'", "category === 'ready-to-ship'", '!isMadeToOrderProduct(product)', 'Review the selected construction and allow extra processing', '$24.99', '$59.99']],
]) {
  const source = fs.readFileSync(file, 'utf8');
  for (const value of required) {
    if (!source.includes(value)) throw new Error(`[prerender-routes] ${file} missing ${value}`);
  }
}

console.log('[prerender-routes] Ready-to-Ship and seven-country shipping routes are aligned.');
