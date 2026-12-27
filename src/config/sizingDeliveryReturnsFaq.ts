import type { FAQItem } from '@/lib/schema';

// Shared delivery, sizing and returns FAQ. Rendered visibly on the SPA pages and
// in prerendered HTML, and mirrored into FAQPage JSON-LD, so markup matches the
// on-page text. Keep these answers in line with src/lib/returnPolicyCopy.ts.
export const DELIVERY_FAQ: FAQItem = {
  question: 'How long does delivery take?',
  answer:
    'Ready-to-ship orders arrive in 5–7 business days to the US, UK, and Canada via DHL or FedEx. Custom stitching takes 15–18 business days total after your measurements and service details are confirmed. Timing is an estimate, not a guarantee.',
};

export const SIZING_FAQ: FAQItem = {
  question: 'What sizes are available?',
  answer:
    'Standard sizes run from XS (34") to XXL (44"). Choose your size on the product page, and use Custom Fit tailoring where a listing offers it. Compare your measurements with the size guide before ordering.',
};

export const RETURNS_FAQ: FAQItem = {
  question: 'What is your return policy?',
  answer:
    'For U.S. deliveries, notify hello@luxemia.shop within 48 hours of delivery with 2–3 clear photos of the item and its tags. No unboxing video is required. Dispatch eligible non-custom returns within 14 calendar days of delivery. Preference returns carry a 10% restocking fee, waived for verified defects or LuxeMia errors. Custom Fit and custom-stitched items are final sale for preference returns.',
};

export const SIZING_DELIVERY_RETURNS_FAQS: FAQItem[] = [DELIVERY_FAQ, SIZING_FAQ, RETURNS_FAQ];
