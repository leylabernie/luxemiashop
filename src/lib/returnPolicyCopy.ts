export const US_RETURN_WINDOW_DAYS = 14;
export const US_RETURN_WINDOW = '14 calendar days';
export const RETURN_POLICY_UPDATED = 'December 5, 2026';

// Covered issues, including custom-item errors, use the same request window.
// Mandatory consumer rights can provide remedies beyond this voluntary window.
export const RETURN_CLAIM_WINDOW = US_RETURN_WINDOW;
export const RETURN_EVIDENCE_REQUIREMENT =
  '2–3 clear photos showing the outer courier packaging/shipping label and the affected area of the garment (including attached tags)';

export const QUALITY_ASSURANCE_SUMMARY =
  'Every LuxeMia outfit undergoes our 3-Point Quality Assurance Check before international dispatch: (1) fabric and embroidery audit, (2) measurement and fit verification against listed or submitted dimensions, and (3) moisture-barrier packaging seal.';

export const ALTERATION_CREDIT_SUMMARY =
  'Custom-stitched blouses, cholis, and suit tops include a 2-inch internal seam allowance on both side seams where garment construction permits, plus up to $20 USD in Local Alteration Credit when you email your local tailor receipt to hello@luxemia.shop within 14 days of delivery.';

export const US_RETURN_ELIGIBILITY =
  `For orders delivered in the United States, LuxeMia accepts returns of eligible non-custom items, whether defective or non-defective, including returns for a change of mind, color preference or standard-size fit. Request your return within ${US_RETURN_WINDOW} after delivery.`;

export const US_RETURN_CONDITION =
  'Non-defective items must be unworn, unwashed, unaltered and complete, with original tags attached and original packaging. Trying on an item indoors to check its fit is allowed; wearing it to an event is not. These condition requirements do not exclude a genuine defect or other covered issue that was present on delivery.';

export const US_RETURN_COST =
  'Eligible U.S. returns are by mail and free: LuxeMia emails a prepaid return shipping label and the authorized return address. There is no return-label, handling or restocking fee. We do not deduct previously free outbound shipping or impose a new shipping charge because a return takes the order below the free-shipping threshold.';

export const CUSTOM_RETURN_EXCLUSION =
  'Custom-stitched, made-to-measure and personalized items made or altered to your supplied measurements or requested design are not eligible for change-of-mind, preference or customer-measurement-error returns. Selecting an ordinary stocked or standard-size option does not by itself make an item custom. Custom items remain covered for damage, defects, materially misdescribed or incorrect items, missing pieces, or a failure to follow your confirmed measurements. Mandatory consumer rights remain unaffected.';

export const CUSTOM_RETURN_SUMMARY =
  'Custom-stitched and personalized items are excluded from change-of-mind returns, not from protection for damage, defects, materially misdescribed or wrong items, missing pieces, or work that differs from confirmed measurements. Mandatory consumer rights remain unaffected.';

export const INTERNATIONAL_RETURN_NOTICE =
  'The 14-day voluntary return offer and free return labels for non-defective items apply to U.S. deliveries only. For other destinations, voluntary change-of-mind returns are not offered; covered-order-issue protection and mandatory consumer rights remain unaffected.';

export const US_RETURNS_SHORT_SUMMARY =
  'Eligible non-custom U.S. orders have 14-day returns by mail with a prepaid label and no restocking fee. Custom-stitched and personalized items are excluded from change-of-mind returns, not from covered-issue protection. See /returns for conditions and other destinations.';

