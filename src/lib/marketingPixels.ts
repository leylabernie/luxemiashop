import { hasMarketingConsent, subscribeMarketingConsent, reloadWithMarketingDenied } from './marketingConsent.ts';

// Bootstrap contract from TikTok Events Manager's standard base code. Keep the
// https://business-api.tiktok.com/gateway/docs/index?doc_id=1795929012554754
// metadata and instance queues: events.js consumes these, not just track/page.
const TIKTOK_METHODS = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off',
  'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie',
  'holdConsent', 'revokeConsent', 'grantConsent'] as const;
type TikTokMethod = typeof TIKTOK_METHODS[number];
type TikTokQueue = unknown[][] & Record<TikTokMethod, (...args: unknown[]) => void>;
type TikTokPixelQueue = TikTokQueue & { _u?: string };
type TikTokSdk = TikTokQueue & {
  methods: readonly TikTokMethod[];
  setAndDefer: (queue: TikTokQueue, method: TikTokMethod) => void;
  instance: (id: string) => TikTokPixelQueue;
  load: (id: string, options?: Record<string, unknown>) => void;
  _i: Record<string, TikTokPixelQueue>;
  _t: Record<string, number>;
  _o: Record<string, Record<string, unknown>>;
};
type MetaPixel = ((...args: unknown[]) => void) & {
  queue: unknown[][]; callMethod?: (...args: unknown[]) => void;
  push?: MetaPixel; loaded?: boolean; version?: string;
};
type PinterestTag = ((...args: unknown[]) => void) & { queue: unknown[][]; version: string };

declare global {
  interface Window {
    luxemiaAnalyticsEnabled?: boolean;
    fbq?: MetaPixel;
    _fbq?: MetaPixel;
    pintrk?: PinterestTag;
    TiktokAnalyticsObject?: string;
    ttq?: TikTokSdk;
  }
}

export interface MarketingPixelIds { meta?: string; pinterest?: string; tiktok?: string }
const viteEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
export const MARKETING_PIXEL_IDS: MarketingPixelIds = {
  meta: viteEnv.VITE_META_PIXEL_ID, pinterest: viteEnv.VITE_PINTEREST_TAG_ID,
  tiktok: viteEnv.VITE_TIKTOK_PIXEL_ID,
};
export interface MarketingTracker {
  init: (customerEmail?: string | null) => void;
  pageView: (customerEmail?: string | null) => void;
  setCustomer: (customerEmail?: string | null) => void;
  viewContent: (contentId: string, value?: number, currency?: string) => void;
  addToCart: (contentId: string, value?: number, currency?: string, quantity?: number) => void;
  initiateCheckout: (value?: number, currency?: string, contentIds?: string[]) => void;
  revoke: () => void;
}

