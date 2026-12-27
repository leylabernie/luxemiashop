import type { FAQItem } from '@/lib/schema';
import { US_SHIPPING_RATE_NOTICE } from './shippingPolicy';
import { SHIPPING_TIMING_NOTICE } from './shippingTiming.cjs';
import { SIZING_DELIVERY_RETURNS_FAQS } from './sizingDeliveryReturnsFaq';

export const WEDDING_GUEST_FAQS: FAQItem[] = [
  {
    question: 'How do I choose an outfit for an Indian wedding?',
    answer: 'Use the invitation and the host or family as the source of truth for each event’s dress code, color guidance, and formality. Customs vary. Then compare the exact product listing for included pieces, fabric, sizes, price, and availability.',
  },
  {
    question: 'Which colors should a wedding guest avoid?',
    answer: 'There is no single rule that applies to every Indian wedding. Follow the invitation and ask the couple, host, or family when a color or dress expectation is unclear.',
  },
  {
    question: 'How do I compare a saree and a salwar kameez?',
    answer: 'Compare the dressing method, movement, fabric, included pieces, available sizes, and measurements on each exact listing. Choose a silhouette that fits the event guidance and that you can wear comfortably.',
  },
  {
    question: 'Do you ship Indian wedding guest outfits to the United States?',
    answer: `LuxeMia ships Indian wedding guest outfits to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. ${US_SHIPPING_RATE_NOTICE} ${SHIPPING_TIMING_NOTICE}`,
  },
  {
    question: 'Can I repeat an outfit at multiple wedding events?',
    answer: 'Ask the host if separate events have different dress codes. If one outfit satisfies the stated guidance for more than one event, repeating it is a personal choice.',
  },
  ...SIZING_DELIVERY_RETURNS_FAQS,
];
