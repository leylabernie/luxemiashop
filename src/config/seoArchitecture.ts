// Keep this strict-JSON object aligned with seoArchitecture.json. The release
// validator parses the marked block and fails the build if either copy drifts.
// Runtime code intentionally avoids importing JSON because Vercel compiles
// middleware with NodeNext and then bundles it through a separate pipeline.
const architecture = /* seo-architecture-json:start */ {
  "routes": {
    "/": {
      "title": "Indian Ethnic Wear Online USA | LuxeMia",
      "description": "Shop authentic South Asian bridal wear, sarees, lehengas, suits and menswear with tracked shipping to the USA, Canada, UK and supported markets.",
      "h1": "Curated Indian Wedding & Festive Wear, Delivered to Your Door."
    },
    "/lehengas": {
      "title": "Bridal & Party Lehengas Online USA | LuxeMia",
      "description": "Shop bridal, sangeet & reception lehengas online. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Wedding & Festive Lehenga Choli Online in the USA"
    },
    "/sarees": {
      "title": "Indian Wedding & Festive Sarees Online USA | LuxeMia",
      "description": "Shop Indian wedding, reception & festive sarees online. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Indian Wedding Sarees Online in the USA"
    },
    "/suits": {
      "title": "Salwar Kameez & Suits Online | Anarkali, Sharara | LuxeMia",
      "description": "Shop Anarkali, sharara and ready-to-wear palazzo suits for weddings. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Salwar Kameez & Indian Suits Online in the USA"
    },
    "/menswear": {
      "title": "Buy Sherwanis Online USA | Groom & Wedding | LuxeMia",
      "description": "Shop groom sherwanis, kurta pajama & jacket sets for weddings. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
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
      "quickAnswer": "For a bridal lehenga, check the exact listing’s included pieces, fabric, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. All items are Ready to Ship; Custom Fit, blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/party-wear-lehengas": {
      "title": "Party Wear Lehengas Online USA | Wedding Guest | LuxeMia",
      "description": "Party-wear lehengas for weddings and receptions. U.S. USPS Standard transit takes 5–14 business days after dispatch.",
      "h1": "Party-Wear Lehengas Online in the USA",
      "quickAnswer": "Compare the party lehenga’s listed pieces, measurements and available size before ordering. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. All items are Ready to Ship; Custom Fit, blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/wedding-sarees": {
      "title": "Wedding Guest Sarees & Reception Sarees USA | LuxeMia",
      "description": "Wedding guest sarees in Banarasi, silk, satin & georgette. U.S. USPS Standard: 5–14 business days after dispatch; other rates confirmed at checkout.",
      "h1": "Indian Wedding Guest & Reception Sarees in the USA",
      "quickAnswer": "Check the selected saree listing for fabric, included blouse pieces, dimensions and available options. Standard US sizes are XS - 34 through XXL - 44 where offered, plus Custom Fit. All items are Ready to Ship; blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/designer-sarees": {
      "title": "Designer Wedding & Party Sarees Online USA | LuxeMia",
      "description": "Designer wedding sarees. USPS Standard transit takes 5–14 business days after dispatch; other methods and rates confirmed at checkout.",
      "h1": "Designer & Party-Wear Sarees Online in the USA",
      "quickAnswer": "Compare designer sarees by the exact listing’s fabric, work, blouse details, dimensions and options. Standard US sizes are XS - 34 through XXL - 44 where offered, plus Custom Fit. All items are Ready to Ship; blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/sharara-suits": {
      "title": "Sharara Suits & Festive Sets Online USA | LuxeMia",
      "description": "Shop wedding-ready sharara suits and palazzo sets in the USA. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Sharara Suits Online in the USA",
      "quickAnswer": "Check each sharara listing for included pieces, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. All items are Ready to Ship; Custom Fit, blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/gharara-suits": {
      "title": "Gharara Suit Sets Online USA | Wedding Wear | LuxeMia",
      "description": "Embroidered gharara suits for weddings. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Gharara Suit Sets Online in the USA",
      "quickAnswer": "Check each gharara listing for included pieces, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. All items are Ready to Ship; Custom Fit, blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/anarkali-suits": {
      "title": "Anarkali Suits Online USA | Wedding & Party Wear | LuxeMia",
      "description": "Anarkali suits & gowns for weddings, sangeet & receptions. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Anarkali Suits Online in the USA",
      "quickAnswer": "Compare the Anarkali listing’s included pieces, measurements and available sizes. Standard US sizes are XS - 34 through XXL - 44, plus Custom Fit. All items are Ready to Ship; Custom Fit, blouse stitching or pico & fall can add up to 3 business days of handling before dispatch. U.S. Standard is $14.99 under $150; orders at $150+ after discounts may qualify for free shipping, confirmed at checkout. USPS transit is 5–14 business days after dispatch; allow 8–17 business days total with full handling."
    },
    "/collections/navratri-outfits": {
      "title": "Navratri Chaniya Choli for Garba USA | LuxeMia",
      "description": "Shop Navratri chaniya choli & Garba outfits in the USA. U.S. Standard may be free at $150+ after discounts; checkout confirms eligibility.",
      "h1": "Navratri Chaniya Choli for Garba in the USA"
    },
    "/collections/wedding-guest-outfits": {
      "title": "Indian Wedding Guest Outfits Online USA | LuxeMia",
      "description": "Wedding guest outfits. Finishing adds up to 3 business days; USPS Standard transit takes 5–14 business days; other rates confirmed at checkout.",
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
