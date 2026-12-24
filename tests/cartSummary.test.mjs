import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const require = createRequire(import.meta.url);
const result = await build({
  entryPoints: [resolve('src/components/cart/CartDrawer.tsx')], bundle: true, write: false,
  platform: 'node', format: 'cjs', jsx: 'automatic', external: ['react', 'react/jsx-runtime'],
  plugins: [{ name: 'isolated-ui-fixtures', setup(b) {
    b.onResolve({filter: /^@\/lib\/measurementRequest$/}, () => ({path: resolve('src/lib/measurementRequest.ts')}));
    b.onResolve({filter: /^@\/config\/(shippingPolicy)$/}, a => ({path: resolve('src/config', a.path.split('/').at(-1)+'.ts')}));
    b.onResolve({filter: /^(framer-motion|lucide-react|@\/)/}, a => ({path:a.path, namespace:'fixture'}));
    b.onLoad({filter:/.*/,namespace:'fixture'}, a => {
      let contents;
      if(a.path === 'framer-motion') contents=`import React from 'react'; export const AnimatePresence=React.Fragment; export const motion=new Proxy({}, { get:(_,tag)=>({children,className,role,...rest})=>React.createElement(tag,{className,role},children) });`;
      else if(a.path === 'lucide-react') contents=`export const X=()=>null,Minus=X,Plus=X,Trash2=X,Loader2=X,ArrowRight=X,ShieldCheck=X,Award=X,Truck=X,Copy=X;`;
      else if(a.path.includes('cartStore')) contents=`export const useCartStore=()=>globalThis.fixtureStore;`;
      else if(a.path.includes('serviceAddOns')) contents=`export const isGarmentAlterationCartLine=()=>false; export const isHiddenBillingProductHandle=()=>false;`;
      else if(a.path.includes('imageUtils')) contents=`export const getOptimizedImage=x=>x;`;
      else if(a.path.includes('/button')) contents=`import React from 'react'; export const Button=({children,asChild,variant,size,...props})=>asChild?React.cloneElement(React.Children.only(children),props):React.createElement('button',props,children);`;
      else if(a.path.includes('welcomeOffer')) contents=`export const WELCOME_OFFER={code:'FIRST10',discountPercent:10,oneUsePerCustomer:true,appliesAtCheckout:true,usFreeShippingAfterDiscounts:true,enabled:true};`;
      else contents=`export default ()=>null;`;
      return {contents, loader:'js'};
    });
  }}]
});
const m = {exports:{}};
new Function('require','module','exports',result.outputFiles[0].text)(require,m,m.exports);
const CartDrawer=m.exports.default;
function render(amount, quantity=1, date='2026-10-16T12:00:00Z', checkoutUrl=null) {
 const original=Date.now; Date.now=()=>Date.parse(date);
 globalThis.fixtureStore={items:[{variantId:'v',variantTitle:'M',selectedOptions:[],quantity,price:{amount:String(amount),currencyCode:'USD'},product:{node:{handle:'test-suit',title:'Test suit',images:{edges:[]},variants:{edges:[]}}}}],isLoading:false,checkoutError:null,checkoutUrl,trackCheckoutClick(){}};
 try{return renderToStaticMarkup(React.createElement(CartDrawer,{isOpen:true,onClose:()=>{}}));}finally{Date.now=original;}
}
test('two $79.99 suits show the real $159.98 subtotal without fictitious discounts',()=>{
 const html=render(79.99,2);
 for(const value of ['Subtotal','$159.98','Calculated at checkout','Subtotal excludes shipping and applicable sales tax.','Enter any eligible discount codes at checkout']) assert.ok(html.includes(value),value);
 assert.ok(html.includes('For US deliveries, no tariffs or import fees are collected at your doorstep.'));
 assert.ok(html.includes('Outside the United States, the customer is responsible'));
 assert.ok(!html.includes('$143.99'));
 assert.ok(html.includes('after discounts'));
});
test('no subtotal or date resurrects the retired campaign',()=>{
 for(const amount of [0,74.99,75,159.98,200,400,1000]) {
  for(const date of ['2026-10-21T12:00:00Z','2026-11-11T00:00:00Z']) {
   const html=render(amount,1,date);
   assert.doesNotMatch(html,/festive|auto-applied|LUXE(?:10|15|20)|Estimated subtotal after discounts/i);
  }
 }
});
test('quantity changes update the actual subtotal and shipping progress without promising eligibility',()=>{
 const one=render(79.99,1), two=render(79.99,2), three=render(79.99,3);
 assert.ok(one.includes('$79.99'));
 assert.ok(two.includes('$159.98'));
 assert.ok(three.includes('$239.97'));
 assert.ok(one.includes('Add $70.01 more to reach $150; free standard shipping may apply after discounts'));
 assert.ok(two.includes('U.S. orders at $150+ after discounts may qualify for free standard shipping.'));
 assert.ok(three.includes('U.S. orders at $150+ after discounts may qualify for free standard shipping.'));
 assert.doesNotMatch(one + two + three, /Free U\.S\. Standard Shipping unlocked!|for Free U\.S\. Standard Shipping/);
 for(const html of [one,two,three]) {
  assert.ok(html.includes('Eligible U.S. orders may qualify after discounts; checkout confirms eligibility.'));
 }
});
test('free-shipping progress uses the $150 subtotal threshold and defers final eligibility to checkout',()=>{
 const below=render(149.99), at=render(150), above=render(150.01);
 for(const html of [below,at,above]) {
  assert.ok(html.includes('U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.'));
  assert.ok(html.includes('eligibility confirmed at checkout'));
 }
 assert.ok(below.includes('Add $0.01 more to reach $150; free standard shipping may apply after discounts'));
 assert.ok(at.includes('U.S. orders at $150+ after discounts may qualify for free standard shipping.'));
 assert.ok(above.includes('U.S. orders at $150+ after discounts may qualify for free standard shipping.'));
 assert.doesNotMatch(below + at + above, /Free U\.S\. Standard Shipping unlocked!|for Free U\.S\. Standard Shipping/);
});

test('prepared Shopify checkout uses a native anchor for the Google linker click',()=>{
 const destination='https://lovable-project-zlh0w.myshopify.com/cart/c/opaque-token?channel=online_store';
 const html=render(79.99,1,'2026-10-16T12:00:00Z',destination);
 assert.ok(html.includes(`href="${destination}"`));
 assert.match(html,/<a[^>]*data-testid="button-checkout"/);
 const source=readFileSync('src/components/cart/CartDrawer.tsx','utf8');
 assert.match(source,/href=\{checkoutUrl\}/);
 assert.match(source,/onClick=\{trackCheckoutClick\}/);
 assert.doesNotMatch(source,/window\.location\.href|preventDefault\s*\(/);
});


test('reloaded measurement configuration has an explicit re-entry action without exposing private data',()=>{
 render(79.99);
 globalThis.fixtureStore.items[0].customAttributes=[{key:'Measurement submission',value:'Re-enter measurement details after reload'},{key:'Configuration reference',value:'private-reference'}];
 const html=renderToStaticMarkup(React.createElement(CartDrawer,{isOpen:true,onClose:()=>{}}));
 assert.match(html,/Checkout is blocked/);
 assert.match(html,/href="\/product\/test-suit"/);
 assert.match(html,/Remove this configuration and reopen the product/);
 assert.doesNotMatch(html,/private-reference/);
});
