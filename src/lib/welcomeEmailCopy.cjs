'use strict';

/**
 * FIRST10 welcome email copy — the message that goes out when
 * `api/sync-lead.ts` tags a Shopify customer `FIRST10_LEAD`.
 *
 * Why this is a module and not just a paragraph in a doc: every number here is
 * read from `src/config/shippingTiming.cjs` and mirrors
 * `src/lib/returnPolicyCopy.ts` / `src/config/welcomeOffer.ts`, and
 * `tests/welcomeEmailCopy.test.cjs` fails if those sources move. An email that
 * drifts from /shipping or /returns is the same defect as a pin that does —
 * it is a claim in writing, sent to a named person.
 *
 * ── Two claims from the original brief are deliberately NOT here ─────────────
 *
 * 1. "Delivery Guarantee: 5–7 Day Expedited International Shipping via DHL".
 *    The approved model separates handling from transit: Ready-to-Ship means
 *    stocked, ready-made sizes dispatch promptly after the 3-Point Quality
 *    Assurance Check; U.S. USPS Standard can take up to 14 days after dispatch,
 *    while DHL Express takes 5–6 days after dispatch. Custom Fit and requested
 *    finishing can add up to 3 business days of handling after complete details
 *    are confirmed. All dates are estimates, not guarantees.
 *
 * 2. "$20 Saree/Lehenga Custom Alteration Credit Guarantee". The published
 *    policy (`returnPolicyCopy.ALTERATION_CREDIT_SUMMARY`) is **up to** $20 USD
 *    in Local Alteration Credit on custom-stitched blouses, cholis and suit tops,
 *    claimed by emailing a local tailor's receipt to hello@luxemia.shop within
 *    14 days of delivery, backed by a 2-inch internal seam allowance where
 *    garment construction permits. It is a credit against a local tailor's work,
 *    not a guarantee, and not an alteration service for sarees or lehengas.
 *
 * Nothing here may add a claim the storefront does not publish: no shipment
 * insurance, no "handcrafted", no "designer", no fit guarantee, no promise that
 * an email is on its way.
 */

const timing = require('../config/shippingTiming.cjs');

// Mirror of src/config/welcomeOffer.ts (WELCOME_OFFER). The parity test reads
// the TS source directly, so changing one without the other fails CI.
const FIRST10_CODE = 'FIRST10';
const FIRST10_PERCENT = 10;

// Mirror of src/lib/returnPolicyCopy.ts.
const RETURN_CLAIM_WINDOW = '48 hours';
const LOCAL_ALTERATION_CREDIT_USD = 20;
const ALTERATION_CLAIM_DAYS = 14;
const SEAM_ALLOWANCE_INCHES = 2;
const SUPPORT_EMAIL = 'hello@luxemia.shop';
const SUPPORT_PHONE = '+1-215-341-9990';
const STORE_ORIGIN = 'https://luxemia.shop';

const READY_TO_SHIP_WINDOW = timing.READY_TO_SHIP_DISPATCH_NOTICE;
const DISPATCH_WINDOW = `up to ${timing.CUSTOM_DISPATCH_MAX_DAYS} business days`;
const TRANSIT_WINDOW = `up to ${timing.USPS_STANDARD_TRANSIT_MAX_DAYS} days after dispatch`;
const EXPRESS_WINDOW = `${timing.DHL_EXPRESS_TRANSIT_MIN_DAYS}–${timing.DHL_EXPRESS_TRANSIT_MAX_DAYS} days after dispatch`;
const CUSTOM_TAILORED_WINDOW = `up to ${timing.CUSTOM_DISPATCH_MAX_DAYS} business days of handling`;

/** The one sentence in which the word "guaranteed" may appear. */
const DELIVERY_NOT_GUARANTEED_SENTENCE = 'Delivery dates are estimates and are not guaranteed.';

