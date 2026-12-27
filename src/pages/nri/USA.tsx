import { US_IMPORT_COVERAGE_NOTICE } from '@/config/shippingPolicy';
import { Truck, Shield, Clock } from 'lucide-react';
import NRILandingPage from './NRILandingPage';
import usaLanding from '@/config/usaLandingPage.json';
import { USA_LANDING_FAQS } from '@/config/usaLandingFaqs';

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
      faqs: USA_LANDING_FAQS,
      benefits: [
        { icon: Truck, title: 'U.S. Delivery', description: '$14.99 per order; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout' },
        { icon: Shield, title: 'Clear Policies', description: 'Shipping and damage-claim terms online' },
        { icon: Clock, title: 'Tracked', description: 'Tracking provided after dispatch' },
      ],
    }}
  />
);

export default USA;
