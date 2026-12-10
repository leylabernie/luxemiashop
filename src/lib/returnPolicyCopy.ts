// Notification and dispatch are separate deadlines, both measured from delivery.
export const RETURN_REQUEST_WINDOW_HOURS = 48;
export const RETURN_REQUEST_WINDOW = '48 hours';
export const RETURN_SHIP_BACK_WINDOW_DAYS = 14;
export const RETURN_SHIP_BACK_WINDOW = '14 calendar days';
export const PREFERENCE_RETURN_RESTOCKING_PERCENT = 10;
export const RETURN_POLICY_UPDATED = 'December 5, 2026';

// Mandatory consumer rights can provide remedies beyond this voluntary window.
export const RETURN_CLAIM_WINDOW = RETURN_REQUEST_WINDOW;
export const RETURN_EVIDENCE_REQUIREMENT =
  '2–3 clear photos showing the issue, item tags and available outer courier packaging/shipping label';

export const QUALITY_ASSURANCE_SUMMARY =
  'Every LuxeMia outfit undergoes our 3-Point Quality Assurance Check before international dispatch: (1) fabric and embroidery audit, (2) measurement and fit verification against listed or submitted dimensions, and (3) moisture-barrier packaging seal.';

export const ALTERATION_CREDIT_SUMMARY =
  'Custom-stitched blouses, cholis, and suit tops include a 2-inch internal seam allowance on both side seams where garment construction permits, plus up to $20 USD in Local Alteration Credit when you email your local tailor receipt to hello@luxemia.shop within 14 days of delivery.';

export const US_RETURN_ELIGIBILITY =
  `For orders delivered in the United States, LuxeMia accepts authorized returns of eligible non-custom items, whether defective or non-defective, including returns for a change of mind, color preference or standard-size fit. Notify us within ${RETURN_REQUEST_WINDOW} after delivery and dispatch an approved return within ${RETURN_SHIP_BACK_WINDOW} after delivery. The 14 days is the send-back deadline, not the time allowed to request a return.`;

export const US_RETURN_CONDITION =
  'Non-defective items must be unworn, unwashed, unaltered and complete, with original tags attached and original packaging. Trying on an item indoors to check its fit is allowed; wearing it to an event is not. Do not alter the item before we review your request. These condition requirements do not exclude a genuine defect or other covered issue that was present on delivery.';

export const US_RETURN_COST =
  `Returns are by mail to the address in our written authorization. For non-defective preference returns, you arrange and pay for tracked return postage; we do not provide a prepaid label. A ${PREFERENCE_RETURN_RESTOCKING_PERCENT}% restocking fee is deducted from the returned item's invoice value after discounts. Original delivery, express shipping and completed tailoring charges are not refundable for preference returns. No restocking fee applies to a verified defect or LuxeMia error, and we reimburse the approved return postage against your shipping receipt.`;

export const CUSTOM_RETURN_EXCLUSION =
  'Custom-stitched, made-to-measure and personalized items made or altered to your supplied measurements or requested design are not eligible for change-of-mind, preference or customer-measurement-error returns. Selecting an ordinary stocked or standard-size option does not by itself make an item custom. Custom items remain covered for damage, defects, materially misdescribed or incorrect items, missing pieces, or a failure to follow your confirmed measurements. Mandatory consumer rights remain unaffected.';

export const CUSTOM_RETURN_SUMMARY =
  'Custom-stitched and personalized items are excluded from change-of-mind returns, not from protection for damage, defects, materially misdescribed or wrong items, missing pieces, or work that differs from confirmed measurements. Mandatory consumer rights remain unaffected.';

export const OTHER_RETURN_EXCLUSIONS =
  'Jewelry (for hygiene reasons), fabrics cut to your specifications, bulk or wholesale purchases, and clearance or other items explicitly marked final sale before purchase are not eligible for preference returns. A discount alone does not make an item final sale. These exclusions do not remove remedies for a verified covered issue or mandatory consumer rights.';

export const INTERNATIONAL_RETURN_NOTICE =
  'The voluntary non-defective return offer applies to U.S. deliveries only. For other destinations, voluntary change-of-mind returns are not offered; covered-order-issue protection and mandatory consumer rights remain unaffected.';

export const US_RETURNS_SHORT_SUMMARY =
  'Eligible non-custom U.S. returns: notify us within 48 hours after delivery, obtain written approval and dispatch within 14 calendar days after delivery. Preference returns require customer-paid tracked postage and a 10% restocking fee. Custom items, jewelry and other exclusions apply; covered issues and mandatory rights remain protected. See /returns for full terms.';

