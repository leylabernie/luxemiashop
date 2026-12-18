import { useEffect, useRef, useState } from 'react';
import { MARKETING_PIXEL_IDS, trackMarketingPageView } from '@/lib/marketingPixels';
import { useOptionalAuth } from '@/hooks/useAuth';
import {
  getMarketingConsent,
  reloadWithMarketingDenied,
  setMarketingConsent,
  subscribeMarketingConsent,
  type MarketingConsentChoice,
} from '@/lib/marketingConsent';

/** Marketing-only controls; this does not change analytics or checkout consent. */
export default function MarketingConsent() {
  const [consent, setConsent] = useState(getMarketingConsent);
  const { user, loading } = useOptionalAuth();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isProductRoute, setIsProductRoute] = useState(false);
  const [isHomepageRoute, setIsHomepageRoute] = useState(false);
  const choicesButton = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // No pixels configured → nothing to consent to. Suppress the initial
  // unknown-state banner so first-time mobile shoppers keep the page
  // unblocked; the shopper can still open Privacy choices manually.
  const hasPixels = Boolean(
    MARKETING_PIXEL_IDS.meta || MARKETING_PIXEL_IDS.pinterest || MARKETING_PIXEL_IDS.tiktok,
  );
  const visible = (consent === 'unknown' && hasPixels && !dismissed) || open;

  useEffect(() => {
    setIsProductRoute(
      typeof window !== 'undefined' && window.location.pathname.startsWith('/product/'),
    );
    setIsHomepageRoute(
      typeof window !== 'undefined' && window.location.pathname === '/',
    );
  }, []);
  useEffect(() => subscribeMarketingConsent(setConsent), []);
  useEffect(() => { if (open) title.current?.focus(); }, [open]);
  useEffect(() => {
    if (consent === 'granted' && !loading) trackMarketingPageView(user?.email || undefined);
  }, [consent, loading, user?.email]);

  const choose = (choice: MarketingConsentChoice) => {
    setMarketingConsent(choice);
    if (choice === 'denied' && consent === 'granted') reloadWithMarketingDenied();
    setOpen(false);
    setDismissed(false);
    choicesButton.current?.focus();
  };

  return (
    <>
      <button
        ref={choicesButton}
        type="button"
        aria-expanded={visible}
        aria-controls="marketing-privacy-choices"
        onClick={() => { setDismissed(false); setOpen(true); }}
        className={
          visible
            ? 'sr-only focus:not-sr-only focus:fixed focus:bottom-16 focus:left-2 focus:z-50 focus:rounded-md focus:border focus:border-foreground/30 focus:bg-background focus:px-2.5 focus:py-1.5 focus:text-[11px] focus:text-foreground focus:shadow-md'
            : `fixed ${isProductRoute ? 'bottom-[calc(8rem+env(safe-area-inset-bottom,0px))]' : 'bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))]'} left-2 z-40 rounded-full border border-foreground/25 bg-background/95 px-2.5 py-1 text-[10px] leading-none text-foreground/85 shadow-sm backdrop-blur-sm transition-colors hover:bg-card hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${isHomepageRoute ? 'lg:bottom-auto lg:top-[9.5rem] lg:left-auto lg:right-3' : 'lg:bottom-2 lg:left-2'}`
        }
      >
        Privacy choices
      </button>
      {visible && (
        <section
          id="marketing-privacy-choices"
          aria-labelledby="marketing-privacy-title"
          className={`fixed ${isProductRoute ? 'bottom-[calc(8.5rem+env(safe-area-inset-bottom,0px))]' : 'bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))]'} left-2 right-2 z-50 isolate max-h-[40dvh] overflow-y-auto rounded-lg border border-foreground/25 bg-background/95 p-2.5 text-foreground shadow-xl backdrop-blur-sm sm:left-3 sm:right-auto sm:max-w-[280px] sm:p-3 ${isHomepageRoute ? 'lg:bottom-auto lg:top-[9.5rem] lg:left-auto lg:right-3' : 'lg:bottom-2 lg:left-2'}`}
        >
          <div className="flex items-start justify-between gap-2">
            <h2 ref={title} tabIndex={-1} id="marketing-privacy-title" className="text-xs font-medium leading-snug">
              Marketing privacy choices
            </h2>
            <button
              type="button"
              onClick={() => { setOpen(false); setDismissed(true); choicesButton.current?.focus(); }}
              className="-mt-1 -mr-1 min-h-7 px-1.5 text-[11px] underline"
              aria-label="Close marketing privacy choices"
            >
              Close
            </button>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-foreground/85">
            Optional Meta, Pinterest, and TikTok ad pixels stay off unless you accept for this visit; reject anytime.{' '}
            <a href="/privacy" className="underline underline-offset-2">Privacy Policy</a>
          </p>
          <details className="mt-1 text-[11px] text-foreground/75">
            <summary className="cursor-pointer select-none font-medium text-foreground/80 underline underline-offset-2">
              More details
            </summary>
            <p className="mt-1 leading-relaxed">
              When accepted, partners may receive page/product browsing info and cookie IDs to measure and personalize ads.
              Acceptance lasts until reload; rejection is saved when browser storage is available. Shopping, analytics, and
              checkout settings are unaffected.
            </p>
            <p className="mt-1 text-[10px]" role="status">
              {consent === 'granted' ? 'Marketing pixels: allowed.' : 'Marketing pixels: off.'}
            </p>
          </details>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => choose('denied')}
              className="min-h-8 rounded-md border border-foreground px-2 py-1.5 text-[11px] font-medium transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {consent === 'granted' ? 'Withdraw permission' : 'Reject'}
            </button>
            <button
              type="button"
              onClick={() => choose('granted')}
              className="min-h-8 rounded-md border border-foreground bg-foreground px-2 py-1.5 text-[11px] font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Accept
            </button>
          </div>
        </section>
      )}
    </>
  );
}
