const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..');
const output = buildSync({entryPoints:[path.join(root,'src/components/product/ProductDeliverySummary.tsx')],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',jsx:'automatic',alias:{'@':path.join(root,'src')}}).outputFiles[0].text;
const m = {exports:{}};
new Function('require','module','exports',output)(require,m,m.exports);
const render = props => renderToStaticMarkup(createElement(m.exports.ProductDeliverySummary, {hasAlterations:false,...props}, createElement('p',null,'Original detailed terms')));

test('compact initial view retains method-specific transit, cost, origin and expandable complete terms',()=>{
 const html=render({});
 assert.match(html,/Ready-to-Ship means the item is stocked/);
 assert.match(html,/ready-made sizes dispatch promptly after our 3-Point Quality Assurance Check/);
 assert.match(html,/USPS Standard transit takes 5–14 business days after dispatch/);
 assert.match(html,/Other shipping methods and rates, if available/);
 assert.doesNotMatch(html,/6–9 business days|8–12 business days/);
 assert.match(html,/\$14.99 below \$150; orders at \$150\+ after discounts may qualify for free standard shipping/);
 assert.match(html,/Ships from India/); assert.match(html,/No U\.S\. doorstep import fees; sales tax at checkout/);
 assert.match(html,/Other-country shipping rates and import charges vary/);
 assert.match(html,/<details class="group"><summary/); assert.doesNotMatch(html,/<details[^>]* open/);
 assert.ok(html.indexOf('<details') < html.indexOf('USPS Standard transit'));
 assert.ok(html.indexOf('No U.S. doorstep import fees') < html.indexOf('</details>'));
 assert.match(html,/Original detailed terms/); assert.match(html,/Dates are estimates, not guarantees/);
});

test('custom handling is stated once and listing metadata does not create delivery promises',()=>{
 const custom=render({hasAlterations:true});
 assert.match(custom,/up to 3 business days of handling before dispatch/);
 assert.match(custom,/counted once per outfit, not per service/);
 assert.match(custom,/8–17 days total/);
 assert.match(custom,/8–17 days total/);
 assert.match(custom,/Dates are estimates, not guarantees/);
 assert.doesNotMatch(custom,/8–12 business days total|11–13 business days/);
 const withMetadata=render({shipsWithinDays:6});
 const withoutMetadata=render({});
 assert.equal(withMetadata,withoutMetadata);
});

test('availability and construction warnings remain visible outside collapsed details',()=>{
 const html=render({confirmAvailability:true,isUnstitched:true});
 const before=html.split('<details')[0];
 assert.match(before,/Confirm the selected size/); assert.match(before,/not finished garments/);
});

test('purchase selectors and handlers remain separate from shipping details',()=>{
 const source=fs.readFileSync(path.join(root,'src/components/product/ProductInfo.tsx'),'utf8');
 const end=source.indexOf('</ProductDeliverySummary>');
 assert(end>source.indexOf('<DeliveryEstimate'));
 assert(end<source.indexOf('{/* ─── Utsav-style'));
 assert(source.includes('onClick={handleAddToCart}'));
 assert.ok(source.indexOf('onClick={handleAddToCart}') < source.indexOf('<WhyBuyFromLuxeMia />'));
 assert.ok(source.indexOf('onClick={handleAddToCart}') < source.indexOf('<ProductDeliverySummary'));
 assert.ok(source.indexOf('aria-label="Garment details"') < source.indexOf('onClick={handleAddToCart}'));
 const why = fs.readFileSync(path.join(root, 'src/components/pdp/WhyBuyFromLuxeMia.tsx'), 'utf8');
 assert.ok(why.indexOf('<details>') < why.indexOf('Return deadlines &amp; costs'));
});
