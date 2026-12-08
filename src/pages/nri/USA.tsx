import { US_IMPORT_COVERAGE_NOTICE } from '@/config/shippingPolicy';
import { Truck, Shield, Clock } from 'lucide-react';
import NRILandingPage from './NRILandingPage';
import { RETURN_POLICY_FAQ_ANSWER } from '@/lib/returnPolicyCopy';
import usaLanding from '@/config/usaLandingPage.json';

const USA = () => (
  <NRILandingPage
    config={{
      country: 'the United States',
      countryCode: 'US',
      slug: 'indian-ethnic-wear-usa',
      seoTitle: usaLanding.title,
      seoDescription: usaLanding.description,
      heroTitle: usaLanding.heading,
      heroIntro: usaLanding.intro,
      heroSubtitle: 'Product Details, Sizing Guidance and Tracked Shipping',
      shippingTime: 'tracking provided after dispatch',
      shippingCost: '$14.99 per order; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout',
      customsNote: US_IMPORT_COVERAGE_NOTICE,
      faqs: [
        {
          question: 'How long does shipping to the United States take?',
          answer: 'Tracking is provided after dispatch, and carrier transit begins after dispatch. Delivery timing depends on the product, any selected tailoring, and the service shown at checkout. Contact LuxeMia before ordering if your event date is time-sensitive.',
        },
        {
          question: 'Is shipping free to the United States?',
          answer: 'Shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
        },
        {
          question: 'Will taxes be charged?',
          answer: US_IMPORT_COVERAGE_NOTICE,
        },
        {
          question: 'Can I return an item?',
          answer: RETURN_POLICY_FAQ_ANSWER,
        },
        {
          question: 'Do you offer custom sizing?',
          answer: 'Sizing and tailoring options vary by garment. Review the product page and size selector, or contact LuxeMia before ordering if you need measurement help.',
        },
      ],
      benefits: [
        { icon: Truck, title: 'U.S. Delivery', description: '$14.99 per order; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout' },
        { icon: Shield, title: 'Clear Policies', description: 'Shipping and damage-claim terms online' },
        { icon: Clock, title: 'Tracked', description: 'Tracking provided after dispatch' },
      ],
    }}
  />
);

export default USA;
