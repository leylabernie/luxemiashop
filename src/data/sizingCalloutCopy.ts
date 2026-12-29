import { ALTERATION_CREDIT_SUMMARY } from '../lib/returnPolicyCopy.js';
import { SHIPPING_TIMING_NOTICE } from '../config/shippingPolicy.js';

/**
 * Single source for the shopping callouts shown on the sizing guide pages
 * (/blog/indian-to-us-clothing-size-conversion-guide and /sizing-measurements-guide).
 * Every claim is taken from the existing shipping / returns policy copy:
 * Ready-to-Ship timing is an estimate, the alteration credit and seam allowance
 * apply only to eligible custom-stitched blouses, cholis and suit tops, and the
 * 7-day notification window covers return requests and damage / defect reports without excluding mandatory rights.
 */
export const SIZING_CALLOUT_TOP = {
  text: `Found your measurements? Shop authentic Ready-to-Ship sarees, lehengas and suits. ${SHIPPING_TIMING_NOTICE}`,
  label: 'Shop Ready-to-Ship Collection',
  href: '/ready-to-ship',
} as const;

export const SIZING_CALLOUT_FIT = {
  heading: 'Worried about fit?',
  text: `${ALTERATION_CREDIT_SUMMARY} Check each listing for the exact stitching status and size options.`,
  label: 'Browse Wedding Guest Outfits',
  href: '/collections/wedding-guest-outfits',
} as const;

export const SIZING_CALLOUT_END = {
  heading: 'Planning for a wedding or festival?',
  text: 'Explore our collections of sarees, lehengas and sharara suits. For U.S. deliveries, no tariffs or import fees are collected at your doorstep; applicable sales tax is calculated at checkout.',
  label: 'Explore All Collections',
  href: '/collections',
} as const;

const ASIDE_CLASS = 'not-prose my-10 rounded-xl border border-primary/30 bg-primary/10 p-5 sm:p-6';
const TEXT_CLASS = 'mb-4 text-sm leading-relaxed text-foreground';
const CTA_CLASS = 'inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground no-underline hover:opacity-90';

type Callout = { heading?: string; text: string; label: string; href: string };

const htmlCallout = (callout: Callout, ariaLabel: string) =>
  `<aside class="${ASIDE_CLASS}" aria-label="${ariaLabel}"><p class="${TEXT_CLASS}">${
    callout.heading ? `<strong>${callout.heading}</strong> ` : ''
  }${callout.text}</p><p><a class="${CTA_CLASS}" href="${callout.href}">${callout.label} →</a></p></aside>`;

/** Static HTML versions for blog article bodies (sanitized by the blog renderer). */
export const sizingFitCalloutHtml = htmlCallout(SIZING_CALLOUT_FIT, 'Fit support');
export const sizingEndCalloutHtml = htmlCallout(SIZING_CALLOUT_END, 'Shop LuxeMia collections');

/**
 * "Shop the look" internal links shared by the sizing guide, the size-conversion
 * article and the wedding terms glossary (React block and prerendered HTML).
 */
export const SHOP_THE_LOOK_LINKS = [
  { href: '/indian-ethnic-wear-usa', label: 'Shop Indian ethnic wear in the USA' },
  { href: '/sarees', label: 'Indian wedding guest sarees' },
  { href: '/lehengas', label: 'Ready-to-wear lehengas' },
  { href: '/collections/wedding-guest-outfits', label: 'Haldi outfits & Indian wedding guest outfits' },
] as const;

const escapeText = (value: string) => value.replace(/&/g, '&amp;');

export const shopTheLookHtml = (excludeHrefs: readonly string[] = []) =>
  `<aside class="${ASIDE_CLASS}" aria-label="Shop the look"><p class="${TEXT_CLASS}"><strong>Shop the look</strong></p><ul class="space-y-2 text-sm">${SHOP_THE_LOOK_LINKS
    .filter(link => !excludeHrefs.includes(link.href))
    .map(link => `<li><a class="text-primary underline" href="${escapeText(link.href)}">${escapeText(link.label)}</a></li>`)
    .join('')}</ul></aside>`;
