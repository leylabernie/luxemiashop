import { motion } from 'framer-motion';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import SEOHead from '@/components/seo/SEOHead';
import { AlertTriangle, FileText, Scale } from 'lucide-react';
import { CUSTOM_RETURN_EXCLUSION, OTHER_RETURN_EXCLUSIONS, RETURN_CLAIM_WINDOW, RETURN_EVIDENCE_REQUIREMENT, US_RETURN_ELIGIBILITY, US_RETURN_CONDITION, US_RETURN_COST } from '@/lib/returnPolicyCopy';

const Terms = () => {
  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="Terms of Service — LuxeMia"
        description="Review the LuxeMia terms of service. Understand our policies on orders, payments, shipping, and returns before shopping."
        canonical="https://luxemia.shop/terms"
      />
      <Header />
      
      <main className="pt-[90px] lg:pt-[132px] pb-16">
        <section className="py-16 lg:py-24 bg-gradient-to-b from-secondary to-background">
          <div className="container mx-auto px-4 lg:px-8 text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-full mb-6">
                <Scale className="w-4 h-4" />
                <span className="text-sm font-medium">Legal Agreement</span>
              </div>
              <h1 className="text-4xl md:text-5xl font-serif mb-6">Terms of Service</h1>
              <p className="text-muted-foreground">Last updated: December 5, 2026</p>
              <p className="text-muted-foreground mt-2 max-w-2xl mx-auto">
                Please read these terms carefully before making a purchase. By using our services, 
                you agree to be legally bound by these terms.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Important Notice */}
        <section className="py-8 bg-destructive/10 border-y border-destructive/20">
          <div className="container mx-auto px-4 lg:px-8">
            <div className="flex items-start gap-4 max-w-4xl mx-auto">
              <AlertTriangle className="w-6 h-6 text-destructive flex-shrink-0 mt-1" />
              <div>
                <h3 className="font-semibold text-foreground mb-2">Important Notice</h3>
                <p className="text-muted-foreground text-sm">
                  {CUSTOM_RETURN_EXCLUSION}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="container mx-auto px-4 lg:px-8 max-w-4xl">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-10"
            >
              {/* Table of Contents */}
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="w-5 h-5 text-primary" />
                  <h2 className="text-lg font-semibold text-foreground">Table of Contents</h2>
                </div>
                <div className="grid md:grid-cols-2 gap-2 text-sm">
                  <a href="#acceptance" className="text-muted-foreground hover:text-primary transition-colors">1. Acceptance of Terms</a>
                  <a href="#eligibility" className="text-muted-foreground hover:text-primary transition-colors">2. Eligibility</a>
                  <a href="#products" className="text-muted-foreground hover:text-primary transition-colors">3. Products & Pricing</a>
                  <a href="#orders" className="text-muted-foreground hover:text-primary transition-colors">4. Orders & Payment</a>
                  <a href="#custom" className="text-muted-foreground hover:text-primary transition-colors">5. Custom Orders & Measurements</a>
                  <a href="#cancellation" className="text-muted-foreground hover:text-primary transition-colors">6. Order Cancellation</a>
                  <a href="#shipping" className="text-muted-foreground hover:text-primary transition-colors">7. Shipping & Delivery</a>
                  <a href="#returns" className="text-muted-foreground hover:text-primary transition-colors">8. Returns & Exchanges</a>
                  <a href="#warranty" className="text-muted-foreground hover:text-primary transition-colors">9. Product Care and Variations</a>
                  <a href="#ip" className="text-muted-foreground hover:text-primary transition-colors">10. Intellectual Property</a>
                  <a href="#accounts" className="text-muted-foreground hover:text-primary transition-colors">11. User Accounts</a>
                  <a href="#privacy" className="text-muted-foreground hover:text-primary transition-colors">12. Privacy & Data</a>
                  <a href="#liability" className="text-muted-foreground hover:text-primary transition-colors">13. Limitation of Liability</a>
                  <a href="#indemnification" className="text-muted-foreground hover:text-primary transition-colors">14. Indemnification</a>
                  <a href="#disputes" className="text-muted-foreground hover:text-primary transition-colors">15. Dispute Resolution</a>
                  <a href="#governing" className="text-muted-foreground hover:text-primary transition-colors">16. Governing Law</a>
                  <a href="#changes" className="text-muted-foreground hover:text-primary transition-colors">17. Changes to Terms</a>
                  <a href="#contact" className="text-muted-foreground hover:text-primary transition-colors">18. Contact Information</a>
                </div>
              </div>

              <div className="space-y-8 text-muted-foreground">
                <section id="acceptance">
                  <h2 className="text-xl font-serif text-foreground mb-4">1. Acceptance of Terms</h2>
                  <p className="mb-4">
                    By accessing, browsing, or using LuxeMia's website (luxemia.shop), mobile applications, 
                    or any of our services, you acknowledge that you have read, understood, and agree to be 
                    bound by these Terms of Service ("Terms") and our Privacy Policy.
                  </p>
                  <p>
                    If you do not agree to these Terms, you must immediately discontinue use of our services. 
                    Your continued use of our services following the posting of changes to these Terms will 
                    constitute your acceptance of those changes.
                  </p>
                </section>

                <section id="eligibility">
                  <h2 className="text-xl font-serif text-foreground mb-4">2. Eligibility</h2>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>You must be at least 18 years of age to make purchases on our website.</li>
                    <li>By placing an order, you represent that you have the legal capacity to enter into a binding contract.</li>
                    <li>We reserve the right to refuse service to anyone for any reason at any time.</li>
                    <li>You may not use our products for any illegal or unauthorized purpose.</li>
                  </ul>
                </section>

                <section id="products">
                  <h2 className="text-xl font-serif text-foreground mb-4">3. Products and Pricing</h2>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">3.1 Pricing</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>All prices are listed in US Dollars (USD) unless otherwise specified.</li>
                        <li>Applicable shipping and taxes are shown at checkout.</li>
                        <li>We reserve the right to modify prices at any time without prior notice.</li>
                        <li>Promotional discounts cannot be combined unless explicitly stated.</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">3.2 Product Accuracy</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>Colors and apparent textures can vary with photography, lighting, and display settings. Review all available images and contact LuxeMia before ordering if a specific detail is essential.</li>
                        <li>Use the exact product listing for stated materials, included pieces, measurements, stitching status, and available options.</li>
                        <li>We make every effort to display accurate product descriptions but do not warrant that descriptions are error-free.</li>
                      </ul>
                    </div>
                  </div>
                </section>

                <section id="orders">
                  <h2 className="text-xl font-serif text-foreground mb-4">4. Orders and Payment</h2>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">4.1 Order Acceptance</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>All orders are subject to acceptance and availability.</li>
                        <li>We reserve the right to refuse or cancel any order for any reason, including suspected fraud, pricing errors, or product unavailability.</li>
                        <li>Order confirmation emails do not guarantee acceptance; acceptance occurs only upon shipment.</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">4.2 Payment Terms</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>Full payment is required at the time of order placement.</li>
                        <li>The payment methods currently available for an order are displayed at checkout and may vary by location, device, currency, or checkout provider.</li>
                        <li>Payment information is handled by the checkout and payment providers identified during checkout.</li>
                        <li>Orders will not be processed until payment is successfully completed.</li>
                      </ul>
                      <p className="mt-3">LuxeMia (luxemia.shop) is operated by Glamour Retail & Events. PayPal and card statements may appear under Glamour Retail & Events.</p>
                    </div>
                  </div>
                </section>

                <section id="custom" className="bg-amber-50 dark:bg-amber-950/30 -mx-4 px-4 py-6 rounded-lg border border-amber-200 dark:border-amber-900">
                  <h2 className="text-xl font-serif text-foreground mb-4">5. Custom Orders & Measurements</h2>
                  <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 mb-4">
                    <p className="font-semibold text-destructive">
                      Please check measurements carefully. Customer-supplied measurement errors on custom items are excluded from preference returns; LuxeMia errors, defects and mandatory consumer rights remain protected.
                    </p>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">5.1 Customer Responsibility</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li><strong>You are solely and fully responsible</strong> for providing accurate measurements when placing a custom order.</li>
                        <li>We strongly recommend having measurements taken by a professional tailor.</li>
                        <li>All measurements must be submitted in inches unless otherwise specified.</li>
                        <li>Once measurements are submitted and production begins, they cannot be modified.</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">5.2 Measurement Disclaimer</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li><strong>Custom-item fit issues caused solely by incorrect measurements supplied by the customer are not eligible for voluntary returns, exchanges or refunds. This does not exclude work that differs from confirmed measurements or mandatory rights.</strong></li>
                        <li>We are not responsible for garments that do not fit due to customer-provided measurements.</li>
                        <li>Local alterations are the customer’s responsibility, subject to the up to $20 USD Local Alteration Credit for eligible blouses, cholis and suit tops described in our Alterations Policy.</li>
                        <li>By submitting your measurements, you acknowledge and accept full responsibility for their accuracy.</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">5.3 Custom Order Terms</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>{CUSTOM_RETURN_EXCLUSION}</li>
                        <li>Custom sizes and requested alterations or finishing dispatch in 3–5 business days once after complete measurements and service details are confirmed. With 5–7 business days of tracked DHL/FedEx transit after dispatch, allow approximately 8–12 business days total. Standard-size Ready-to-Ship items dispatch in 1–2 business days (6–9 business days total). Listing-specific dispatch estimates take precedence. Arrival dates are estimates, not guarantees.</li>
                        <li>Custom orders require full payment upfront before production begins.</li>
                        <li>Customization requests (color changes, design modifications) must be specified at order placement and may incur additional charges.</li>
                      </ul>
                    </div>
                  </div>
                </section>

                <section id="cancellation" className="bg-card -mx-4 px-4 py-6 rounded-lg border border-border">
                  <h2 className="text-xl font-serif text-foreground mb-4">6. Order Cancellation Policy</h2>
                  <div className="bg-primary/10 border border-primary/30 rounded-lg p-4 mb-4">
                    <p className="font-semibold text-primary">
                      🕐 24-Hour Cancellation Window
                    </p>
                  </div>
                  <p>Email hello@luxemia.shop with your order number as soon as possible. Cancellations within 24 hours of ordering receive a full refund. After 24 hours, requests are considered case by case and cancellation may not be possible. If cancellation is possible, the refund is reduced only by non-recoverable supplier costs, which will be disclosed before proceeding. This policy does not limit rights or remedies that cannot legally be excluded.</p>
                </section>

                <section id="shipping">
                  <h2 className="text-xl font-serif text-foreground mb-4">7. Shipping and Delivery</h2>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>LuxeMia ships to the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius. U.S. standard shipping is $14.99 below $150 and free at $150 and above. Please refer to our <a href="/shipping" className="text-primary hover:underline">Shipping Policy</a> for details.</li>
                    <li>Delivery estimates are not guaranteed and may be affected by weather or carrier delays.</li>
                    <li>LuxeMia is not responsible for delays caused by weather or carrier issues.</li>
                    <li>Risk of loss passes to you upon delivery to the carrier.</li>
                    <li>Customers are responsible for providing accurate shipping addresses. Reshipment due to incorrect addresses will incur additional charges.</li>
                  </ul>
                </section>

                <section id="returns" className="bg-card -mx-4 px-4 py-6 rounded-lg border border-border">
                  <h2 className="text-xl font-serif text-foreground mb-4">8. Returns and Cancellations</h2>
                  <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-4 mb-4">
                    <p className="font-semibold text-destructive">
                      {US_RETURN_ELIGIBILITY}
                    </p>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">8.1 U.S. Return Deadlines, Costs and Item Exclusions</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>{US_RETURN_CONDITION}</li>
                        <li>{US_RETURN_COST}</li>
                        <li>Wait for written authorization and the return address before mailing. Notify us within 48 hours after delivery and hand the approved return to a tracked postal service within 14 calendar days after delivery, not 14 days after approval. Include your order number, item identifiers and return reference. If our authorization delay prevents timely dispatch, we confirm an extended deadline.</li>
                        <li>{OTHER_RETURN_EXCLUSIONS}</li>
                        <li>{CUSTOM_RETURN_EXCLUSION}</li>
                        <li>The voluntary non-defective return offer applies to U.S. deliveries only. Other destinations retain covered-issue protection and mandatory consumer rights.</li>
                        <li>Choose a refund to the original payment method or optional store credit. Approved refunds are issued within 15 calendar days of receipt, after inspection; bank posting can take a further 5–10 business days. Preference refunds are based on the returned item’s invoice value after discounts, less a 10% restocking fee, with applicable sales tax adjusted as required. Original delivery, express shipping and completed tailoring charges are not refundable for preference returns. For another size or color, return an eligible item under these terms and place a separate order; direct exchanges are not offered.</li>
                      </ul>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">8.2 Covered Order Issues</h3>
                      <ul className="list-disc pl-6 space-y-2">
                        <li>For genuine shipping damage or defect, a materially misdescribed or incorrect item, missing pieces, or custom work that differs from confirmed measurements, contact us within {RETURN_CLAIM_WINDOW} after delivery, including for custom items.</li>
                        <li>Provide {RETURN_EVIDENCE_REQUIREMENT} (no unboxing video is required).</li>
                        <li>For verified covered order issues, the Returns Policy provides a full refund or replacement, your choice, without a restocking fee, including applicable original shipping and tailoring charges for the affected item. Approved return postage is reimbursed against your receipt. Rights and remedies that cannot legally be excluded remain unaffected.</li>
                        <li>Keep the item and available packaging until LuxeMia reviews the claim. Do not send an item back unless LuxeMia authorizes it and provides instructions.</li>
                      </ul>
                    </div>
                    <p className="text-sm">
                      For complete details, please refer to our <a href="/returns" className="text-primary hover:underline">Returns &amp; Cancellations Policy</a>.
                    </p>
                    <p className="text-sm">Nothing in these terms limits mandatory consumer rights or remedies that cannot legally be excluded.</p>
                  </div>
                </section>

                <section id="warranty">
                  <h2 className="text-xl font-serif text-foreground mb-4">9. Product Information and Care</h2>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>Review the exact listing for the product details supplied for that item.</li>
                    <li>Follow the care label or product-specific instructions provided with the item.</li>
                    <li>Report genuine shipping damage, an incorrect item, or a missing item under Section 8.</li>
                  </ul>
                </section>

                <section id="ip">
                  <h2 className="text-xl font-serif text-foreground mb-4">10. Intellectual Property</h2>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>All content on this website, including but not limited to images, text, logos, designs, graphics, and software, is the exclusive property of LuxeMia and protected by copyright, trademark, and other intellectual property laws.</li>
                    <li>You may not reproduce, distribute, modify, create derivative works, publicly display, or use our content without prior written permission.</li>
                    <li>Unauthorized use may result in legal action.</li>
                    <li>Product designs are proprietary and may not be copied or replicated.</li>
                  </ul>
                </section>

                <section id="accounts">
                  <h2 className="text-xl font-serif text-foreground mb-4">11. User Accounts</h2>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>You are responsible for maintaining the confidentiality and security of your account credentials.</li>
                    <li>You must provide accurate, current, and complete information during registration.</li>
                    <li>You are responsible for all activities that occur under your account.</li>
                    <li>Notify us immediately of any unauthorized use of your account.</li>
                    <li>We reserve the right to suspend or terminate accounts that violate these Terms or for any other reason at our discretion.</li>
                  </ul>
                </section>

                <section id="privacy">
                  <h2 className="text-xl font-serif text-foreground mb-4">12. Privacy and Data Protection</h2>
                  <p className="mb-4">
                    Your privacy is important to us. Our collection, use, and protection of your personal information 
                    is governed by our <a href="/privacy" className="text-primary hover:underline">Privacy Policy</a>, 
                    which is incorporated into these Terms by reference.
                  </p>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>By using our services, you consent to the collection and use of your information as described in our Privacy Policy.</li>
                    <li>We implement industry-standard security measures to protect your data.</li>
                    <li>We do not sell your personal information to third parties.</li>
                  </ul>
                </section>

                <section id="liability">
                  <h2 className="text-xl font-serif text-foreground mb-4">13. Limitation of Liability</h2>
                  <div className="bg-secondary/50 rounded-lg p-4 mb-4">
                    <p className="text-sm uppercase font-semibold text-foreground">
                      PLEASE READ THIS SECTION CAREFULLY AS IT LIMITS OUR LIABILITY
                    </p>
                  </div>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>TO THE MAXIMUM EXTENT PERMITTED BY LAW, LUXEMIA SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES ARISING FROM YOUR USE OF OUR SERVICES OR PRODUCTS.</li>
                    <li>OUR TOTAL LIABILITY SHALL NOT EXCEED THE AMOUNT ACTUALLY PAID BY YOU FOR THE SPECIFIC PRODUCT OR SERVICE GIVING RISE TO THE CLAIM.</li>
                    <li>WE ARE NOT LIABLE FOR ANY DAMAGES ARISING FROM CUSTOMER-PROVIDED MEASUREMENTS OR SPECIFICATIONS.</li>
                    <li>We are not responsible for any loss, damage, or delay caused by events beyond our reasonable control (force majeure).</li>
                  </ul>
                </section>

                <section id="indemnification">
                  <h2 className="text-xl font-serif text-foreground mb-4">14. Indemnification</h2>
                  <p>
                    You agree to indemnify, defend, and hold harmless LuxeMia, its officers, directors, employees, 
                    agents, and affiliates from and against any and all claims, damages, losses, liabilities, costs, 
                    and expenses (including reasonable attorneys' fees) arising out of or related to:
                  </p>
                  <ul className="list-disc pl-6 space-y-2 mt-4">
                    <li>Your use of our services or products</li>
                    <li>Your violation of these Terms</li>
                    <li>Your violation of any third-party rights</li>
                    <li>Any content or information you submit through our services</li>
                    <li>Inaccurate measurements or specifications you provide</li>
                  </ul>
                </section>

                <section id="disputes">
                  <h2 className="text-xl font-serif text-foreground mb-4">15. Dispute Resolution</h2>
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">15.1 Informal Resolution</h3>
                      <p>Before initiating any legal action, you agree to first contact us and attempt to resolve any dispute informally within 30 days.</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">15.2 Arbitration</h3>
                      <p>Any disputes that cannot be resolved informally shall be resolved through binding arbitration in accordance with the rules of the American Arbitration Association. The arbitration shall take place in Los Angeles County, California.</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-2">15.3 Class Action Waiver</h3>
                      <p>You agree to resolve disputes on an individual basis and waive any right to participate in class action lawsuits or class-wide arbitration.</p>
                    </div>
                  </div>
                </section>

                <section id="governing">
                  <h2 className="text-xl font-serif text-foreground mb-4">16. Governing Law</h2>
                  <p>
                    These Terms shall be governed by and construed in accordance with the laws of the State of California, 
                    United States, without regard to its conflict of law provisions. Any legal action or proceeding 
                    shall be brought exclusively in the state or federal courts located in Los Angeles County, California, 
                    and you hereby consent to the personal jurisdiction of such courts.
                  </p>
                </section>

                <section id="changes">
                  <h2 className="text-xl font-serif text-foreground mb-4">17. Changes to Terms</h2>
                  <ul className="list-disc pl-6 space-y-2">
                    <li>We reserve the right to modify these Terms at any time at our sole discretion.</li>
                    <li>Changes will be effective immediately upon posting on our website.</li>
                    <li>Your continued use of our services after changes constitutes acceptance of the modified Terms.</li>
                    <li>We encourage you to review these Terms periodically for updates.</li>
                  </ul>
                </section>

                <section id="contact" className="bg-card -mx-4 px-4 py-6 rounded-lg border border-border">
                  <h2 className="text-xl font-serif text-foreground mb-4">18. Contact Information</h2>
                  <p className="mb-4">For questions about these Terms of Service, please contact us:</p>
                  <div className="space-y-2">
                    <p><strong>Glamour Indian Wear</strong></p>
                    <p>USA-based support</p>
                    <p className="mt-4">
                      Email: <a href="mailto:hello@luxemia.shop" className="text-primary hover:underline">hello@luxemia.shop</a>
                    </p>
                    <p>
                      Phone: <a href="tel:+12153419990" className="text-primary hover:underline">+1-215-341-9990</a>
                    </p>
                  </div>
                </section>

                <section className="text-center pt-8 border-t border-border">
                  <p className="text-sm text-muted-foreground">
                    By using LuxeMia's services, you acknowledge that you have read, understood, and agree 
                    to be bound by these Terms of Service.
                  </p>
                </section>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Terms;
