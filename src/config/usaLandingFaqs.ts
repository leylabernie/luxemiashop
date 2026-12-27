import type { FAQItem } from '@/lib/schema';
import { US_IMPORT_COVERAGE_NOTICE } from './shippingPolicy';
import { DELIVERY_FAQ, RETURNS_FAQ, SIZING_FAQ } from './sizingDeliveryReturnsFaq';

// Delivery, sizing and returns come from the shared FAQ so this page can't drift
// from the other storefront pages.
export const USA_LANDING_FAQS: FAQItem[] = [
  DELIVERY_FAQ,
  {
    question: 'Is shipping free to the United States?',
    answer: 'Shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
  },
  {
    question: 'Will taxes be charged?',
    answer: US_IMPORT_COVERAGE_NOTICE,
  },
  SIZING_FAQ,
  RETURNS_FAQ,
];