export const RETURN_POLICY_SECTIONS = [
  {
    heading: '14-Day U.S. Returns: Defective and Non-Defective Items',
    paragraphs: [US_RETURN_ELIGIBILITY, US_RETURN_CONDITION, US_RETURN_COST],
  },
  {
    heading: 'How to Return an Item by Mail',
    paragraphs: [
      `Email hello@luxemia.shop or WhatsApp +1-215-341-9990 with your order number, item and return reason within ${US_RETURN_WINDOW} after delivery. You do not need to show a defect or provide damage photos for an eligible change-of-mind return.`,
      'Our support team reviews requests within 1 business day. Wait for the return authorization, prepaid label and return address before mailing anything; authorization confirms eligibility and mailing instructions, not a discretionary refusal of an otherwise eligible return. Do not use the dispatch address printed on your parcel unless we confirm it.',
      'Hand the complete item to the carrier using our label within 14 calendar days after the label is issued, and retain the tracking receipt. A request made within the 14-day delivery window stays eligible while you wait for our label; our response time does not shorten your request window.',
    ],
  },
  {
    heading: 'Refunds and Exchanges',
    paragraphs: [
      'After receiving and inspecting your return, we issue an approved refund within 15 calendar days of receipt to your original payment method. Your bank or card issuer may take a further 5–10 business days to post it. Store credit is optional, not required.',
      'For an eligible non-defective return, we refund the price paid for the returned item and applicable sales tax. Original delivery or express charges actually paid are not refundable for preference returns. No restocking fee, payment-processing deduction or free-shipping clawback applies. For a verified covered issue, we provide the full refund or replacement described below, including applicable original shipping charges for the affected item.',
      'We do not offer direct size or color exchanges. Return an eligible item for a refund and place a separate order for the replacement size or color, subject to availability.',
    ],
  },
  {
    heading: 'Custom-Stitched Items and Other Destinations',
    paragraphs: [CUSTOM_RETURN_EXCLUSION, INTERNATIONAL_RETURN_NOTICE],
  },
] as const;

export const COVERED_ORDER_ISSUE_ANSWER =
  `Every order passes our 3-Point Quality Assurance Check before dispatch. For shipping damage, manufacturing defects, materially misdescribed or incorrect items, missing pieces, or custom work that does not follow confirmed measurements, contact hello@luxemia.shop or WhatsApp +1-215-341-9990 within ${RETURN_CLAIM_WINDOW} after delivery with ${RETURN_EVIDENCE_REQUIREMENT}. No unboxing video is required. Verified covered issues, including on custom-stitched or personalized items, qualify for a full refund or expedited replacement, your choice, with a prepaid return shipping label if a return is needed. These reporting steps do not remove rights that cannot legally be excluded.`;

export const RETURN_POLICY_SUMMARY =
  `Orders ship from India after passing LuxeMia’s 3-Point Quality Assurance Check. ${US_RETURNS_SHORT_SUMMARY} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_FAQ_ANSWER =
  `Orders ship from India after passing LuxeMia’s 3-Point Quality Assurance Check. ${US_RETURN_ELIGIBILITY} Non-defective items must be unworn, unwashed, unaltered and complete, with original tags and packaging. U.S. returns are by mail with a prepaid label, no restocking fee and a refund to the original payment method. ${CUSTOM_RETURN_EXCLUSION} ${INTERNATIONAL_RETURN_NOTICE} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_SEO_DESCRIPTION =
  '14-day free U.S. returns by mail on eligible non-custom items. Read custom-item exceptions, refunds, cancellation terms and mandatory consumer rights.';

export const SUPPORT_CLAIM_SUMMARY =
  `${US_RETURNS_SHORT_SUMMARY} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_REFERENCE =
  'See https://luxemia.shop/returns for return eligibility, custom-item exceptions, covered issues and mandatory rights.';

/** Retire stored catalog boilerplate without rewriting product facts or markup. */
export function normalizeLegacyReturnCopy(value: string): string {
  return (value || '')
    .replace(/\b(?:all (?:sales|orders)|standard orders|custom orders) (?:are )?final(?: sale)?\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/(?:Orders ship from India, so )?\b(?:voluntary )?change-of-mind(?: and buyer[’']s-remorse)? returns(?: (?:or|and) exchanges)? (?:are not (?:accepted|possible)|aren[’']t possible)\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/(?:Except where applicable law provides otherwise, )?LuxeMia does not accept voluntary change-of-mind returns or exchanges\./gi, RETURN_POLICY_REFERENCE)
    .replace(/\b48[- ]hour (?:photo-verified )?order protection\b/gi, 'covered-order-issue protection')
    .replace(/\bwithin 48 hours (?:of|after) (?:carrier )?delivery\b/gi, `within ${US_RETURN_WINDOW} after delivery`);
}