export function createMarketingTracker(ids: MarketingPixelIds, consentAllowed = hasMarketingConsent): MarketingTracker {
  let initialized = false;
  let normalizedCustomerEmail: string | undefined;
  let pinterestIdentityEmail: string | undefined;
  const allowed = () => typeof window !== 'undefined' && window.luxemiaAnalyticsEnabled === true && consentAllowed();
  const normalizeEmail = (customerEmail?: string | null) =>
    customerEmail ? (customerEmail.trim().toLowerCase() || undefined) : undefined;
  const safely = (call: () => void) => { try { call(); } catch { /* Never break shopping. */ } };
  function loadScript(src: string) {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    document.head.appendChild(script);
  }
  function initMeta() {
    if (!ids.meta || window.fbq) return;
    const fbq: MetaPixel = Object.assign(function (...args: unknown[]) {
      if (!allowed()) {
        if (args[0] === 'consent' && args[1] === 'revoke') fbq.callMethod?.(...args);
        return;
      }
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    }, { queue: [] as unknown[][], loaded: true, version: '2.0' });
    fbq.push = fbq;
    window.fbq = fbq;
    window._fbq = fbq;
    fbq('init', ids.meta);
    loadScript('https://connect.facebook.net/en_US/fbevents.js');
  }
  function initPinterest() {
    if (!ids.pinterest || window.pintrk) return;
    const pintrk: PinterestTag = Object.assign(function (...args: unknown[]) {
      if (allowed()) pintrk.queue.push(args);
    }, { queue: [] as unknown[][], version: '3.0' });
    window.pintrk = pintrk;
    if (normalizedCustomerEmail) {
      pintrk('load', ids.pinterest, { em: normalizedCustomerEmail });
      pinterestIdentityEmail = normalizedCustomerEmail;
    } else {
      pintrk('load', ids.pinterest);
    }
    loadScript('https://s.pinimg.com/ct/core.js');
  }
  function initTikTok() {
    if (!ids.tiktok || window.ttq) return;
    window.TiktokAnalyticsObject = 'ttq';
    const setAndDefer = (queue: TikTokQueue, method: TikTokMethod) => {
      queue[method] = (...args: unknown[]) => {
        if (allowed()) queue.push([method, ...args]);
      };
    };
    const makeQueue = (): TikTokQueue => {
      // Methods are installed immediately below before the queue is exposed.
      const queue = [] as unknown as TikTokQueue;
      for (const method of TIKTOK_METHODS) setAndDefer(queue, method);
      return queue;
    };
    const sdkUrl = 'https://analytics.tiktok.com/i18n/pixel/events.js';
    const ttq: TikTokSdk = Object.assign(makeQueue(), {
      methods: TIKTOK_METHODS, setAndDefer,
      _i: {} as Record<string, TikTokPixelQueue>,
      _t: {} as Record<string, number>,
      _o: {} as Record<string, Record<string, unknown>>,
      instance(id: string) {
        const queue = ttq._i[id] ?? makeQueue();
        for (const method of TIKTOK_METHODS) setAndDefer(queue, method);
        return queue;
      },
      load(id: string, options: Record<string, unknown> = {}) {
        ttq._i[id] = Object.assign(makeQueue(), { _u: sdkUrl });
        ttq._t[id] = +new Date();
        ttq._o[id] = options;
        loadScript(`${sdkUrl}?sdkid=${encodeURIComponent(id)}&lib=ttq`);
      },
    });
    window.ttq = ttq;
    ttq.load(ids.tiktok);
  }
  // Enhanced-match identity is only retained while marketing consent is
  // granted. `null` explicitly clears it (signed-out shopper); `undefined`
  // leaves the current identity untouched for callers that have no identity.
  function rememberCustomerEmail(customerEmail?: string | null) {
    if (customerEmail === undefined) return;
    const previousEmail = normalizedCustomerEmail;
    normalizedCustomerEmail = allowed() ? normalizeEmail(customerEmail) : undefined;
    if (!normalizedCustomerEmail) {
      if (customerEmail === null && previousEmail && ids.pinterest && window.pintrk) {
        // Remove queued commands that could still associate a future anonymous
        // event with this account, then explicitly clear Pinterest's identity.
        window.pintrk.queue = window.pintrk.queue.filter((command) =>
          !command.some((argument) => argument && typeof argument === 'object'
            && 'em' in argument && (argument as { em?: unknown }).em === previousEmail),
        );
        safely(() => window.pintrk?.('set', { em: '' }));
      }
      pinterestIdentityEmail = undefined;
      return;
    }
    if (normalizedCustomerEmail === pinterestIdentityEmail) return;
    if (!initialized || !allowed() || !ids.pinterest || !window.pintrk) return;
    // Identity learned after load (SPA sign-in) still matches: Pinterest
    // accepts later `set` commands; a cleared email is simply never re-sent.
    safely(() => window.pintrk?.('set', { em: normalizedCustomerEmail }));
    pinterestIdentityEmail = normalizedCustomerEmail;
  }
  function setCustomer(customerEmail?: string | null) {
    rememberCustomerEmail(customerEmail);
  }
  function init(customerEmail?: string | null) {
    rememberCustomerEmail(customerEmail);
    if (initialized || !allowed() || (!ids.meta && !ids.pinterest && !ids.tiktok)) return;
    initialized = true;
    safely(initMeta); safely(initPinterest); safely(initTikTok);
  }
  function pageView(customerEmail?: string | null) {
    init(customerEmail);
    if (!initialized || !allowed()) return;
    if (ids.meta) safely(() => window.fbq?.('track', 'PageView'));
    if (ids.pinterest) safely(() => window.pintrk?.('track', 'pagevisit'));
    if (ids.tiktok) safely(() => window.ttq?.page());
  }
  function viewContent(contentId: string, value?: number, currency = 'USD') {
    if (!contentId) return;
    init();
    if (!initialized || !allowed()) return;
    const price = typeof value === 'number' && Number.isFinite(value) ? { value, currency } : {};
    if (ids.meta) safely(() => window.fbq?.('track', 'ViewContent', { content_ids: [contentId], content_type: 'product', ...price }));
    // Pinterest pagevisit belongs exclusively to the route tracker, not the PDP.
    if (ids.tiktok) safely(() => window.ttq?.track('ViewContent', { content_id: contentId, content_type: 'product', ...price }));
  }
  function addToCart(contentId: string, value?: number, currency = 'USD', quantity = 1) {
    if (!contentId) return;
    init();
    if (!initialized || !allowed()) return;
    const price = typeof value === 'number' && Number.isFinite(value) ? { value, currency } : {};
    const metaPayload = { content_ids: [contentId], content_type: 'product', contents: [{ id: contentId, quantity }], ...price };
    if (ids.meta) safely(() => window.fbq?.('track', 'AddToCart', metaPayload));
    if (ids.pinterest) safely(() => window.pintrk?.('track', 'addtocart', { content_ids: [contentId], ...price }));
    if (ids.tiktok) safely(() => window.ttq?.track('AddToCart', { content_id: contentId, content_type: 'product', ...price }));
  }
  function initiateCheckout(value?: number, currency = 'USD', contentIds: string[] = []) {
    init();
    if (!initialized || !allowed()) return;
    const price = typeof value === 'number' && Number.isFinite(value) ? { value, currency } : {};
    const payload = contentIds.length
      ? { ...price, content_ids: contentIds, content_type: 'product' }
      : price;
    if (ids.meta) safely(() => window.fbq?.('track', 'InitiateCheckout', payload));
    // Pinterest has no InitiateCheckout event: its `checkout` event means a
    // completed purchase. Firing it here counted every checkout click as a
    // paid order (Dec 2026: Pinterest reported 3 checkouts / $432 with zero
    // real Shopify orders). Purchase tracking belongs on the thank-you page
    // via the Pinterest app, not here.
    if (ids.tiktok) safely(() => window.ttq?.track('InitiateCheckout', payload));
  }
  function revoke() {
    normalizedCustomerEmail = undefined;
    pinterestIdentityEmail = undefined;
    // Clear not-yet-delivered work before the consent controller reloads denied.
    // Already-started requests cannot be undone by JavaScript.
    if (ids.meta) safely(() => { if (window.fbq?.queue) window.fbq.queue.length = 0; window.fbq?.('consent', 'revoke'); });
    if (ids.pinterest) safely(() => { if (window.pintrk?.queue) window.pintrk.queue.length = 0; });
    if (ids.tiktok) safely(() => {
      const ttq = window.ttq;
      if (!ttq) return;
      if (Array.isArray(ttq)) ttq.length = 0;
      for (const queue of Object.values(ttq._i ?? {})) if (Array.isArray(queue)) queue.length = 0;
      ttq.revokeConsent?.();
      ttq.disableCookie?.();
    });
  }
  return { init, pageView, setCustomer, viewContent, addToCart, initiateCheckout, revoke };
}
const defaultTracker = createMarketingTracker(MARKETING_PIXEL_IDS);
subscribeMarketingConsent(consent => {
  if (consent !== 'granted') {
    defaultTracker.revoke();
    if (typeof window !== 'undefined' && (window.fbq || window.pintrk || window.ttq)) reloadWithMarketingDenied();
  }
});
export const initMarketingPixels = defaultTracker.init;
export const setMarketingCustomer = defaultTracker.setCustomer;
export const trackMarketingPageView = defaultTracker.pageView;
export const trackMarketingViewContent = defaultTracker.viewContent;
export const trackMarketingAddToCart = defaultTracker.addToCart;
export const trackMarketingInitiateCheckout = defaultTracker.initiateCheckout;
