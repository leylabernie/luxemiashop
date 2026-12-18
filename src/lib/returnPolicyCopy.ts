// Notification and dispatch are separate deadlines, both measured from delivery.
export const RETURN_REQUEST_WINDOW_DAYS = 7;
export const RETURN_REQUEST_WINDOW = '7 calendar days';
export const RETURN_SHIP_BACK_WINDOW_DAYS = 14;
export const RETURN_SHIP_BACK_WINDOW = '14 calendar days';
export const PREFERENCE_RETURN_RESTOCKING_PERCENT = 10;
export const RETURN_POLICY_UPDATED = 'December 17, 2026';

// Mandatory consumer rights can provide remedies beyond this voluntary window.
export const RETURN_CLAIM_WINDOW = RETURN_REQUEST_WINDOW;
export const RETURN_EVIDENCE_REQUIREMENT =
  '2–3 clear photos showing the issue, item tags and available outer courier packaging/shipping label';

export const QUALITY_ASSURANCE_SUMMARY =
  'Every LuxeMia outfit undergoes our 3-Point Quality Assurance Check before international dispatch: (1) fabric and embroidery audit, (2) measurement and fit verification against listed or submitted dimensions, and (3) moisture-barrier packaging seal.';

export const ALTERATION_CREDIT_SUMMARY =
  'Custom-stitched blouses, cholis, and suit tops include a 2-inch internal seam allowance on both side seams where garment construction permits, plus up to $20 USD in Local Alteration Credit when you email your local tailor receipt to hello@luxemia.shop within 14 calendar days of delivery.';

export const US_RETURN_ELIGIBILITY =
  `For orders delivered in the United States, LuxeMia accepts authorized returns of eligible non-custom items, whether defective or non-defective, including returns for a change of mind, color preference or standard-size fit. Notify us by email or WhatsApp and request written authorization within ${RETURN_REQUEST_WINDOW} after delivery; dispatch an approved return within ${RETURN_SHIP_BACK_WINDOW} after delivery. The dispatch deadline applies to eligible non-custom returns; Custom Fit, custom blouse-stitched and altered items are final sale except for verified defects or LuxeMia errors.`;

export const US_RETURN_CONDITION =
  'Preference returns must be unworn, unwashed, unaltered and complete, with original tags attached and original packaging. Trying on an item indoors to check its fit is allowed; wearing it to an event is not. Do not alter the item before we review your request. These condition requirements do not exclude a genuine defect or other covered issue that was present on delivery.';

export const US_RETURN_COST =
  `Returns are by mail to the address in our written authorization. For preference returns, you arrange and pay for tracked return postage; we do not provide a prepaid label. Exchanges for another size or style and store credit have a 0% restocking fee (the usual 10% fee is waived). A cash refund for a preference return has a ${PREFERENCE_RETURN_RESTOCKING_PERCENT}% restocking fee deducted from the returned item's invoice value after discounts. Original delivery, express shipping and completed tailoring charges are not refundable for preference returns. No restocking fee applies to a verified defect or LuxeMia error, and we reimburse the approved return postage against your shipping receipt.`;

export const CUSTOM_RETURN_EXCLUSION =
  'Custom Fit, custom blouse-stitched and altered items are final sale for preference returns, except for verified defects or LuxeMia errors. Custom items remain covered for damage, defects, materially misdescribed or incorrect items, missing pieces, or work that does not follow confirmed measurements. Mandatory consumer rights remain unaffected.';

export const CUSTOM_RETURN_SUMMARY =
  'Custom Fit, custom blouse-stitched and altered items are final sale for preference returns, except for verified defects or LuxeMia errors. Mandatory consumer rights remain unaffected.';

export const OTHER_RETURN_EXCLUSIONS =
  'Jewelry (for hygiene reasons), fabrics cut to your specifications, bulk or wholesale purchases, and clearance or other items explicitly marked final sale before purchase are not eligible for preference returns. A discount alone does not make an item final sale. These exclusions do not remove remedies for a verified covered issue or mandatory consumer rights.';

export const INTERNATIONAL_RETURN_NOTICE =
  'The voluntary non-defective return offer applies to U.S. deliveries only. For other destinations, voluntary change-of-mind returns are not offered; covered-order-issue protection and mandatory consumer rights remain unaffected.';

export const US_RETURNS_SHORT_SUMMARY =
  'Eligible non-custom U.S. returns: request written authorization within 7 calendar days after delivery and dispatch the authorized return within 14 calendar days after delivery. Preference returns require customer-paid tracked postage; size or style exchanges and store credit have a 0% restocking fee, while cash refunds have a 10% fee. Custom Fit, custom blouse-stitched and altered items are final sale except for verified defects or LuxeMia errors. No unboxing video is required. See /returns for full terms.';

