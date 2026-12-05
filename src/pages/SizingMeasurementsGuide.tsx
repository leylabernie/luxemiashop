import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import SEOHead from '@/components/seo/SEOHead';
import SizingMeasurementsContent from '@/components/SizingMeasurementsContent';
import { measurementFaqs, measurementTitle, measurementDescription } from '@/data/sizingMeasurements';
import { howToMeasureSchema } from '@/lib/schema/howTo';

const SizingMeasurementsGuide = () => (
  <div className="min-h-screen bg-background">
    <SEOHead
      title={measurementTitle}
      titleMaxLength={60}
      description={measurementDescription}
      canonical="https://luxemia.shop/sizing-measurements-guide"
      faqs={measurementFaqs}
      additionalSchemas={[howToMeasureSchema()]}
    />
    <Header />
    <main><SizingMeasurementsContent /></main>
    <Footer />
  </div>
);

export default SizingMeasurementsGuide;