/**
 * CAN-SPAM (and the UK/CA equivalents) require a valid physical postal address
 * in every commercial email. luxemia.shop publishes only "Philadelphia, PA ·
 * U.S. Support Desk" (Footer.tsx) — no street address — so this stays an
 * obvious placeholder rather than an invented one. The test asserts it is still
 * bracketed, i.e. that nobody can send this template without filling it in.
 */
const POSTAL_ADDRESS_PLACEHOLDER =
  '[OWNER: registered business postal address — required in every commercial email]';

const UNSUBSCRIBE_PLACEHOLDER =
  '[OWNER: unsubscribe link from your sending tool — must work in one click]';

/** Gates that must be cleared before this email is sent to anyone. */
const WELCOME_EMAIL_PREREQUISITES = [
  `${FIRST10_CODE} exists as an ACTIVE Shopify discount (${FIRST10_PERCENT}% off, one use per customer, online store channel). src/config/welcomeOffer.ts warns in-code that advertising a dead code is worse than no code.`,
  'The postal address and unsubscribe placeholders below are filled in with real values.',
  `The sending domain for ${SUPPORT_EMAIL} has SPF/DKIM configured, so the first email a new subscriber gets is not junk-foldered.`,
  'The Flow condition still requires marketing consent (accepts_marketing), so a transactional cart capture is never emailed as a subscriber.',
];

/**
 * Blocks in send order. `includeWhen` keeps a block out of the email entirely
 * rather than sending it with an empty body — a disabled offer must not be
 * advertised, which is how the storefront already behaves
 * (`WELCOME_OFFER.enabled ? code : null`).
 */
const WELCOME_EMAIL_BLOCKS = [
  {
    id: 'offer',
    heading: `Your ${FIRST10_CODE} code`,
    body: `Use code ${FIRST10_CODE} at checkout for ${FIRST10_PERCENT}% off an eligible first order. `
      + 'One use per customer. Final eligibility is confirmed at checkout.',
    /** @param {{ offerEnabled?: boolean }} context */
    includeWhen: (context) => context.offerEnabled !== false,
  },
  {
    id: 'delivery',
    heading: 'When it arrives',
    body: `Orders ship from India. ${READY_TO_SHIP_WINDOW} `
      + `For U.S. orders, USPS Standard transit can take ${TRANSIT_WINDOW}; DHL Express takes ${EXPRESS_WINDOW} `
      + `and its rate is quoted at checkout. Semi-stitched selections and requested Custom Fit, blouse stitching, `
      + `pico & fall, or other finishing add ${CUSTOM_TAILORED_WINDOW} before dispatch after complete measurements `
      + `and service details are confirmed; count this handling once per outfit. With the full handling window, `
      + `allow up to 17 days from order via USPS Standard or about 8–9 days total via DHL Express. Every listing `
      + 'states the supplied construction and the selected option; tracking is sent after dispatch. '
      + `${DELIVERY_NOT_GUARANTEED_SENTENCE}`,
  },
  {
    id: 'fit',
    heading: 'If the fit needs a touch-up',
    body: `Custom-stitched blouses, cholis and suit tops include a ${SEAM_ALLOWANCE_INCHES}-inch `
      + 'internal seam allowance on both side seams where garment construction permits, plus up to '
      + `$${LOCAL_ALTERATION_CREDIT_USD} USD in Local Alteration Credit when you email your local `
      + `tailor's receipt to ${SUPPORT_EMAIL} within ${ALTERATION_CLAIM_DAYS} days of delivery. `
      + `Eligible non-custom U.S. returns must be requested within ${RETURN_CLAIM_WINDOW} after `
      + 'delivery and dispatched within 14 calendar days after delivery, with written approval. '
      + 'Preference returns require customer-paid tracked postage and a 10% restocking fee. '
      + 'Choose an original-payment refund or optional store credit. Custom-stitched and '
      + 'personalized items, jewelry and other excluded items are not eligible for preference '
      + `returns. If something arrives damaged, defective, materially misdescribed, incorrect `
      + `or incomplete, contact us within ${RETURN_CLAIM_WINDOW} after delivery with photos for a `
      + 'full refund or replacement, with no restocking fee and approved return postage '
      + 'reimbursed against your receipt. Mandatory consumer rights remain unaffected; see /returns.',
  },
  {
    id: 'support',
    heading: 'Talk to a person',
    body: `Reply to this email, write to ${SUPPORT_EMAIL}, or message ${SUPPORT_PHONE} on WhatsApp. `
      + `The support desk is in Philadelphia. Shipping, returns and alteration terms are published at `
      + `${STORE_ORIGIN}/shipping, ${STORE_ORIGIN}/returns and ${STORE_ORIGIN}/alterations.`,
  },
];