export const RETURN_POLICY_SECTIONS = [
  {
    heading: 'U.S. Returns: Notify Within 7 Days, Send Back Within 14 Days',
    paragraphs: [US_RETURN_ELIGIBILITY, US_RETURN_CONDITION, US_RETURN_COST],
  },
  {
    heading: 'How to Return an Item by Mail',
    paragraphs: [
      `Email hello@luxemia.shop or WhatsApp +1-215-341-9990 with your order number, item and return reason within ${RETURN_REQUEST_WINDOW} after delivery. Include photos if you are reporting a defect or other covered issue; you do not need to show a defect or provide damage photos for an eligible change-of-mind return. No unboxing video is required.`,
      'Our support team reviews requests within 1 business day. Wait for written return authorization, your return reference and the authorized address before mailing anything. Do not use the dispatch address printed on your parcel unless we confirm it. Authorization confirms eligibility and mailing instructions; it does not permit refusal of an otherwise eligible return.',
      `Dispatch the complete item using a tracked postal service within ${RETURN_SHIP_BACK_WINDOW} after delivery, not 14 days after authorization. Include your order number, item identifiers and return reference, and retain the tracking receipt. The deadline is for handing the parcel to the carrier, not its arrival at our warehouse. If our authorization delay prevents timely dispatch after a request made within 7 calendar days, we will confirm an extended dispatch deadline; your eligibility is not lost because of our response time.`,
    ],
  },
  {
    heading: 'Refunds, Return Costs and Exchanges',
    paragraphs: [
      'After receiving and inspecting your authorized return, we issue an approved refund within 15 calendar days of receipt. Choose a refund to your original payment method or LuxeMia store credit; store credit is optional, not required. Your bank or card issuer may take a further 5–10 business days to post a payment-method refund.',
      'For a cash refund on a preference return, the refund is based on the returned item’s invoice value after discounts, less the 10% restocking fee, with applicable sales tax adjusted as required. Size or style exchanges and store credit have a 0% restocking fee. Original delivery, express shipping and completed tailoring charges are not refundable for preference returns. Return postage is your responsibility. For a verified covered issue, we provide the full refund or replacement described below, without a restocking fee, including applicable original shipping and tailoring charges for the affected item and reimbursement of approved return postage against your receipt.',
      'Size or style exchanges and store credit have a 0% restocking fee; the usual 10% fee is waived. Contact us to arrange an exchange subject to availability.',
    ],
  },
  {
    heading: 'Custom Items, Other Exclusions and Destinations',
    paragraphs: [CUSTOM_RETURN_EXCLUSION, OTHER_RETURN_EXCLUSIONS, INTERNATIONAL_RETURN_NOTICE],
  },
] as const;

export const COVERED_ORDER_ISSUE_ANSWER =
  `Every order passes our 3-Point Quality Assurance Check before dispatch. For shipping damage, manufacturing defects, materially misdescribed or incorrect items, missing pieces, or custom work that does not follow confirmed measurements, contact hello@luxemia.shop or WhatsApp +1-215-341-9990 within ${RETURN_CLAIM_WINDOW} after delivery with ${RETURN_EVIDENCE_REQUIREMENT}. No unboxing video is required. Verified covered issues, including on custom-stitched or personalized items and other excluded categories, qualify for a full refund or expedited replacement, your choice. No restocking fee applies. If a return is needed, wait for written approval and follow our tracked-postage instructions; we reimburse the approved return postage against your receipt. These reporting steps do not remove rights that cannot legally be excluded.`;

export const RETURN_POLICY_SUMMARY =
  `Orders ship from India after passing LuxeMia’s 3-Point Quality Assurance Check. ${US_RETURNS_SHORT_SUMMARY} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_FAQ_ANSWER =
  `Orders ship from India after passing LuxeMia’s 3-Point Quality Assurance Check. ${US_RETURN_ELIGIBILITY} ${US_RETURN_CONDITION} ${US_RETURN_COST} Refunds are processed within 15 calendar days of receipt and inspection. Size or style exchanges and store credit have a 0% restocking fee; cash refunds for preference returns have a 10% restocking fee. ${CUSTOM_RETURN_EXCLUSION} ${OTHER_RETURN_EXCLUSIONS} ${INTERNATIONAL_RETURN_NOTICE} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_SEO_DESCRIPTION =
  'U.S. returns: notify within 7 calendar days and dispatch an authorized non-custom return within 14 calendar days. Exchanges and store credit have no restocking fee; cash refunds for preference returns have a 10% fee.';

export const SUPPORT_CLAIM_SUMMARY =
  `${US_RETURNS_SHORT_SUMMARY} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_REFERENCE =
  'See https://luxemia.shop/returns for return deadlines, postage costs, restocking fees, item exclusions and mandatory rights.';

/** Retire obsolete catalog boilerplate without rewriting product facts or markup. */
export function normalizeLegacyReturnCopy(value: string): string {
  return (value || '')
    .replace(/\b(?:all (?:sales|orders)|standard orders|custom orders) (?:are )?final(?: sale)?\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/(?:Orders ship from India, so )?\b(?:voluntary )?change-of-mind(?: and buyer[’']s-remorse)? returns(?: (?:or|and) exchanges)? (?:are not (?:accepted|possible)|aren[’']t possible)\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/(?:Except where applicable law provides otherwise, )?LuxeMia does not accept voluntary change-of-mind returns or exchanges\./gi, RETURN_POLICY_REFERENCE)
    .replace(/\bEligible non-custom U\.S\. (?:items|orders) have 14-day(?: free)? returns\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/\b14-day free U\.S\. returns\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/\bRequest (?:your return|returns) within 14 calendar days (?:of|after) delivery\b[^<.!?]*(?:[.!?]|(?=<)|$)/gi, RETURN_POLICY_REFERENCE)
    .replace(/\b48[- ]hour (?:photo-verified )?order protection\b/gi, 'covered-order-issue protection')
    .replace(/\b48 hours\b/gi, '7 calendar days');
}
