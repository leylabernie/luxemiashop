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
      "title": "Bridal & Party Wear Lehengas Online USA | LuxeMia",
      "description": "Shop bridal lehenga, wedding & party wear lehengas online in the USA. Stitching options, 2-inch seam allowance on custom blouses, free U.S. shipping $150+.",
      "h1": "Wedding & Festive Lehenga Choli Online in the USA"
    },
    "/sarees": {
      "title": "Wedding Sarees Online USA | Silk & Designer | LuxeMia",
      "description": "Shop Indian wedding sarees online in the USA: Banarasi, silk & designer. Tracked DHL/FedEx shipping, 48-hour damage protection, free U.S. shipping $150+.",
      "h1": "Indian Wedding Sarees Online in the USA"
    },
    "/suits": {
      "title": "Salwar Kameez & Suits Online | Anarkali, Sharara | LuxeMia",
      "description": "Shop Anarkali, sharara & ready-to-wear palazzo suits for Indian weddings and festivals. Clear sizing & free U.S. standard shipping on orders $150+.",
      "h1": "Salwar Kameez & Indian Suits Online in the USA"
    },
    "/menswear": {
      "title": "Buy Sherwanis Online USA | Groom & Wedding | LuxeMia",
      "description": "Shop Indian groom sherwanis, embroidered kurta pajama & jacket sets for weddings and receptions. Tracked delivery & free U.S. standard shipping $150+.",
      "h1": "Indian Wedding Menswear & Sherwanis Online in the USA"
    },
    "/jewelry": {
      "title": "Kundan Bridal Jewelry & Wedding Sets | LuxeMia",
      "description": "Shop Kundan-style, polki-style and bridal necklace sets. Compare materials, finish, included pieces, measurements and availability.",
      "h1": "Indian Bridal Jewelry Sets & Wedding Necklaces"
    },
    "/indowestern": {
      "title": "Indo-Western Dresses & Fusion Wear Online USA | LuxeMia",
      "description": "Shop Indo-Western dresses and fusion outfits for sangeet, reception and festive parties. Compare fabrics, included pieces and free U.S. shipping at $150+.",
      "h1": "Indo-Western Dresses & Fusion Outfits Online in the USA"
    },
    "/collections/bridal-lehengas": {
      "title": "Bridal Lehenga Online USA | Silk & Embroidered | LuxeMia",
      "description": "Shop silk bridal lehengas online in the USA: red, rani pink & saffron with embroidered choli & dupatta. Free U.S. standard shipping at $150+.",
      "h1": "Bridal Lehengas Online in the USA"
    },
    "/collections/party-wear-lehengas": {
      "title": "Party Wear Lehengas Online USA | Wedding Guest | LuxeMia",
      "description": "Shop party wear lehengas for wedding guests, sangeet & receptions. Silk, organza & georgette styles; free U.S. standard shipping at $150+.",
      "h1": "Party-Wear Lehengas Online in the USA"
    },
    "/collections/wedding-sarees": {
      "title": "Wedding Guest Sarees & Reception Sarees USA | LuxeMia",
      "description": "Shop wedding guest sarees & reception sarees in Banarasi, silk, satin and georgette. Blouse stitching options & free U.S. standard shipping at $150+.",
      "h1": "Indian Wedding Guest & Reception Sarees in the USA"
    },
    "/collections/designer-sarees": {
      "title": "Designer Wedding Sarees USA | Embroidered | LuxeMia",
      "description": "Shop designer wedding sarees & embroidered party styles in silk, satin and georgette. Pre-draped options & free U.S. standard shipping at $150+.",
      "h1": "Designer & Party-Wear Sarees Online in the USA"
    },
    "/collections/sharara-suits": {
      "title": "Sharara Suits Online USA | Party & Wedding | LuxeMia",
      "description": "Shop sharara suits & sharara sets for women for weddings & sangeet. Tracked DHL/FedEx delivery, 48-hour damage protection, free U.S. shipping $150+.",
      "h1": "Sharara Suits Online in the USA"
    },
    "/collections/gharara-suits": {
      "title": "Gharara Suit Sets Online USA | Wedding Wear | LuxeMia",
      "description": "Shop gharara suits online for weddings, incl. georgette embroidered sets. Compare colors, sizes & included pieces. Free U.S. standard shipping $150+.",
      "h1": "Gharara Suit Sets Online in the USA"
    },
    "/collections/anarkali-suits": {
      "title": "Anarkali Suits Online USA | Wedding & Party Wear | LuxeMia",
      "description": "Shop designer Anarkali suits & gowns for weddings, sangeet & receptions in silk, chinon and georgette. Free U.S. standard shipping at $150+.",
      "h1": "Anarkali Suits Online in the USA"
    },
    "/collections/navratri-outfits": {
      "title": "Navratri Chaniya Choli for Garba USA | LuxeMia",
      "description": "Shop Navratri chaniya choli & mirror-work Garba outfits in the USA. Colorful festive styles, clear sizing & free U.S. standard shipping at $150+.",
      "h1": "Navratri Chaniya Choli for Garba in the USA"
    },
    "/collections/wedding-guest-outfits": {
      "title": "Indian Wedding Guest Outfits & Dresses USA | LuxeMia",
      "description": "Shop Indian wedding guest outfits & dresses for sangeet, mehendi & receptions, plus guest sarees. Free U.S. shipping at $150+, no doorstep tariffs.",
      "h1": "Indian Wedding Guest Sarees & Lehengas in the USA"
    },
    "/kids": {
      "title": "Kids Indian Ethnic Wear Online USA | LuxeMia",
      "description": "Shop boys' kurta pajama & girls' Indian wedding and festive outfits online. Clear age sizing, tracked delivery & free U.S. standard shipping $150+.",
      "h1": "Kids Indian Ethnic Wear for Boys & Girls"
    },
    "/videos": {
      "title": "Shop by Video | Lehenga, Saree & Suit Videos | LuxeMia",
      "description": "Watch real drape & embroidery videos of LuxeMia lehengas, sarees and wedding suits, then shop each style with free U.S. standard shipping at $150+.",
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
