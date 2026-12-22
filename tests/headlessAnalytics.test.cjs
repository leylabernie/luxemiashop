const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { build } = require('esbuild');

const root = path.resolve(__dirname, '..');
const measurementId = 'G-D1NN0TC3Y0';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bootstrap = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).find(script => script.includes('googletagmanager.com/gtag/js'));

function runBootstrap(idleCallbackAvailable, { host = 'luxemia.shop', search = '', previewHost = '' } = {}) {
  const callbacks = {};
  const scripts = [];
  const consent = ['consent', 'default', { analytics_storage: 'denied' }];
  const configuredBootstrap = bootstrap.replaceAll('__LUXEMIA_GA4_PREVIEW_HOST__', previewHost);
  const context = {
    dataLayer: [consent],
    location: { hostname: host, search },
    URLSearchParams,
    document: {
      createElement: tag => ({ tag }),
      head: { appendChild: script => scripts.push(script) },
    },
    addEventListener: (name, callback) => { callbacks[name] = callback; },
    setTimeout: (callback, delay) => { callbacks.timer = callback; callbacks.delay = delay; },
  };
  context.window = context;
  if (idleCallbackAvailable) {
    context.requestIdleCallback = (callback, options) => {
      callbacks.idle = callback;
      callbacks.idleOptions = options;
    };
  }
  vm.runInNewContext(configuredBootstrap, context);
  return { context, callbacks, scripts, consent };
}

for (const idleCallbackAvailable of [true, false]) {
  test(`GA4 destination is configured before early ecommerce events (${idleCallbackAvailable ? 'idle' : 'load fallback'})`, () => {
    const { context, callbacks, scripts, consent } = runBootstrap(idleCallbackAvailable);
    context.gtag('event', 'view_item', { items: [{ item_id: 'synthetic-variant' }] });
    const queue = context.dataLayer.map(command => Array.from(command));
    assert.equal(context.dataLayer[0], consent, 'Existing consent queue must not be reset');
    assert.deepEqual(queue.map(command => command[0]), ['consent', 'js', 'set', 'config', 'event']);
    assert.equal(queue[2][1], 'linker');
    assert.deepEqual(Array.from(queue[2][2].domains), [
      'luxemia.shop',
      'www.luxemia.shop',
      'checkout.luxemia.shop',
      'lovable-project-zlh0w.myshopify.com',
      'luxemiashop.myshopify.com',
      'luxemia.myshopify.com',
    ]);
    assert.equal(queue[2][2].accept_incoming, true);
    assert.equal(queue[3][1], measurementId);
    assert.equal(queue[3][2].send_page_view, false, 'SPA page tracking remains authoritative');
    assert.equal(queue[3][2].allow_google_signals, true);
    assert.equal(scripts.length, 0, 'Loading the external library must remain deferred');

    if (idleCallbackAvailable) {
      assert.equal(callbacks.idleOptions.timeout, 4000);
      callbacks.idle();
    } else {
      callbacks.load();
      assert.equal(callbacks.delay, 200);
      assert.equal(scripts.length, 0);
      callbacks.timer();
    }
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].async, true);
    assert.equal(scripts[0].src, `https://www.googletagmanager.com/gtag/js?id=${measurementId}`);
    assert.equal(context.dataLayer.filter(command => command[0] === 'config').length, 1);
    assert.equal(context.dataLayer.filter(command => command[0] === 'event').length, 1);
  });
}

test('approved Vercel preview host is included in the linker domain list', () => {
  const previewHost = 'luxemiashop-git-arena-preview.vercel.app';
  const { context } = runBootstrap(true, {
    host: previewHost,
    search: '?luxemia_preview_analytics=1',
    previewHost,
  });
  const linker = Array.from(context.dataLayer[2]);
  assert.equal(linker[1], 'linker');
  assert.deepEqual(Array.from(linker[2].domains), [
    'luxemia.shop',
    'www.luxemia.shop',
    'checkout.luxemia.shop',
    'lovable-project-zlh0w.myshopify.com',
    'luxemiashop.myshopify.com',
    'luxemia.myshopify.com',
    previewHost,
  ]);
});