export const RETURN_POLICY_SECTIONS = [
  {
    heading: 'U.S. Returns: Notify Within 48 Hours, Send Back Within 14 Days',
    paragraphs: [US_RETURN_ELIGIBILITY, US_RETURN_CONDITION, US_RETURN_COST],
  },
  {
    heading: 'How to Return an Item by Mail',
    paragraphs: [
      `Email hello@luxemia.shop or WhatsApp +1-215-341-9990 with your order number, item and return reason within ${RETURN_REQUEST_WINDOW} after delivery. Include photos if you are reporting a defect or other covered issue; you do not need to show a defect or provide damage photos for an eligible change-of-mind return. No unboxing video is required.`,
      'Our support team reviews requests within 1 business day. Wait for written return authorization, your return reference and the authorized address before mailing anything. Do not use the dispatch address printed on your parcel unless we confirm it. Authorization confirms eligibility and mailing instructions; it does not permit refusal of an otherwise eligible return.',
      `Dispatch the complete item using a tracked postal service within ${RETURN_SHIP_BACK_WINDOW} after delivery, not 14 days after authorization. Include your order number, item identifiers and return reference, and retain the tracking receipt. The deadline is for handing the parcel to the carrier, not its arrival at our warehouse. If our authorization delay prevents timely dispatch after a request made within 48 hours, we will confirm an extended dispatch deadline; your eligibility is not lost because of our response time.`,
    ],
  },
  {
    heading: 'Refunds, Return Costs and Exchanges',
    paragraphs: [
      'After receiving and inspecting your authorized return, we issue an approved refund within 15 calendar days of receipt. Choose a refund to your original payment method or LuxeMia store credit; store credit is optional, not required. Your bank or card issuer may take a further 5–10 business days to post a payment-method refund.',
      'For a preference return, the refund is based on the returned item’s invoice value after discounts, less the 10% restocking fee, with applicable sales tax adjusted as required. Original delivery, express shipping and completed tailoring charges are not refundable for preference returns. Return postage is your responsibility. For a verified covered issue, we provide the full refund or replacement described below, without a restocking fee, including applicable original shipping and tailoring charges for the affected item and reimbursement of approved return postage against your receipt.',
      'We do not offer direct size or color exchanges. Return an eligible item under these terms and place a separate order for the replacement size or color, subject to availability.',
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
  `Orders ship from India after passing LuxeMia’s 3-Point Quality Assurance Check. ${US_RETURN_ELIGIBILITY} ${US_RETURN_CONDITION} ${US_RETURN_COST} Refunds are issued within 15 calendar days of receipt after inspection, to your original payment method or optional store credit. ${CUSTOM_RETURN_EXCLUSION} ${OTHER_RETURN_EXCLUSIONS} ${INTERNATIONAL_RETURN_NOTICE} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_SEO_DESCRIPTION =
  'U.S. returns: notify within 48 hours, send back within 14 days. Read return-postage costs, the 10% preference restocking fee, item exclusions and refund terms.';

export const SUPPORT_CLAIM_SUMMARY =
  `${US_RETURNS_SHORT_SUMMARY} ${ALTERATION_CREDIT_SUMMARY} ${COVERED_ORDER_ISSUE_ANSWER}`;

export const RETURN_POLICY_REFERENCE =
  'See https://luxemia.shop/returns for return deadlines, postage costs, restocking fees, item exclusions and mandatory rights.';

/** Approved one-sentence replacement for stale damage-report copy that demanded an unboxing video. */
export const COVERED_ISSUE_REPORT_SENTENCE =
  `For a covered issue, contact hello@luxemia.shop or WhatsApp +1-215-341-9990 within ${RETURN_REQUEST_WINDOW} after delivery with ${RETURN_EVIDENCE_REQUIREMENT}. No unboxing video is required.`;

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
    // A heading implying no returns contradicts the approved December 5, 2026
    // terms; this section is shipping and returns now.
    .replace(/Shipping and Final[ -]Sale Policy/gi, 'Shipping and Returns')
    // The stale damage-report sentence survived the earlier rules: it neither
    // refuses change-of-mind returns nor states the retired no-returns rule,
    // so it slipped through with its unboxing-video demand intact.
    // Replace the whole sentence with the approved reporting instruction.
    .replace(/Report shipping damage[^<.!?]*?(?:[.!?]|(?=<)|$)/gi, COVERED_ISSUE_REPORT_SENTENCE)
    // Belt and braces: any other sentence still demanding an unboxing video
    // (continuous, unboxing/opening, or unboxing-or-package-opening form)
    // becomes the approved reporting sentence. The approved
    // "No unboxing video is required." sentence matches none of these.
    .replace(/[^<.!?]*continuous unboxing[^<.!?]*(?:[.!?]|(?=<)|$)/gi, COVERED_ISSUE_REPORT_SENTENCE)
    .replace(/[^<.!?]*unboxing\/opening video[^<.!?]*(?:[.!?]|(?=<)|$)/gi, COVERED_ISSUE_REPORT_SENTENCE)
    .replace(/[^<.!?]*unboxing or package-opening video[^<.!?]*(?:[.!?]|(?=<)|$)/gi, COVERED_ISSUE_REPORT_SENTENCE);
}
