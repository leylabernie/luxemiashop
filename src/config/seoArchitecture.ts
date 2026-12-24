// Keep this strict-JSON object aligned with seoArchitecture.json. The release
// validator parses the marked block and fails the build if either copy drifts.
// Runtime code intentionally avoids importing JSON because Vercel compiles
// middleware with NodeNext and then bundles it through a separate pipeline.
const architecture = /* seo-architecture-json:start */ {
  "routes": {
    "/": {
      "title": "Indian Wedding Lehengas & Sarees Online USA | LuxeMia.shop",
      "description": "Shop ready-to-ship Indian wedding outfits, bridal lehengas, sarees, suits & sherwanis in the USA. Fast 5–7 day delivery, sizes XS–XXL & Custom Fit.",
      "h1": "Curated Indian Wedding & Festive Wear, Delivered to Your Door."
    },
    "/lehengas": {
      "title": "Indian Lehenga Choli Online USA | Ready-to-Ship | LuxeMia",
      "description": "Fully stitched bridal, sangeet, haldi & mehendi lehengas shipped in 5–7 business days to US/UK/CA. Standard sizes XS–XXL plus Custom Fit tailoring.",
      "h1": "Wedding & Festive Lehenga Choli Online in the USA"
    },
    "/sarees": {
      "title": "Indian Sarees Online USA | Party & Wedding Sarees | LuxeMia",
      "description": "Shop embroidered & silk-blend Indian wedding sarees with contrast blouses in XS–XXL or Custom Fit. Fast 5–7 business day shipping to US/UK/CA.",
      "h1": "Indian Wedding Sarees Online in the USA"
    },
    "/suits": {
      "title": "Indian Salwar Suits & Palazzo Sets Online USA | LuxeMia",
      "description": "Ready-to-ship embroidered gharara, sharara, anarkali & palazzo suits for weddings and festive events. Sizes XS–XXL & Custom Fit. Fast US shipping.",
      "h1": "Salwar Kameez & Indian Suits Online in the USA"
    },
    "/menswear": {
      "title": "Men's Indian Sherwanis & Kurta Sets Online USA | LuxeMia",
      "description": "Shop wedding sherwanis & festive kurta sets shipped to the USA in 5–7 business days. Clean tailoring and sizes for grooms, family & guests.",
      "h1": "Indian Wedding Menswear & Sherwanis Online in the USA"
    },
    "/jewelry": {
      "title": "Kundan Bridal Jewelry & Wedding Sets | LuxeMia",
      "description": "Shop Kundan-style, polki-style and bridal necklace sets. Compare materials, finish, included pieces, measurements and availability.",
      "h1": "Indian Bridal Jewelry Sets & Wedding Necklaces"
    },
    "/indowestern": {
      "title": "Indo-Western Dresses & Fusion Wear Online USA | LuxeMia",
      "description": "Shop Indo-Western outfits for weddings and receptions. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Indo-Western Dresses & Fusion Outfits Online in the USA"
    },
    "/collections/bridal-lehengas": {
      "title": "Bridal Lehenga Online USA | Silk & Embroidered | LuxeMia",
      "description": "Silk bridal lehengas in red, rani pink & saffron. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Bridal Lehengas Online in the USA",
      "quickAnswer": "For a bridal lehenga, check the exact listing’s included pieces, fabric, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/party-wear-lehengas": {
      "title": "Party Wear Lehengas Online USA | Wedding Guest | LuxeMia",
      "description": "Party-wear lehengas for weddings and receptions. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx.",
      "h1": "Party-Wear Lehengas Online in the USA",
      "quickAnswer": "Compare the party lehenga’s listed pieces, measurements and available size before ordering. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/wedding-sarees": {
      "title": "Wedding Guest Sarees & Reception Sarees USA | LuxeMia",
      "description": "Wedding guest sarees in Banarasi, silk, satin & georgette. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx.",
      "h1": "Indian Wedding Guest & Reception Sarees in the USA",
      "quickAnswer": "Check the selected saree listing for fabric, included blouse pieces, dimensions and available options. Standard US sizes are XS - 34 through XXL - 44 where offered, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/designer-sarees": {
      "title": "Designer Wedding & Party Sarees Online USA | LuxeMia",
      "description": "Designer wedding sarees. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx.",
      "h1": "Designer & Party-Wear Sarees Online in the USA",
      "quickAnswer": "Compare designer sarees by the exact listing’s fabric, work, blouse details, dimensions and options. Standard US sizes are XS - 34 through XXL - 44 where offered, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/sharara-suits": {
      "title": "Sharara Suits & Festive Sets Online USA | LuxeMia",
      "description": "Shop wedding-ready sharara suits and palazzo sets in the USA. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Sharara Suits Online in the USA",
      "quickAnswer": "Check each sharara listing for included pieces, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/gharara-suits": {
      "title": "Gharara Suit Sets Online USA | Wedding Wear | LuxeMia",
      "description": "Embroidered gharara suits for weddings. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Gharara Suit Sets Online in the USA",
      "quickAnswer": "Check each gharara listing for included pieces, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/anarkali-suits": {
      "title": "Anarkali Suits Online USA | Wedding & Party Wear | LuxeMia",
      "description": "Anarkali suits & gowns for weddings, sangeet & receptions. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Anarkali Suits Online in the USA",
      "quickAnswer": "Compare the Anarkali listing’s included pieces, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx. Custom stitching delivery: 15–18 business days total after complete measurements and service details are confirmed. U.S. standard shipping is $14.99 below $150. Orders at $150+ after discounts may qualify for free standard shipping; checkout confirms eligibility."
    },
    "/collections/wedding-guest-outfits": {
      "title": "Indian Wedding Guest Outfits Online USA | LuxeMia",
      "description": "Wedding guest outfits. Ready-to-ship delivery: 5–7 business days to US/UK/CA via DHL/FedEx.",
      "h1": "Indian Wedding Guest Outfits Online in the USA"
    },
    "/kids": {
      "title": "Kids Indian Ethnic Wear Online USA | LuxeMia",
      "description": "Boys' kurta pajama & girls' festive outfits; clear age sizing. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Kids Indian Ethnic Wear for Boys & Girls"
    },
    "/videos": {
      "title": "Shop by Video | Lehenga, Saree & Suit Videos | LuxeMia",
      "description": "Watch LuxeMia drape & embroidery videos. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Shop LuxeMia by Video"
    }
  },
  "subcategoryLandingPaths": {
    "lehengas": {
      "bridal": "/collections/bridal-lehengas",
      "wedding": "/collections/bridal-lehengas",
      "wedding-guest": "/collections/wedding-guest-outfits",
      "bridesmaid": "/collections/bridal-party-outfits",
      "mother-of-bride": "/collections/bridal-party-outfits",
      "reception": "/collections/party-wear-lehengas",
      "party-wear": "/collections/party-wear-lehengas",
      "engagement": "/collections/party-wear-lehengas",
      "sangeet": "/collections/party-wear-lehengas",
      "mehendi": "/collections/mehendi-outfits",
      "haldi": "/collections/haldi-outfits",
      "nri-wedding": "/collections/wedding-guest-outfits"
    },
    "sarees": {
      "bridal": "/collections/wedding-sarees",
      "wedding": "/collections/wedding-sarees",
      "wedding-guest": "/collections/wedding-guest-outfits",
      "bridesmaid": "/collections/bridal-party-outfits",
      "mother-of-bride": "/collections/bridal-party-outfits",
      "reception": "/collections/designer-sarees",
      "party-wear": "/collections/designer-sarees",
      "festive": "/collections/designer-sarees",
      "designer": "/collections/designer-sarees",
      "silk": "/collections/silk-sarees",
      "nri-wedding": "/collections/wedding-guest-outfits"
    },
    "suits": {
      "anarkali": "/collections/anarkali-suits",
      "sharara": "/collections/sharara-suits",
      "gharara": "/collections/gharara-suits",
      "wedding": "/collections/wedding-guest-outfits",
      "party-wear": "/collections/wedding-guest-outfits",
      "festive": "/collections/wedding-guest-outfits",
      "bridesmaid": "/collections/bridal-party-outfits",
      "mother-of-bride": "/collections/bridal-party-outfits",
      "nri-wedding": "/collections/wedding-guest-outfits"
    }
  }
} /* seo-architecture-json:end */;

export interface IndexableRouteSeo {
  title: string;
  description: string;
  h1: string;
  quickAnswer?: string;
}

export const INDEXABLE_ROUTE_SEO = architecture.routes as Record<string, IndexableRouteSeo>;

export function getIndexableRouteSeo(path: string): IndexableRouteSeo {
  const route = INDEXABLE_ROUTE_SEO[path];
  if (!route) throw new Error(`Missing shared SEO architecture for ${path}`);
  return route;
}

export function getDedicatedSubcategoryPath(category: string, subcategory: string): string | undefined {
  const categoryPaths = architecture.subcategoryLandingPaths as Record<string, Record<string, string>>;
  return categoryPaths[category]?.[subcategory];
}