test('cart analytics exclude free-text notes and body measurements but checkout retains them', async () => {
  const result = await build({
    entryPoints: [path.join(root, 'src/stores/cartStore.ts')],
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
    alias: { '@': path.join(root, 'src') },
    plugins: [{ name: 'no-network-checkout', setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/shopify$/ }, args => ({ path: args.path, namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
        contents: 'export const createStorefrontCheckout = async (...args) => { globalThis.analyticsCheckoutCalls.push(args); if (globalThis.analyticsCheckoutDeferred) return globalThis.analyticsCheckoutDeferred; return "https://shop.example/checkout"; }; export const fetchProductLookupByHandle=async()=>({status:"unavailable"}); export const fetchVariantLookupById=async()=>({status:"unavailable"}); export const fetchVariantLookupByIds=async()=>new Map();',
        loader: 'js',
      }));
    } }],
  });
  const originalWindow = globalThis.window;
  const originalStorage = globalThis.localStorage;
  const originalCalls = globalThis.analyticsCheckoutCalls;
  const originalDeferredCheckout = globalThis.analyticsCheckoutDeferred;
  const events = [];
  const storage = new Map();
  globalThis.window = { addEventListener() {}, gtag: (...args) => events.push(args) };
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  };
  globalThis.analyticsCheckoutCalls = [];
  globalThis.analyticsCheckoutDeferred = null;
  try {
    const module = { exports: {} };
    new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports);
    const store = module.exports.useCartStore;
    const privateNote = 'SYNTHETIC ONLY: email test@example.invalid; fit note';
    const cases = [
      undefined,
      [],
      [{ key: 'Custom Alteration Instructions', value: privateNote }],
      [{ key: 'Requested Custom Color', value: privateNote }],
      [{ key: 'Stitching Size', value: 'SYNTHETIC-MEASUREMENT-36' }],
      [{ key: 'Measurements', value: privateNote }],
      [{ key: 'Stitching Type', value: privateNote }],
    ];
    for (const customAttributes of cases) {
      events.length = 0;
      store.setState({ items: [] });
      const line = {
        variantId: 'gid://shopify/ProductVariant/1', variantTitle: 'M', quantity: 1,
        price: { amount: '100', currencyCode: 'USD' }, selectedOptions: [], customAttributes,
        product: { node: { id: 'gid://shopify/Product/1', handle: 'synthetic-menswear', title: 'Synthetic garment' } },
      };
      store.getState().addItem(line);
      store.getState().trackCartView();
      store.getState().updateQuantity(line.variantId, 2, customAttributes);
      store.getState().updateQuantity(line.variantId, 1, customAttributes);
      await store.getState().createCheckout();
      assert.deepEqual(store.getState().items[0].customAttributes, customAttributes);
      assert.deepEqual(globalThis.analyticsCheckoutCalls.at(-1)[0][0].customAttributes, customAttributes);
      assert.equal(store.getState().checkoutUrl, 'https://shop.example/checkout');
      assert.deepEqual(events.map(event => event[1]), [
        'add_to_cart', 'view_cart', 'add_to_cart', 'remove_from_cart',
        'begin_checkout', 'checkout_handoff_success',
      ]);

      store.getState().updateQuantity(line.variantId, 2, customAttributes);
      assert.equal(store.getState().checkoutUrl, null, 'cart edits invalidate the previously approved link');
      const eventCountBeforePreparation = events.length;
      await store.getState().createCheckout({ trackEvents: false });
      assert.equal(store.getState().checkoutUrl, 'https://shop.example/checkout', 'the edited cart gets a fresh URL');
      assert.equal(events.length, eventCountBeforePreparation, 'preparing the anchor does not report checkout intent');
      store.getState().trackCheckoutClick();
      assert.deepEqual(events.slice(-2).map(event => event[1]), ['begin_checkout', 'checkout_handoff_success']);
      store.getState().removeItem(line.variantId, customAttributes);
      assert.equal(store.getState().checkoutUrl, null, 'removing a line also invalidates the checkout link');
      for (const [, , payload] of events) {
        assert.equal(payload.items[0].item_tailoring_option, undefined, customAttributes?.[0]?.key);
        assert.equal(payload.items[0].item_id, line.variantId);
        assert.equal(payload.currency, 'USD');
        assert.doesNotMatch(JSON.stringify(payload), /test@example|SYNTHETIC-MEASUREMENT|fit note/);
      }
    }

    // An in-flight response for the previous cart must never restore its URL
    // after a shopper changes quantity; the UI can then prepare a fresh link.
    const raceLine = {
      variantId: 'gid://shopify/ProductVariant/1', variantTitle: 'M', quantity: 1,
      price: { amount: '100', currencyCode: 'USD' }, selectedOptions: [],
      product: { node: { id: 'gid://shopify/Product/1', handle: 'synthetic-menswear', title: 'Synthetic garment' } },
    };
    store.setState({ items: [raceLine], checkoutUrl: null, cartId: null, checkoutError: null, isLoading: false });
    let resolveDeferredCheckout;
    globalThis.analyticsCheckoutDeferred = new Promise(resolve => { resolveDeferredCheckout = resolve; });
    const staleRequest = store.getState().createCheckout({ trackEvents: false });
    store.getState().updateQuantity(raceLine.variantId, 2);
    resolveDeferredCheckout('https://shop.example/stale-checkout');
    assert.equal(await staleRequest, null);
    assert.equal(store.getState().checkoutUrl, null);
    globalThis.analyticsCheckoutDeferred = null;
    assert.equal(await store.getState().createCheckout({ trackEvents: false }), 'https://shop.example/checkout');
    assert.equal(store.getState().checkoutUrl, 'https://shop.example/checkout');

    // Old carts are not exempt: the persisted fulfillment notes survive
    // rehydration but cannot become event dimensions when the bag is reopened.
    const persistedAttributes = [
      { key: 'Custom Alteration Instructions', value: privateNote },
      { key: 'Requested Custom Color', value: privateNote },
    ];
    storage.set('shopify-cart', JSON.stringify({ version: 0, state: {
      items: [{
        variantId: 'gid://shopify/ProductVariant/1', variantTitle: 'M', quantity: 1,
        price: { amount: '100', currencyCode: 'USD' }, selectedOptions: [],
        customAttributes: persistedAttributes,
        product: { node: { id: 'gid://shopify/Product/1', handle: 'synthetic-menswear', title: 'Synthetic garment' } },
      }], cartId: null, checkoutUrl: null,
    } }));
    await store.persist.rehydrate();
    store.getState().trackCartView();
    assert.deepEqual(store.getState().items[0].customAttributes, persistedAttributes);
    assert.equal(events.at(-1)[2].items[0].item_tailoring_option, undefined);
    assert.doesNotMatch(JSON.stringify(events.at(-1)), /test@example/);

    for (const [key, value, expected] of [
      ['Stitching Type', 'Semi Stitched', 'Semi Stitched'],
      ['Stitching Type', 'Ready to Wear', 'Ready to Wear'],
      ['Stitching Type', 'Made to Measure (UDesign)', 'Made to Measure (UDesign)'],
      ['Tailoring', 'Tailored to order', 'Tailored to order'],
      ['Custom Size', 'Measurements must be confirmed before production', 'Custom Size'],
      ['Made to Order', 'Yes — confirmation required', 'Made to Order'],
    ]) {
      store.setState({ items: [] });
      store.getState().addItem({
        variantId: 'gid://shopify/ProductVariant/1', variantTitle: 'M', quantity: 1,
        price: { amount: '100', currencyCode: 'USD' }, selectedOptions: [],
        customAttributes: [{ key: 'Custom Alteration Instructions', value: privateNote }, { key, value }],
        product: { node: { id: 'gid://shopify/Product/1', handle: 'synthetic-menswear', title: 'Synthetic garment' } },
      });
      assert.equal(events.at(-1)[2].items[0].item_tailoring_option, expected);
      assert.doesNotMatch(JSON.stringify(events.at(-1)), /test@example/);
    }
    assert.equal(events.some(event => event[1] === 'purchase'), false, 'No purchase without verified order proof');
  } finally {
    globalThis.window = originalWindow;
    globalThis.localStorage = originalStorage;
    globalThis.analyticsCheckoutCalls = originalCalls;
    globalThis.analyticsCheckoutDeferred = originalDeferredCheckout;
  }
});