const WELCOME_EMAIL_SUBJECT = `Your ${FIRST10_CODE} code is ready — plus what to expect on delivery`;

const WELCOME_EMAIL_PREHEADER =
  `${FIRST10_PERCENT}% off an eligible first order, tracked delivery from India, and up to `
  + `$${LOCAL_ALTERATION_CREDIT_USD} Local Alteration Credit if a local tailor adjusts the fit.`;

/**
 * The permission + identity footer every commercial email must carry. Kept as a
 * separate export so a sending tool can bind it to its own unsubscribe merge tag.
 */
const WELCOME_EMAIL_LEGAL_FOOTER = [
  "You're receiving this because you subscribed at luxemia.shop.",
  `Unsubscribe any time: ${UNSUBSCRIBE_PLACEHOLDER}`,
  `LuxeMia · ${POSTAL_ADDRESS_PLACEHOLDER}`,
].join('\n');

/**
 * Render the email. Plain text on purpose: it pastes into Shopify Email, a Flow
 * internal notification, or any provider without template work.
 *
 * @param {object} [context]
 * @param {string} [context.firstName]  Shopify customer first name, if captured.
 * @param {boolean} [context.offerEnabled]  false omits the discount block entirely.
 */
function buildWelcomeEmail(context = {}) {
  const blocks = WELCOME_EMAIL_BLOCKS.filter(
    (block) => typeof block.includeWhen === 'function' ? block.includeWhen(context) : true,
  ).map(({ id, heading, body }) => ({ id, heading, body }));

  const greeting = context.firstName ? `Hi ${context.firstName},` : 'Hi,';
  const text = [
    greeting,
    '',
    'Thank you for joining LuxeMia. Here is everything you need for your first order.',
    '',
    ...blocks.flatMap((block) => [block.heading.toUpperCase(), block.body, '']),
    WELCOME_EMAIL_LEGAL_FOOTER,
    '',
  ].join('\n');

  return {
    subject: WELCOME_EMAIL_SUBJECT,
    preheader: WELCOME_EMAIL_PREHEADER,
    blocks,
    legalFooter: WELCOME_EMAIL_LEGAL_FOOTER,
    text,
  };
}

module.exports = {
  FIRST10_CODE,
  FIRST10_PERCENT,
  RETURN_CLAIM_WINDOW,
  LOCAL_ALTERATION_CREDIT_USD,
  ALTERATION_CLAIM_DAYS,
  SEAM_ALLOWANCE_INCHES,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
  STORE_ORIGIN,
  READY_TO_SHIP_WINDOW,
  DISPATCH_WINDOW,
  TRANSIT_WINDOW,
  EXPRESS_WINDOW,
  CUSTOM_TAILORED_WINDOW,
  DELIVERY_NOT_GUARANTEED_SENTENCE,
  POSTAL_ADDRESS_PLACEHOLDER,
  UNSUBSCRIBE_PLACEHOLDER,
  WELCOME_EMAIL_PREREQUISITES,
  WELCOME_EMAIL_BLOCKS,
  WELCOME_EMAIL_SUBJECT,
  WELCOME_EMAIL_PREHEADER,
  WELCOME_EMAIL_LEGAL_FOOTER,
  buildWelcomeEmail,
};
