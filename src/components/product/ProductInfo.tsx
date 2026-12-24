import { mensPurchasePresentation, isMensSharedStockActive, ALTERATION_SERVICE_ID } from '@/lib/mensSharedStock';
import { findRequestedVariant, hasExplicitVariantId } from '@/lib/productVariantSelection';
import {
  DESTINATION_IMPORT_NOTICE,
  alterationShippingTimingNotice,
} from '@/config/shippingPolicy';
import { WELCOME_OFFER } from '@/config/welcomeOffer';
import { CUSTOM_RETURN_SUMMARY } from '@/lib/returnPolicyCopy';
import { getCatalogMaterial } from '@/lib/catalogMaterial';
import { occasionFromTags, resolvePinFulfillment } from '@/lib/pinterestPin';
import { getVariantReferencePrice } from '@/lib/variantReferencePrice';
import { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, Check, CheckCircle2, Minus, Plus, ShoppingBag, Truck, Package, Lock, Info, Scissors, MessageCircle, BadgeCheck, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { getColorwaysForHandle } from '@/config/colorwayLinks';
import { useCartStore, type CartItem } from '@/stores/cartStore';
import { readMetaContext, saveMetaConfiguration, metaReturnPath } from '@/lib/metaCheckoutContext';
import { useWishlistStore } from '@/stores/wishlistStore';
import { toast } from 'sonner';
import { SizeGuideModal } from './SizeGuideModal';
import { HowToMeasureModal } from '@/components/HowToMeasureModal';
import { MeasurementRequestForm } from './MeasurementRequestForm';
import { emptyMeasurementDraft, measurementError, measurementAttributes, type MeasurementDraft } from '@/lib/measurementRequest';
import { StitchingSizeSelector } from '@/components/StitchingSizeSelector';
import { DeliveryEstimate } from './DeliveryEstimate';
import { ProductDeliverySummary } from './ProductDeliverySummary';
import { EstimatedDeliveryBadge } from '../pdp/EstimatedDeliveryBadge';
import { SizingAlterationCallout } from '../pdp/SizingAlterationCallout';
import { WhyBuyFromLuxeMia } from '../pdp/WhyBuyFromLuxeMia';
import { SocialShare } from './SocialShare';
import { NecklineSelector, type NecklineOption } from './NecklineSelector';
import { BottomStyleSelector, type BottomStyleOption } from './BottomStyleSelector';
import { SleeveStyleSelector, type SleeveStyleOption } from './SleeveStyleSelector';
import { UtsavBridalTailoringPanel } from './UtsavBridalTailoringPanel';
import {
  buildUtsavTailoringAttributes,
  createDefaultUtsavTailoringState,
  isPreviewOnlyBridalProduct,
  isUtsavTailoringBridalProduct,
  type UtsavBridalTailoringState,
} from '@/lib/bridalVol3Products';
import type { ShopifyProduct } from '@/lib/shopify';
import { getCustomizableProduct, isMadeToOrderProduct } from '@/lib/customizableProducts';
import {
  getProductOptionDisplayGroups,
  getActualProductSizeValues,
  NO_FINISHED_GARMENT_SIZE_NOTICE,
  SIZING_GUIDANCE_LABEL,
  hasNativeProductSizeOption,
  isProductSizeOptionName,
  shouldRenderShopifyProductOption,
} from '@/lib/productOptionNames';
import { requiresTailoringEnquiry, isEnquiryOnlyVariant, TAILORING_ENQUIRY_NOTICE, TAILORING_ENQUIRY_CONTACT_PATH } from '@/lib/tailoringEnquiry';
import {
  isVariantOptionValueAvailable,
  resolveAvailableVariantForOption,
  resolveIncludedPieces,
  getWhatsIncludedItems,
  selectedOptionsFromVariant,
  selectionRequiresSeparateMeasurements,
} from '@/lib/productPurchaseFlow';
import { inferProductSpecColors } from '@/lib/productSpecColor';
import { useShopifyProduct } from '@/hooks/useShopifyProduct';
import {
  getEligibleServiceAddOns,
  matchesServiceAddOnVariant,
  selectedServicesRequireProcessing,
  hasFixedStitchedLehengaOptions,
  hasNativeFullStitchingOptions,
  requiresNativeStitchingTimingConfirmation,
  isUnstitchedDeliverySelection,
  selectedEligibleServiceAddOns,
  SERVICE_ADD_ON_PRODUCT_HANDLE,
  SERVICE_ADD_ONS,
  isBanarasiSareeServiceProduct,
  requiresBlouseServiceConfirmation,
  isBlouseServiceSelectionConfirmed,
  BLOUSE_SERVICE_CONFIRMATION_NOTICE,
  blouseServiceConfirmationAttributes,
  type ServiceAddOnCode,
} from '@/lib/serviceAddOns';

// Listing-specific stitching choices. Any billable amount must come from an
// actual Shopify variant or service add-on, never from this display config.
interface StitchingTypeOption {
  id: string;
  label: string;
  description: string;
  requiresMeasurement: boolean;
  requiresQuote?: boolean;
}

const STITCHING_TYPE_OPTIONS: StitchingTypeOption[] = [
  {
    id: 'semi-stitched',
    label: 'Standard Fit',
    description: 'Select a size offered on this listing; contact LuxeMia if you need help confirming fit or local alteration options.',
    requiresMeasurement: false,
  },
  {
    id: 'ready-to-wear',
    label: 'Ready to Wear',
    description: 'A listing-specific ready-to-wear request. Select the stated size and confirm availability before ordering when the product requires it.',
    requiresMeasurement: true,
    requiresQuote: true,
  },
  {
    id: 'made-to-measure',
    label: 'Made to Measure (UDesign)',
    description: 'Made-to-measure tailoring is available only when LuxeMia confirms the listing-specific design choices, measurements, timing, and charge.',
    requiresMeasurement: true,
    requiresQuote: true,
  },
];

type ShopifyVariant = ShopifyProduct['node']['variants']['edges'][number]['node'];

import type { StickyPurchaseState } from './StickyAddToBag';

interface ProductInfoProps {
  product: ShopifyProduct['node'];
  onSelectedVariantChange?: (variant: ShopifyVariant | null) => void;
  onStickyPurchaseStateChange?: (state: StickyPurchaseState | null) => void;
}

// Helper to extract product specs from tags
const extractProductSpecs = (
  tags?: string[],
  productType?: string,
  productTitle?: string,
  metadataIncludedComponents?: string[] | null,
  productDescription = '',
  catalogMaterial = '',
) => {
  const specs: Record<string, string> = {};
  const lowerProductType = productType?.toLowerCase() || '';
  const lowerTitle = productTitle?.toLowerCase() || '';
  const isAccessory = [
    'jewel', 'accessory', 'necklace', 'choker', 'earring', 'bangle',
    'bracelet', 'ring', 'bag', 'clutch', 'footwear', 'jutti', 'mojri',
  ].some((type) => lowerProductType.includes(type));

  if (productType) {
    specs.type = productType;
  }

  const catalogTags = tags ?? [];

  // A closure is displayed only when the catalog explicitly supplies one.
  const closureTag = catalogTags.find((tag) => tag.toLowerCase().startsWith('closure:'));
  if (closureTag) {
    const closure = closureTag.slice(closureTag.indexOf(':') + 1).trim();
    if (closure) specs.closure = closure;
  }

  const includedPieces = resolveIncludedPieces(
    metadataIncludedComponents,
    catalogTags,
    productTitle,
    productDescription,
  );
  if (includedPieces) specs.includedPieces = includedPieces;

  // Legacy accessory tags contain garment attributes on some listings. Avoid
  // surfacing those as jewelry specifications until the catalog is corrected.
  if (isAccessory) return specs;

  const titleFabricLabels: Array<[RegExp, string]> = [
    [/\bgeorgette\s+silk\b/i, 'Georgette Silk'],
    [/\btissue\s+silk\b/i, 'Tissue Silk'],
    [/\bvichitra\s+silk\b/i, 'Vichitra Silk'],
    [/\brangoli\s+silk\b/i, 'Rangoli Silk'],
    [/\bdola\s+silk\b/i, 'Dola Silk'],
    [/\bfendi\s+silk\b/i, 'Fendi Silk'],
    [/\bbanarasi\b/i, 'Banarasi'],
    [/\bgeorgette\b/i, 'Georgette'],
    [/\bchiffon\b/i, 'Chiffon'],
    [/\bvelvet\b/i, 'Velvet'],
    [/\bnet\b/i, 'Net'],
    [/\bcrepe\b/i, 'Crepe'],
    [/\bsatin\b/i, 'Satin'],
    [/\bviscose\b/i, 'Viscose'],
    [/\bsilk\b/i, 'Silk'],
    [/\bcotton\b/i, 'Cotton'],
  ];
  const fabricKeywords = ['georgette silk', 'tissue silk', 'vichitra silk', 'rangoli silk', 'dola silk', 'fendi silk', 'banarasi', 'silk', 'cotton', 'georgette', 'chiffon', 'velvet', 'net', 'crepe', 'satin', 'brocade', 'jacquard', 'organza', 'chinnon', 'roman silk'];
  const workKeywords = ['embroidery', 'embroidered', 'sequins', 'mirror', 'zari', 'thread work', 'stone work', 'beadwork', 'digital print', 'printed', 'woven'];
  const titleWorkLabels: Array<[RegExp, string]> = [
    [/\bsequins?\b/i, 'Sequins'],
    [/\bthread\b/i, 'Thread Work'],
    [/\bbeads?\b/i, 'Beads'],
    [/\bembroidery\b|\bembroidered\b/i, 'Embroidery'],
  ];
  const lowerTags = catalogTags.map(t => t.toLowerCase());

  // Normalized catalog tags are the authoritative product specification.
  // Read their supplied value verbatim before using legacy keyword/title fallbacks;
  // this preserves precise facts such as `fabric:Viscose` and `work:Beads Work`.
  const getExplicitTagValues = (prefixes: string[]): string[] => {
    const values = catalogTags
      .filter((candidate) => {
        const normalized = candidate.trim().toLowerCase();
        return prefixes.some((prefix) => normalized.startsWith(prefix));
      })
      .map((tag) => tag.slice(tag.indexOf(':') + 1).trim())
      .filter(Boolean);
    return [...new Set(values)];
  };

  const explicitFabrics = getExplicitTagValues(['fabric:', 'material:']);
  const foundFabric = fabricKeywords.find(f => lowerTags.some(t => t.includes(f)));
  const titleFabric = titleFabricLabels.find(([pattern]) => pattern.test(lowerTitle))?.[1];
  if (catalogMaterial) {
    specs.fabric = catalogMaterial;
  } else if (explicitFabrics.length > 0) {
    specs.fabric = explicitFabrics.join('; ');
  } else if (foundFabric || titleFabric) {
    specs.fabric = foundFabric
      ? foundFabric.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
      : titleFabric!;
  }

  const explicitWorkValues = getExplicitTagValues(['work:', 'embroidery:', 'embellishment:']);
  const foundWork = workKeywords.filter(w => lowerTags.some(t => t.includes(w)));
  const titleWork = titleWorkLabels.find(([pattern]) => pattern.test(lowerTitle))?.[1];
  if (explicitWorkValues.length > 0) {
    specs.work = explicitWorkValues.join('; ');
  } else if (foundWork.length > 0) {
    specs.work = foundWork.map(w => w.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')).join(', ');
  } else if (titleWork) {
    specs.work = titleWork;
  }

  const explicitColors = getExplicitTagValues(['color:']);
  const foundColors = inferProductSpecColors(catalogTags);
  if (explicitColors.length > 0) {
    specs.color = explicitColors.join('; ');
  } else if (foundColors.length > 0) {
    specs.color = foundColors.slice(0, 2).map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(' & ');
  }

  return specs;
};

// Product types that support blouse neckline selection (lehenga, saree)
const BLOUSE_PRODUCT_TYPES = ['lehenga choli', 'lehenga', 'saree', 'sarees'];

const NON_STITCHABLE_PRODUCT_TYPES = [
  'jewelry', 'jewellery', 'accessory', 'accessories', 'necklace', 'choker',
  'earring', 'bangle', 'bracelet', 'ring', 'bag', 'clutch', 'footwear',
  'jutti', 'mojri',
];

const isAccessoryProductType = (productType?: string): boolean => {
  if (!productType) return false;
  const lower = productType.toLowerCase();
  return NON_STITCHABLE_PRODUCT_TYPES.some((type) => lower.includes(type));
};

const isBlouseProductType = (productType?: string, tags?: string[]): boolean => {
  if (isAccessoryProductType(productType)) return false;
  if (productType && BLOUSE_PRODUCT_TYPES.some((t) => productType.toLowerCase().includes(t)))
    return true;
  if (tags) {
    const lower = tags.map((t) => t.toLowerCase());
    return lower.some(
      (t) => t.includes('lehenga') || t.includes('saree') || t.includes('choli')
    );
  }
  return false;
};

// Determine if a product type supports stitching options (salwar, lehenga, saree, etc.)
const STITCHABLE_PRODUCT_TYPES = [
  'salwar kameez', 'salwar kameez suit', 'lehenga', 'lehenga choli', 'saree', 'sarees',
  'anarkali', 'sharara suit', 'pakistani suit', 'palazzo suit', 'gharara suit',
  'wedding suit',
];

const isStitchableProduct = (productType?: string, tags?: string[]): boolean => {
  if (!productType) return false;
  if (isAccessoryProductType(productType)) return false;
  const lower = productType.toLowerCase();
  if (STITCHABLE_PRODUCT_TYPES.some(t => lower.includes(t))) return true;
  // Also check tags for suit/salwar indicators
  if (tags) {
    const lowerTags = tags.map(t => t.toLowerCase());
    return lowerTags.some(t =>
      t.includes('salwar') || t.includes('suit') || t.includes('lehenga') || t.includes('saree') || t.includes('anarkali')
    );
  }
  return false;
};

// Product types that should show a bottom/lower style selector
const BOTTOM_STYLE_PRODUCT_TYPES = [
  'salwar', 'suit', 'anarkali', 'pakistani', 'sharara',
];

const shouldShowBottomStyle = (productType?: string, tags?: string[]): boolean => {
  if (!productType) return false;
  if (isAccessoryProductType(productType)) return false;
  const lower = productType.toLowerCase();
  if (BOTTOM_STYLE_PRODUCT_TYPES.some(t => lower.includes(t))) return true;
  if (tags) {
    const lowerTags = tags.map(t => t.toLowerCase());
    return lowerTags.some(t =>
      t.includes('salwar') || t.includes('suit') || t.includes('anarkali') || t.includes('pakistani') || t.includes('sharara')
    );
  }
  return false;
};

// Menswear check
const MENSWEAR_PRODUCT_TYPES = ['sherwani', 'kurta', 'menswear', 'men'];

const isMenswearProduct = (productType?: string, tags?: string[]): boolean => {
  if (!productType) return false;
  const lower = productType.toLowerCase();
  if (MENSWEAR_PRODUCT_TYPES.some(t => lower.includes(t))) return true;
  if (tags) {
    const lowerTags = tags.map(t => t.toLowerCase());
    return lowerTags.some(t => t.includes('sherwani') || t.includes('kurta') || t.includes('menswear'));
  }
  return false;
};

export const ProductInfo = ({ product: rawProduct, onSelectedVariantChange, onStickyPurchaseStateChange }: ProductInfoProps) => {
  const [searchParams] = useSearchParams();
  const presentation = useMemo(() => mensPurchasePresentation(rawProduct, searchParams.get('variant')), [rawProduct, searchParams]);
  const product = presentation.product;
  const requestedVariantId = presentation.requested;
  const hasRequestedVariant = hasExplicitVariantId(requestedVariantId);
  const requestedVariant = hasRequestedVariant
    ? findRequestedVariant(product.variants.edges, requestedVariantId)
    : undefined;
  const invalidExplicitVariant = hasRequestedVariant && !requestedVariant;
  const metaToken = searchParams.get('meta_context');
  const metaContentId = searchParams.get('meta_item');
  const metaContext = readMetaContext(metaToken);
  const metaRequestedLine = metaContext?.request.lines.find(line => line.contentId === metaContentId);
  const customizableProduct = getCustomizableProduct(product.handle);
  const madeToOrderProduct = isMadeToOrderProduct(product.handle, product.tags);
  const tailoringEnquiryOnly = requiresTailoringEnquiry(product.handle);
  const hasNativeFullStitching = hasNativeFullStitchingOptions(product);
  const hasFixedStitchedLehenga = hasFixedStitchedLehengaOptions(product);
  const colorways = getColorwaysForHandle(product.handle);
  const { product: serviceAddOnProduct } = useShopifyProduct(
    SERVICE_ADD_ON_PRODUCT_HANDLE,
    { allowHiddenBillingProduct: true },
  );
  const hasExplicitTailoringStatus = product.tags?.some((tag) =>
    /^(tailoring|stitching|availability):/i.test(tag.trim()),
  ) ?? false;
  // A catalog tag that explicitly limits the garment to a ready-made fit must
  // not activate generic semi-stitched, made-to-measure, or alteration paths.
  // The exact ready-made option remains visible through Shopify variants.
  const isReadyMadeOnly = product.tags?.some((tag) =>
    /^(?:tailoring|stitching):\s*ready[-\s]?made(?:\s*(?:only|blouse))?\b/i.test(tag.trim()),
  ) ?? false;
  const isUtsavBridal = isUtsavTailoringBridalProduct(product);
  const isPreviewCatalogListing = isPreviewOnlyBridalProduct(product);
  // Preview jewelry shares the non-Shopify guard with preview bridal, but
  // it has no fit/size to select: it gets its own WhatsApp order flow (no
  // size line, no bridal tailoring/measurement copy) below.
  const isPreviewJewelryListing = isPreviewCatalogListing && (
    isAccessoryProductType(product.productType)
    || (product.tags || []).some((tag) => tag.toLowerCase().startsWith('jewelry-category:'))
  );
  const [utsavTailoring, setUtsavTailoring] = useState<UtsavBridalTailoringState>(
    () => createDefaultUtsavTailoringState(),
  );
  useEffect(() => {
    setUtsavTailoring(createDefaultUtsavTailoringState());
  }, [product.id]);
  const isStitchable = !hasNativeFullStitching && !tailoringEnquiryOnly && !madeToOrderProduct && !isReadyMadeOnly && hasExplicitTailoringStatus && isStitchableProduct(product.productType, product.tags) && !isUtsavBridal;
  const isMenswear = !hasNativeFullStitching && !tailoringEnquiryOnly && !madeToOrderProduct && isMenswearProduct(product.productType, product.tags);
  const showBottomStyleOption = !hasNativeFullStitching && !madeToOrderProduct && shouldShowBottomStyle(product.productType, product.tags);
  const productHasNativeSizes = hasNativeProductSizeOption(product.options);
  const isSareeListing = /\b(?:saree|sari)\b/i.test(`${product.title} ${product.productType || ''}`);
  const hasStitchedBlouse = product.tags?.includes('construction:Saree with stitched blouse') ?? false;
  const isReadyToWearSaree = isSareeListing && (/\bready[-\s]?to[-\s]?wear\b/i.test(product.title)
    || (product.tags || []).some(tag => /ready-to-wear|saree-with-jacket/i.test(tag)));

  // Honor Merchant Center variant links while preserving the first available
  // variant as the normal default only when no variant parameter is present.
  const defaultOptions = useMemo(() => {
    const defaults: Record<string, string> = {};
    if (hasRequestedVariant) {
      // A historical fit URL must never silently switch to another physical
      // size. The exact edge is used even when it is sold out.
      if (presentation.alteration && requestedVariant) {
        requestedVariant.selectedOptions.forEach(option => { defaults[option.name] = option.value; });
        return defaults;
      }
      requestedVariant?.selectedOptions.forEach(option => { defaults[option.name] = option.value; });
      // Unknown and empty explicit IDs deliberately leave the selection empty;
      // they must not fall through to another variant's options.
      return defaults;
    }
    // Meta product-level IDs cannot choose a shopper's size or fit implicitly.
    if (metaToken && product.variants.edges.length > 1) {
      product.options.filter(option => option.values.length === 1).forEach(option => { defaults[option.name] = option.values[0]; });
      return defaults;
    }
    const readymadeBaseVariant = isUtsavBridal
      ? product.variants.edges.find(
          (edge) =>
            edge.node.availableForSale !== false
            && edge.node.selectedOptions.some((o) => o.name === 'Size' && o.value === '38'),
        )
      : undefined;
    const firstPurchasable = readymadeBaseVariant ?? product.variants.edges.find(
      (edge) => edge.node.availableForSale !== false
    ) ?? product.variants.edges[0];

    firstPurchasable?.node.selectedOptions.forEach((option) => {
      defaults[option.name] = option.value;
    });

    return defaults;
  }, [product.variants.edges, product.options, requestedVariantId, metaToken, presentation.alteration, isUtsavBridal, hasRequestedVariant, requestedVariant]);

  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(defaultOptions);
  const [quantity, setQuantity] = useState(metaRequestedLine?.quantity || 1);
  const [isAdding, setIsAdding] = useState(false);
  const [stitchingSize, setStitchingSize] = useState<string | null>(null);
  const [showSizeValidation, setShowSizeValidation] = useState(false);
  const [selectedNeckline, setSelectedNeckline] = useState<NecklineOption>('Round Neck');
  const [selectedBottomStyle, setSelectedBottomStyle] = useState<BottomStyleOption | null>(null);
  const [selectedSleeveStyle, setSelectedSleeveStyle] = useState<SleeveStyleOption | null>(null);
  const [customAlteration, setCustomAlteration] = useState('');
  const [customSizeConfirmed, setCustomSizeConfirmed] = useState(false);
  const [requestedCustomColor, setRequestedCustomColor] = useState('');
  const [selectedStitchingType, setSelectedStitchingType] = useState<string | null>(
    isStitchable ? 'semi-stitched' : null
  );
  const [showStitchingInfo, setShowStitchingInfo] = useState<string | null>(null);
  const [howToMeasureOpen, setHowToMeasureOpen] = useState(false);
  const [selectedServiceAddOnCodes, setSelectedServiceAddOnCodes] = useState<ServiceAddOnCode[]>(presentation.alteration ? ['garment-alteration'] : []);
  const legacySelectionApplied = useRef(false);
  const blouseConfirmationRef = useRef<HTMLDivElement>(null);
  const customSizeConfirmationRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (presentation.alteration && !legacySelectionApplied.current) {
      setSelectedServiceAddOnCodes(['garment-alteration']);
      const standard = product.variants.edges.find(v => v.node.id === presentation.requested)?.node;
      if (standard) setSelectedOptions(Object.fromEntries(standard.selectedOptions.map(o => [o.name, o.value])));
      legacySelectionApplied.current = true;
    }
  }, [presentation.alteration, presentation.requested, product.variants.edges]);
  const [blouseServiceConfirmed, setBlouseServiceConfirmed] = useState(false);
  const addItem = useCartStore((state) => state.addItem);
  const openCart = useCartStore((state) => state.openCart);
  const toggleWishlistItem = useWishlistStore((state) => state.toggleItem);
  const isWishlisted = useWishlistStore((state) => state.isInWishlist(product.id));
  const variantNodes = useMemo(
    () => product.variants.edges.map((edge) => edge.node),
    [product.variants.edges],
  );

  // Price deltas shown on option buttons are derived from real Shopify variant
  // prices so the label always matches the amount charged at checkout.
  const optionValuePriceDeltas = useMemo(() => {
    const deltas = new Map<string, number>();
    const purchasablePrices = variantNodes
      .filter((variant) => variant.availableForSale !== false)
      .map((variant) => parseFloat(variant.price.amount));
    if (purchasablePrices.length === 0) return deltas;
    const minPrice = Math.min(...purchasablePrices);
    for (const variant of variantNodes) {
      const delta = Math.round((parseFloat(variant.price.amount) - minPrice) * 100) / 100;
      if (delta < 0) continue;
      for (const opt of variant.selectedOptions) {
        const key = `${opt.name}::${opt.value}`;
        if (!deltas.has(key) || delta < (deltas.get(key) ?? Infinity)) {
          deltas.set(key, delta);
        }
      }
    }
    return deltas;
  }, [variantNodes]);

  const eligibleServiceAddOnCodes = useMemo(
    () => getEligibleServiceAddOns(product),
    [product],
  );
  const serviceVariants = useMemo(() => {
    const variants = new Map<ServiceAddOnCode, ShopifyVariant>();
    if (!serviceAddOnProduct) return variants;

    for (const code of eligibleServiceAddOnCodes) {
      // Exact hidden product + shared billing ID accepts old/new checkout copy.
      const variant = serviceAddOnProduct.variants.edges.find(({ node }) =>
        node.availableForSale && matchesServiceAddOnVariant(serviceAddOnProduct.handle, code, node)
        && node.price.currencyCode === product.priceRange.minVariantPrice.currencyCode
        && Number.isFinite(Number(node.price.amount)) && Number(node.price.amount) > 0,
      )?.node;
      if (variant) variants.set(code, variant);
    }
    return variants;
  }, [eligibleServiceAddOnCodes, serviceAddOnProduct, product.priceRange.minVariantPrice.currencyCode]);
  const availableServiceAddOnCodes = eligibleServiceAddOnCodes.filter((code) => serviceVariants.has(code)
    && !(tailoringEnquiryOnly && code === 'garment-alteration'));
  const selectedAvailableServiceAddOnCodes = selectedEligibleServiceAddOns(
    product, selectedServiceAddOnCodes, availableServiceAddOnCodes,
  );
  const needsBlouseServiceConfirmation = requiresBlouseServiceConfirmation(
    product, selectedAvailableServiceAddOnCodes,
  );

  // Find the matching variant based on selected options. An invalid explicit
  // link never turns an empty option object into the first edge's match.
  const selectedVariant = invalidExplicitVariant ? undefined : product.variants.edges.find((variant) => {
    return variant.node.selectedOptions.every(
      (option) => selectedOptions[option.name] === option.value
    );
  });
  const requestedEdge = hasRequestedVariant && requestedVariant
    ? product.variants.edges.find(edge => edge.node.id === requestedVariant.id)
    : undefined;
  const requestedSelectionActive = Boolean(requestedEdge && requestedVariant?.selectedOptions.every(
    option => selectedOptions[option.name] === option.value,
  ));

  // Products with a single Shopify variant do not need an option selection.
  // An explicit sold-out edge remains the active edge so its own price and
  // availability are shown; it is still blocked from purchase below.
  const purchasableVariant = invalidExplicitVariant ? undefined : (
    requestedSelectionActive
      ? requestedEdge
      : selectedVariant?.node.availableForSale
        ? selectedVariant
        : product.variants.edges.find((edge) =>
            edge.node.availableForSale && edge.node.selectedOptions.every(
              (option) => selectedOptions[option.name] === option.value
            )
          )
  ) ?? (
    !hasRequestedVariant && product.variants.edges.length === 1 ? product.variants.edges[0] : undefined
  );
  const selectionRequiresEnquiry = isEnquiryOnlyVariant(product.handle, purchasableVariant?.node.id,
    purchasableVariant?.node.selectedOptions ?? Object.entries(selectedOptions).map(([name, value]) => ({ name, value })))
    || (tailoringEnquiryOnly && selectedServiceAddOnCodes.includes('garment-alteration'));

  // Find the best-matching variant for price display even when not all options are selected.
  const bestMatchVariant = useMemo(() => {
    if (invalidExplicitVariant) return null;
    if (purchasableVariant) return purchasableVariant;

    const selectedKeys = Object.keys(selectedOptions);
    if (selectedKeys.length === 0) return null;

    let bestVar: typeof product.variants.edges[0] | null = null;
    let bestCount = 0;

    for (const variant of product.variants.edges) {
      let count = 0;
      for (const opt of variant.node.selectedOptions) {
        if (selectedOptions[opt.name] === opt.value) {
          count++;
        }
      }
      if (count > bestCount) {
        bestCount = count;
        bestVar = variant;
      }
    }

    return bestVar;
  }, [purchasableVariant, selectedOptions, product, invalidExplicitVariant]);

  // Shopify's selected variant is the only source of truth for the garment
  // price. Never infer a surcharge from option labels: that would make the
  // product page disagree with the amount Shopify actually charges.
  const activeVariantForGallery = purchasableVariant?.node ?? bestMatchVariant?.node ?? null;

  // Keep the product gallery synchronized with the exact Shopify variant that
  // is active in the purchase controls. This applies to color-only variants
  // and to products whose matching image is shared across multiple sizes.
  useEffect(() => {
    onSelectedVariantChange?.(activeVariantForGallery);
  }, [activeVariantForGallery, onSelectedVariantChange]);

  const basePrice = bestMatchVariant?.node.price || product.priceRange.minVariantPrice;
  const selectedServiceAddOnCharge = useMemo(
    () => selectedAvailableServiceAddOnCodes.reduce((total, code) => total + Number(serviceVariants.get(code)?.price.amount ?? 0), 0),
    [selectedAvailableServiceAddOnCodes, serviceVariants],
  );
  const currentPrice = useMemo(() => {
    const baseAmount = parseFloat(basePrice.amount);
    return {
      amount: (baseAmount + selectedServiceAddOnCharge).toString(),
      currencyCode: basePrice.currencyCode,
    };
  }, [basePrice, selectedServiceAddOnCharge]);
  const currentReferencePrice = getVariantReferencePrice(activeVariantForGallery, currentPrice);
  const hasAvailableVariant = product.variants.edges.some(
    (edge) => edge.node.availableForSale !== false
  ); 
  const hasSemiStitchedVariant = useMemo(() => product.variants.edges.some((edge) => (edge.node.selectedOptions ?? []).some((opt) => /\bsemi[-\s]?stitched\b/i.test(opt.value))), [product.variants.edges]);
  const isAvailable = purchasableVariant?.node.availableForSale ?? false;
  const sku = purchasableVariant?.node.sku || (hasRequestedVariant ? undefined : product.variants.edges[0]?.node.sku);
  
  const includedBulletItems = useMemo(() => getWhatsIncludedItems(product.descriptionHtml || ''), [product.descriptionHtml]);

  const productSpecs = useMemo(
    () => extractProductSpecs(
      product.tags,
      product.productType,
      product.title,
      product.metadata?.includedComponents,
      // Specs must use catalog facts, not the SEO-enriched display introduction.
      product.descriptionHtml || product.description,
      getCatalogMaterial(product),
    ),
    [product.tags, product.productType, product.title, product.metadata, product.fabricMetafield, product.materialMetafield, product.descriptionHtml, product.description],
  );

  // Utsav-style short lead: first two sentences of the listing description.
  // The full description stays available in the Details tab below.
  const shortDescription = useMemo(() => {
    const raw = (product.description || '').trim();
    if (!raw) {
      return 'Review the product images and listed options for the exact color, materials, included pieces, and sizing. Contact LuxeMia before ordering if any detail is unclear.';
    }
    const sentences = raw.match(/[^.!?]+[.!?]+(\s|$)/g) || [raw];
    let lead = sentences.slice(0, 2).join(' ').trim();
    if (lead.length > 280) {
      lead = sentences[0].trim();
    }
    if (lead.length > 280) {
      lead = lead.slice(0, 277).replace(/[,;:\s]+\S*$/, '') + '.';
    }
    return lead;
  }, [product.description]);
  // Keep the existing native timing scope; broader blouse measurement guidance
  // must not change delivery estimates or duplicate service timing attributes.
  const requiresNativeTimingConfirmation = requiresNativeStitchingTimingConfirmation(
    product, purchasableVariant?.node.selectedOptions ?? [],
  ) || (isBanarasiSareeServiceProduct(product) && needsBlouseServiceConfirmation);
  const isUnstitchedDelivery = isUnstitchedDeliverySelection(
    product, purchasableVariant?.node.selectedOptions ?? [],
  );
  const listedSizeOptions = useMemo(() => getActualProductSizeValues(product.options).join(', ') || null, [product.options]);

  // A purchasable Custom size must be explicitly acknowledged before it is
  // carried into Shopify checkout. This preserves the shopper's selected
  // variant while making the measurement handoff visible to the customer and
  // fulfillment team; it does not claim that arbitrary design changes apply.
  const isCustomSizeSelected = useMemo(() =>
    Object.entries(selectedOptions).some(([optionName, value]) =>
      isProductSizeOptionName(optionName)
      && /\bcustom(?:\s*size)?\b/i.test(value.trim()),
    ),
  [selectedOptions]);
  const currentSelectionIsMadeToOrder = madeToOrderProduct || isCustomSizeSelected;
  const hasSelectedAlterations = requiresNativeTimingConfirmation
    || selectedServicesRequireProcessing(selectedAvailableServiceAddOnCodes)
    || currentSelectionIsMadeToOrder || selectedStitchingType === 'made-to-measure';
  // Shared social copy (Pinterest pins, WhatsApp, Facebook) may only repeat
  // fulfillment facts the storefront already shows for this exact selection.
  const pinFulfillment = resolvePinFulfillment({
    isReadyToShip: !isUnstitchedDelivery
      && !hasSelectedAlterations
      && !currentSelectionIsMadeToOrder
      && !product.tags?.includes('availability:Confirm before ordering'),
    isUnstitched: isUnstitchedDelivery,
    isCustomTailored: requiresNativeTimingConfirmation || hasSelectedAlterations || currentSelectionIsMadeToOrder,
  });
  const pinOccasion = occasionFromTags(product.tags);

  // Determine if the currently selected variant requires stitching size
  const needsStitchingSize = useMemo(() => {
    if (tailoringEnquiryOnly) return false;
    // The native matrix supplies standard sizes and the existing Custom Fit
    // acknowledgment. It does not promise neckline or other design changes.
    if (hasNativeFullStitching) return false;
    // Supplied readymade construction is not a request for custom tailoring,
    // even when color and size create several Shopify variants.
    if (isReadyMadeOnly) return false;
    // For stitchable products, check the Utsav-style selector
    if (isStitchable) {
      const selectedOption = STITCHING_TYPE_OPTIONS.find(o => o.id === selectedStitchingType);
      return selectedOption?.requiresMeasurement || false;
    }
    // A single fixed Shopify variant can describe its supplied construction
    // with values such as "Stitched" or "Fully Stitched". That wording is not
    // an offer of separate tailoring, size, or neckline choices. Explicit
    // tailoring tags are handled by the branch above; the fallback below is
    // only for catalogs that expose multiple selectable stitching variants.
    if (product.variants.edges.length <= 1) return false;
    // Standard and semi-stitched variant labels are complete catalog choices;
    // they must not trigger a second measurement selector. Only an explicit
    // tailoring choice (for example Custom Stitching) reaches this fallback.
    return Object.entries(selectedOptions).some(([key, val]) =>
      selectionRequiresSeparateMeasurements(key, val)
      || (!productHasNativeSizes && /\bmade[-\s]+to[-\s]+fit\b/i.test(val)),
    );
  }, [tailoringEnquiryOnly, hasNativeFullStitching, productHasNativeSizes, selectedOptions, selectedStitchingType, isStitchable, isReadyMadeOnly, product.variants.edges.length]);

  // Whether blouse neckline selector should show
  const showNeckline = useMemo(() => {
    // Native fit choices on a supplied stitched lehenga do not promise a redesign.
    if (hasFixedStitchedLehenga) return false;
    // Preserve existing native-fit and explicit tailoring design controls.
    // A native measurement-based variant alone does not promise a neckline redesign.
    if ((productHasNativeSizes || isStitchable) && isBlouseProductType(product.productType, product.tags) && needsStitchingSize) {
      return true;
    }
    // Show for salwar/suit products when Made to Measure is selected
    if (
      !isBlouseProductType(product.productType, product.tags) &&
      selectedStitchingType === 'made-to-measure' &&
      showBottomStyleOption
    ) {
      return true;
    }
    return false;
  }, [hasFixedStitchedLehenga, productHasNativeSizes, isStitchable, product.productType, product.tags, needsStitchingSize, selectedStitchingType, showBottomStyleOption]);

  // Whether sleeve style selector should show (only for Made to Measure)
  const showSleeveStyle = useMemo(() => {
    return isStitchable && selectedStitchingType === 'made-to-measure';
  }, [isStitchable, selectedStitchingType]);

  // Shopify's native letter and numeric size variants are the purchase source
  // of truth. Never ask for a second "Stitching Size" when either is present.
  const showStitchingSizeSelector = useMemo(() => {
    if (productHasNativeSizes) return false;
    if (isMenswear) return true;
    return needsStitchingSize;
  }, [needsStitchingSize, productHasNativeSizes, isMenswear]);

  // Only existing measurement-based selections expose this optional request.
  // Service-only measurements stay on that removable service line, not the garment.
  const nativeMeasurementRequest = !tailoringEnquiryOnly && Boolean(isCustomSizeSelected || customizableProduct || madeToOrderProduct
    || (needsStitchingSize && !productHasNativeSizes) || (isMenswear && !productHasNativeSizes)
    || Object.entries(selectedOptions).some(([name, value]) =>
      (isProductSizeOptionName(name) || /^(?:blouse|alteration|stitching|tailoring)$/i.test(name.trim()))
      && /\b(?:custom|made[-\s]+to[-\s]+(?:measure|fit))\b/i.test(value)));
  const measurementServiceCodes = selectedAvailableServiceAddOnCodes.filter(code =>
    (code === 'blouse-stitching' && needsBlouseServiceConfirmation)
    || (code === 'garment-alteration' && isMensSharedStockActive(rawProduct)));
  const measurementEligible = nativeMeasurementRequest || measurementServiceCodes.length > 0;
  const measurementContext = JSON.stringify([product.id, metaToken, purchasableVariant?.node.id, selectedOptions,
    selectedStitchingType, selectedAvailableServiceAddOnCodes, selectedNeckline, selectedBottomStyle, selectedSleeveStyle, requestedCustomColor]);
  const [measurementState, setMeasurementState] = useState<{ context: string; draft: MeasurementDraft }>(
    () => ({ context: measurementContext, draft: emptyMeasurementDraft() }));
  const [measurementValidation, setMeasurementValidation] = useState<string | undefined>();
  const measurementDraft = measurementState.context === measurementContext
    ? measurementState.draft : emptyMeasurementDraft();
  useEffect(() => {
    setMeasurementState({ context: measurementContext, draft: emptyMeasurementDraft() });
    setMeasurementValidation(undefined);
    setStitchingSize(null);
    setBlouseServiceConfirmed(false);
    setCustomSizeConfirmed(false);
  }, [measurementContext]);
  const measurementNow = measurementEligible && measurementDraft.choice === 'now';

  // Whether to show the Customize header (all stitchable products + menswear)
  const showCustomizeHeader = isStitchable || isMenswear;
  const utsavTailoringAttributes = useMemo(
    () => (isUtsavBridal ? buildUtsavTailoringAttributes(utsavTailoring, isCustomSizeSelected) : []),
    [isUtsavBridal, utsavTailoring, isCustomSizeSelected],
  );

  const handleOptionSelect = (optionName: string, value: string) => {
    const resolvedVariant = resolveAvailableVariantForOption(
      variantNodes,
      selectedOptions,
      optionName,
      value,
    );
    if (!resolvedVariant) {
      toast.error(`${value} is currently unavailable`);
      return;
    }

    const nextSelectedOptions = metaToken
      ? { ...selectedOptions, [optionName]: value }
      : { ...selectedOptions, ...selectedOptionsFromVariant(resolvedVariant) };
    setSelectedOptions(nextSelectedOptions);
    setStitchingSize(null);
    setShowSizeValidation(false);

    const currentCustomSize = Object.entries(selectedOptions).some(([name, selectedValue]) =>
      isProductSizeOptionName(name)
      && /\bcustom(?:\s*size)?\b/i.test(selectedValue.trim()),
    );
    const nextCustomSize = Object.entries(nextSelectedOptions).some(([name, selectedValue]) =>
      isProductSizeOptionName(name)
      && /\bcustom(?:\s*size)?\b/i.test(selectedValue.trim()),
    );
    if (!nextCustomSize) {
      setCustomSizeConfirmed(true);
    } else if (!currentCustomSize) {
      setCustomSizeConfirmed(false);
    }

    const isTailoringOption = !isProductSizeOptionName(optionName)
      && (optionName.toLowerCase().includes('stitch') || optionName.toLowerCase().includes('tailor'));
    if (isTailoringOption) {
      const requiresSeparateMeasurements = selectionRequiresSeparateMeasurements(optionName, value)
        && !productHasNativeSizes;
      setShowSizeValidation(requiresSeparateMeasurements);
      if (!requiresSeparateMeasurements) setStitchingSize(null);
    }
  };

  const handleStitchingTypeSelect = (typeId: string) => {
    setSelectedStitchingType(typeId);
    const option = STITCHING_TYPE_OPTIONS.find(o => o.id === typeId);
    if (option?.requiresMeasurement) {
      setShowSizeValidation(true);
    } else {
      // No separate measurement handoff is required for this choice.
      setShowSizeValidation(false);
    }
    // A changed tailoring choice needs a fresh measurement acknowledgment.
    setStitchingSize(null);
  };

  const handleAddToCart = async () => {
    if (typeof isPreviewJewelryListing !== 'undefined' && isPreviewJewelryListing && typeof handlePreviewJewelryOrder === 'function') {
      handlePreviewJewelryOrder();
      return;
    }
    if (typeof isPreviewCatalogListing !== 'undefined' && isPreviewCatalogListing && typeof handlePreviewBridalOrder === 'function') {
      handlePreviewBridalOrder();
      return;
    }
    if (selectionRequiresEnquiry) {
      toast.error(TAILORING_ENQUIRY_NOTICE);
      return;
    }
    if (isMensSharedStockActive(rawProduct) && selectedServiceAddOnCodes.includes('garment-alteration')) {
      const alteration = serviceVariants.get('garment-alteration');
      if (!alteration || alteration.id !== ALTERATION_SERVICE_ID || alteration.requiresComponents !== false
        || alteration.price.currencyCode !== basePrice.currencyCode || Number(alteration.price.amount) !== 10) {
        toast.error('The $10 alteration service could not be verified. Please retry before adding this selection.');
        return;
      }
    }
    if (measurementNow && metaToken) {
      toast.error('Provide measurements after ordering for this shopping-link checkout, or open the product directly to provide them now.');
      return;
    }
    if (measurementEligible) {
      const error = measurementError(measurementDraft);
      if (error) { setMeasurementValidation(error); toast.error(error); return; }
    }
    if (!purchasableVariant) {
      toast.error('Please select all options');
      return;
    }
    if (purchasableVariant.node.availableForSale === false) {
      toast.error('This variant is currently unavailable.');
      return;
    }

    if (!isBlouseServiceSelectionConfirmed(product, selectedAvailableServiceAddOnCodes, blouseServiceConfirmed)) {
      if (typeof blouseConfirmationRef !== 'undefined') blouseConfirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast.error('Confirm the blouse measurement and fit requirements before adding to bag');
      return;
    }

    if (customizableProduct && !requestedCustomColor.trim()) {
      toast.error('Enter your requested custom color');
      return;
    }

    if (isCustomSizeSelected && !customSizeConfirmed) {
      if (typeof customSizeConfirmationRef !== 'undefined') customSizeConfirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast.error('Confirm the custom-size measurement requirement');
      return;
    }

    // For stitchable products, require stitching type
    if (isStitchable && !selectedStitchingType) {
      toast.error('Please select a stitching type');
      return;
    }

    // Confirm the after-order handoff only when no native fit choice exists.
    if (needsStitchingSize && !productHasNativeSizes && !stitchingSize && !measurementNow) {
      setShowSizeValidation(true);
      toast.error('Please confirm the measurement handoff');
      return;
    }

    // Never replace a missing native menswear size with an invented size grid.
    if (isMenswear && !stitchingSize && !productHasNativeSizes && !measurementNow) {
      setShowSizeValidation(true);
      toast.error('Please confirm the measurement handoff');
      return;
    }

    if (metaToken && (!metaRequestedLine || !metaContentId)) { toast.error('Your shopping session expired. Return to your Meta shopping link before continuing.'); return; }
    setIsAdding(true);
    const metaItems: CartItem[] = [];
    const addConfiguredItem = (item: CartItem) => { if (metaToken) metaItems.push(item); else addItem(item); };

    const blouseConfirmationAttributes = blouseServiceConfirmationAttributes(
      product, selectedAvailableServiceAddOnCodes, blouseServiceConfirmed,
    ).map(attribute => measurementNow && attribute.key === 'Blouse Measurements'
      ? { ...attribute, value: 'Customer supplied measurements for review; confirm before stitching' } : attribute);
    const configurationReference = measurementNow || selectedAvailableServiceAddOnCodes.length > 0
      ? crypto.randomUUID() : null;
    // Optional blouse-service confirmations belong to the removable service,
    // for both NOW and LATER. Keep genuine native tailoring on the garment.
    const customAttributes: Array<{ key: string; value: string }> = nativeMeasurementRequest
      ? [...blouseConfirmationAttributes] : [];
    if (configurationReference) customAttributes.push({ key: 'Configuration reference', value: configurationReference });
    if (isBanarasiSareeServiceProduct(product) && selectedAvailableServiceAddOnCodes.length > 0) {
      customAttributes.push({
        key: 'Selected Saree Services',
        value: selectedAvailableServiceAddOnCodes.map(code => SERVICE_ADD_ONS[code].label).join('; '),
      });
    }
    if (requiresNativeTimingConfirmation) {
      customAttributes.push(
        { key: 'Tailoring', value: 'Alterations / finishing requested' },
        { key: 'Timing Confirmation', value: alterationShippingTimingNotice() },
      );
    }
    if (customizableProduct) {
      customAttributes.push(
        { key: 'Fit Request', value: 'Confirmation required' },
        { key: 'Requested Custom Color', value: `${requestedCustomColor.trim()} — pending LuxeMia confirmation` },
        { key: 'Measurements', value: 'Required after order' },
        ...(requiresNativeTimingConfirmation ? [] : [{ key: 'Timing Estimate', value: alterationShippingTimingNotice() }]),
      );
    }
    if (madeToOrderProduct && !customizableProduct) {
      customAttributes.push(
        { key: 'Fit Request', value: 'Confirmation required' },
        { key: 'Measurements', value: 'Required after order' },
        ...(requiresNativeTimingConfirmation ? [] : [{ key: 'Timing Estimate', value: alterationShippingTimingNotice() }]),
      );
    }
    if (isCustomSizeSelected) {
      customAttributes.push(
        { key: 'Custom Size', value: 'Measurements must be confirmed before alterations' },
        { key: 'Measurement Confirmation', value: 'Customer acknowledged before checkout' },
      );
    }
    if (isCustomSizeSelected && !madeToOrderProduct && !requiresNativeTimingConfirmation) {
      customAttributes.push({
        key: 'Timing Estimate',
        value: alterationShippingTimingNotice(),
      });
    }
    if (isStitchable && selectedStitchingType) {
      const stitchingOption = STITCHING_TYPE_OPTIONS.find(o => o.id === selectedStitchingType);
      customAttributes.push({ key: 'Stitching Type', value: stitchingOption?.label || selectedStitchingType });
      if (stitchingOption?.requiresQuote) {
        customAttributes.push({ key: 'Tailoring Confirmation', value: 'Listing-specific availability, measurements, timing, and charge require LuxeMia confirmation' });
      }
    }
    if ((needsStitchingSize || isMenswear) && !productHasNativeSizes && stitchingSize) {
      customAttributes.push({ key: 'Measurement Handoff', value: stitchingSize });
    }
    if (showNeckline) {
      customAttributes.push({ key: 'Blouse Neckline', value: selectedNeckline });
    }
    if (showBottomStyleOption && selectedBottomStyle) {
      customAttributes.push({ key: 'Bottom Style', value: selectedBottomStyle });
    }
    if (showSleeveStyle && selectedSleeveStyle) {
      customAttributes.push({ key: 'Sleeve Style', value: selectedSleeveStyle });
    }
    if (!hasNativeFullStitching && customAlteration.trim()) {
      customAttributes.push({ key: 'Custom Alteration Instructions', value: customAlteration.trim() });
    }
    if (typeof utsavTailoringAttributes !== 'undefined' && Array.isArray(utsavTailoringAttributes) && utsavTailoringAttributes.length > 0) {
      customAttributes.push(...utsavTailoringAttributes);
    }

    if (nativeMeasurementRequest) {
      if (measurementNow) {
        for (let i = customAttributes.length - 1; i >= 0; i--) {
          if (['Measurements', 'Measurement Handoff'].includes(customAttributes[i].key)) customAttributes.splice(i, 1);
        }
      }
      customAttributes.push(...measurementAttributes(measurementDraft));
    }
    addConfiguredItem({
      product: { node: product },
      variantId: purchasableVariant.node.id,
      variantTitle: purchasableVariant.node.title,
      price: purchasableVariant.node.price,
      quantity,
      selectedOptions: purchasableVariant.node.selectedOptions,
      customAttributes: customAttributes.length > 0 ? customAttributes : undefined,
    });

    if (serviceAddOnProduct) {
      for (const code of selectedAvailableServiceAddOnCodes) {
        const serviceVariant = serviceVariants.get(code);
        if (!serviceVariant) continue;
        addConfiguredItem({
          product: { node: serviceAddOnProduct },
          serviceAddOnCode: code,
          variantId: serviceVariant.id,
          variantTitle: serviceVariant.title,
          price: serviceVariant.price,
          quantity,
          selectedOptions: serviceVariant.selectedOptions,
          customAttributes: [
            { key: 'Applies To', value: product.title },
            { key: 'Applies To Handle', value: product.handle },
            ...(configurationReference ? [{ key: 'Configuration reference', value: configurationReference }] : []),
            ...(measurementServiceCodes.includes(code) ? measurementAttributes(measurementDraft) : []),
            ...(selectedServicesRequireProcessing([code])
              ? [{ key: 'Timing Estimate', value: alterationShippingTimingNotice() }]
              : []),
            { key: 'Selected Service', value: SERVICE_ADD_ONS[code].label },
            ...(code === 'blouse-stitching' ? blouseConfirmationAttributes : []),
          ],
        });
      }
    }

    if (metaToken && metaContentId) {
      try { window.location.assign(saveMetaConfiguration(metaToken, metaContentId, product.handle, metaItems)); }
      catch (error) { toast.error(error instanceof Error ? error.message : 'Could not save your product options.'); }
      setIsAdding(false);
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
    setIsAdding(false);
    openCart();
  };

  const formatPrice = (amount: string, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(parseFloat(amount));
  };

  // Preview jewelry is not purchasable through Shopify checkout (its IDs
  // are luxemia-preview GIDs), so ordering goes to WhatsApp concierge —
  // but jewelry has no size/fit selection, so the message carries no size
  // line and the confirmation makes no bridal-order claim.
  const handlePreviewJewelryOrder = () => {
    if (!purchasableVariant || purchasableVariant.node.availableForSale === false) {
      toast.error('This piece is currently unavailable to order.');
      return;
    }
    const priceLabel = formatPrice(purchasableVariant.node.price.amount, purchasableVariant.node.price.currencyCode);
    const detailLines = [
      `Hi LuxeMia, I would like to order ${product.title} (${priceLabel}, Qty ${quantity}).`,
      `Product Link: https://luxemia.shop/product/${product.handle}`,
    ];
    window.open(
      `https://wa.me/12153419990?text=${encodeURIComponent(detailLines.join('\n'))}`,
      '_blank',
      'noopener,noreferrer',
    );
    toast.success('Opened jewelry order summary', {
      description: `${product.title} — ${priceLabel}`,
    });
  };

  const handlePreviewBridalOrder = () => {
    if (!purchasableVariant || purchasableVariant.node.availableForSale === false) {
      toast.error('This variant is currently unavailable.');
      return;
    }
    if (isCustomSizeSelected && !customSizeConfirmed) {
      customSizeConfirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast.error('Confirm the custom-size measurement requirement');
      return;
    }
    const sizeLabel = selectedOptions.Size || purchasableVariant.node.title;
    const priceLabel = formatPrice(purchasableVariant.node.price.amount, purchasableVariant.node.price.currencyCode);
    const detailLines = [
      `Hi LuxeMia, I would like to order ${product.title} (${priceLabel}, Qty ${quantity}).`,
      `Selected Size: ${sizeLabel}${purchasableVariant.node.sku ? ` (SKU ${purchasableVariant.node.sku})` : ''}`,
      ...utsavTailoringAttributes.map((attr) => `${attr.key}: ${attr.value}`),
      ...(measurementNow
        ? measurementAttributes(measurementDraft).map((attr) => `${attr.key}: ${attr.value}`)
        : []),
      `Product Link: https://luxemia.shop/product/${product.handle}`,
    ];
    window.open(
      `https://wa.me/12153419990?text=${encodeURIComponent(detailLines.join('\n'))}`,
      '_blank',
      'noopener,noreferrer',
    );
    toast.success('Opened custom bridal order summary', {
      description: `${product.title} — Size ${sizeLabel} (${priceLabel})`,
    });
  };

  const handleWishlistToggle = () => {
    toggleWishlistItem({ node: product });
    toast.success(isWishlisted ? 'Removed from wishlist' : 'Added to wishlist', {
      description: product.title,
    });
  };

  const copyWelcomeCode = async () => {
    try {
      await navigator.clipboard.writeText(WELCOME_OFFER.code);
      toast.success(`Copied ${WELCOME_OFFER.code}`, {
        description: 'Enter it at checkout for 10% off your first order.',
      });
    } catch {
      toast.success(`${WELCOME_OFFER.code} — enter at checkout`, {
        description: 'One use per customer. U.S. orders at $150+ after discounts may qualify for free shipping; checkout confirms eligibility.',
      });
    }
  };

  const canStickyDirectAdd = Boolean(
    purchasableVariant
      && isAvailable
      && !isPreviewJewelryListing
      && !selectionRequiresEnquiry
      && !metaToken
      && !customizableProduct
      && !isCustomSizeSelected
      && !measurementEligible
      && !needsBlouseServiceConfirmation
      && !isStitchable
      && !(needsStitchingSize && !productHasNativeSizes)
      && !(isMenswear && !productHasNativeSizes)
      && !(isMensSharedStockActive(rawProduct) && selectedServiceAddOnCodes.includes('garment-alteration')),
  );

  const selectedOptionSummary = useMemo(() => {
    const entries = Object.entries(selectedOptions).filter(
      ([name, value]) => Boolean(value) && name.toLowerCase() !== 'title' && value.toLowerCase() !== 'default title',
    );
    return entries.map(([name, value]) => `${name}: ${value}`).join(' · ');
  }, [selectedOptions]);

  const handleAddToCartRef = useRef(handleAddToCart);
  handleAddToCartRef.current = handleAddToCart;

  useEffect(() => {
    if (!onStickyPurchaseStateChange) return;
    if (invalidExplicitVariant) {
      onStickyPurchaseStateChange(null);
      return;
    }
    onStickyPurchaseStateChange({
      priceAmount: currentPrice.amount,
      compareAtAmount: currentReferencePrice?.amount ?? null,
      selectedLabel: selectedOptionSummary,
      imageUrl: purchasableVariant?.node.image?.url ?? product.images.edges[0]?.node.url ?? null,
      isAvailable,
      canDirectAdd: canStickyDirectAdd,
      isAdding,
      onDirectAdd: () => {
        void handleAddToCartRef.current();
      },
    });
    return () => onStickyPurchaseStateChange(null);
  }, [
    onStickyPurchaseStateChange,
    currentPrice.amount,
    currentReferencePrice?.amount,
    selectedOptionSummary,
    purchasableVariant?.node.image?.url,
    product.images,
    isAvailable,
    canStickyDirectAdd,
    isAdding,
    invalidExplicitVariant,
  ]);

  if (invalidExplicitVariant) {
    return (
      <div id="product-purchase" className="scroll-mt-24 lg:scroll-mt-32 space-y-5">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif leading-tight">{product.title}</h1>
        <p role="alert" className="text-sm text-muted-foreground">
          This variant link does not match a current option. No different size, price, or availability has been substituted.
        </p>
        <Link className="inline-flex underline" to={`/product/${product.handle}`}>
          View Product Options
        </Link>
      </div>
    );
  }

  return (
    <div id="product-purchase" className="scroll-mt-24 lg:scroll-mt-32 space-y-5">
      {/* Vendor & Style No — compact single header row */}
      {(product.vendor || sku) && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {product.vendor && (
            <p className="text-xs tracking-luxury uppercase text-link font-medium">
              {product.vendor}
            </p>
          )}
          {sku && (
            <p className="text-xs tracking-wider text-muted-foreground font-mono">
              Style No: {sku}
            </p>
          )}
        </div>
      )}

      {/* Title */}
      {metaToken && metaContext && <div className="border rounded p-3 text-sm"><p>Review or re-enter all options for this item; saving replaces its previous configuration. Then use Add to Bag to return to your complete Meta selection. Your other products and discount code stay saved; your regular bag is unchanged.</p><Link className="underline" to={metaReturnPath(metaToken)}>Return to my Meta selection without changing this item</Link></div>}
      <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif leading-tight">{product.title}</h1>

      <section aria-label="Garment details" className="space-y-3">
        <p className="text-sm leading-relaxed text-muted-foreground">{shortDescription}</p>
        {includedBulletItems.length > 0 && (
          <section aria-labelledby="whats-included-heading" className="rounded-sm bg-secondary/30 p-3.5 text-sm">
            <h2 id="whats-included-heading" className="font-semibold">What's included</h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
              {includedBulletItems.map(item => <li key={item}>{item}</li>)}
            </ul>
          </section>
        )}
        {(productSpecs.fabric || (!includedBulletItems.length && productSpecs.includedPieces) || productSpecs.work) && (
          <dl className="grid gap-2 rounded-sm bg-secondary/30 p-3.5 text-sm sm:grid-cols-2">
            {productSpecs.fabric && <div><dt className="font-medium">Fabric</dt><dd className="text-muted-foreground">{productSpecs.fabric}</dd></div>}
            {!includedBulletItems.length && productSpecs.includedPieces && <div><dt className="font-medium">Included pieces</dt><dd className="text-muted-foreground">{productSpecs.includedPieces}</dd></div>}
            {productSpecs.work && <div className="sm:col-span-2"><dt className="font-medium">Work &amp; embellishment</dt><dd className="text-muted-foreground">{productSpecs.work}</dd></div>}
          </dl>
        )}
      </section>

      {/* Price */}
      <div className="space-y-1">
        <div className="flex items-baseline gap-3">
          <p className="text-2xl font-medium text-foreground">
            {formatPrice(currentPrice.amount, currentPrice.currencyCode)}
          </p>
          {currentReferencePrice && (
            <p className="text-base sm:text-lg text-muted-foreground line-through">
              {formatPrice(
                currentReferencePrice.amount,
                currentReferencePrice.currencyCode
              )}
            </p>
          )}
        </div>
        {currentReferencePrice && (
          <p className="text-xs sm:text-sm text-link font-medium">
            {Math.round((1 - parseFloat(currentPrice.amount) /
              parseFloat(currentReferencePrice.amount)) * 100)}% off — You save {formatPrice(
              (parseFloat(currentReferencePrice.amount) - parseFloat(currentPrice.amount)).toFixed(2),
              currentPrice.currencyCode
            )}
          </p>
        )}
      </div>

      <section aria-label="Product at a glance" className="space-y-1.5 rounded-sm border border-border/60 bg-card/50 p-3.5 text-xs leading-relaxed">
        {(product.metadata?.includedComponents?.length || includedBulletItems.length > 0) ? (
          <p><strong>Includes:</strong> {product.metadata?.includedComponents?.length ? product.metadata.includedComponents.join(', ') : includedBulletItems.join(', ')}</p>
        ) : null}
        {Object.entries(selectedOptions).filter(([name, value]) => isProductSizeOptionName(name) && value && value !== 'Default Title').map(([name, value]) => (
          <p key={name}><strong>Fit ({name}):</strong> {value}</p>
        ))}
        <p>Inspected before dispatch · Coverage for shipping damage or defects · Up to $20 local alteration credit for eligible custom-stitched blouses and suit tops · U.S. support in Philadelphia. <Link to="/returns" className="text-link underline">See terms</Link>.</p>
      </section>

      {WELCOME_OFFER.enabled && (
        <div className="flex flex-wrap items-center gap-2 gap-y-1">
          <button
            type="button"
            onClick={copyWelcomeCode}
            className="inline-flex items-center gap-1.5 rounded-sm border border-background bg-background px-3 py-1.5 text-[11px] font-medium transition-colors hover:bg-muted text-foreground"
          >
            <Copy className="h-3 w-3 shrink-0" />
            First order: {WELCOME_OFFER.code} → {WELCOME_OFFER.discountPercent} percent off at checkout
          </button>
          <p className="text-[10px] text-muted-foreground leading-none">
            One use per customer · entered at checkout · U.S. orders at $150+ after discounts may qualify for free shipping; checkout confirms eligibility
          </p>
        </div>
      )}

      {/* ─── Essential Purchase Controls (kept directly under price) ─── */}
      <div id="product-options" className="scroll-mt-24 space-y-4">
        {/* ─── More Colors (same design, other color listings) ─── */}
        {colorways.swatches.length > 1 && (
          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm font-medium uppercase tracking-wide text-muted-foreground">
              More Colors
            </span>
            <div className="flex items-center gap-2">
              {colorways.swatches.map((swatch) => {
                const isCurrent = colorways.current?.handle === swatch.handle;
                const circle = (
                  <span
                    aria-hidden="true"
                    className={`block h-7 w-7 rounded-full border border-black/10 shadow-sm transition-transform duration-200 ${
                      isCurrent ? 'ring-2 ring-foreground ring-offset-2' : 'group-hover/link:scale-110'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
                return isCurrent ? (
                  <span key={swatch.handle} title={`${swatch.color} — current selection`}>
                    {circle}
                  </span>
                ) : (
                  <Link
                    key={swatch.handle}
                    to={`/product/${swatch.handle}`}
                    className="group/link"
                    title={`View ${swatch.color}`}
                    aria-label={`View ${swatch.color} colorway`}
                  >
                    {circle}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── Product Options (Color, Size from Shopify) ─── */}
        <div className="space-y-4">
          {product.options
            .filter((option) => shouldRenderShopifyProductOption(option, {
              isCustomizable: Boolean(customizableProduct),
              isStitchable,
            }))
            .flatMap(getProductOptionDisplayGroups)
            .map((option) => (
            <div key={`${option.name}:${option.kind}`} className={option.kind === 'tailoring-request' ? 'space-y-2.5 rounded-sm border border-primary/30 bg-primary/5 p-3.5' : 'space-y-2'}>
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs sm:text-sm font-medium uppercase tracking-wide">
                  {option.label}
                  {option.values.includes(selectedOptions[option.name]) && (
                    <span className="font-normal text-muted-foreground ml-2">
                      — {selectedOptions[option.name]}
                    </span>
                  )}
                </label>
                {option.kind === 'size' && (
                  <SizeGuideModal category={product.productType} />
                )}
              </div>
              {option.kind === 'tailoring-request' && <p className="text-xs sm:text-sm text-muted-foreground">A tailoring request is not an additional supplied garment size.</p>}
              <div className="flex flex-wrap gap-2">
                {option.values.map((value) => {
                  const optionValueAvailable = isVariantOptionValueAvailable(
                    variantNodes,
                    option.name,
                    value,
                  );
                  const priceDelta = optionValuePriceDeltas.get(`${option.name}::${value}`);
                  const deltaLabel = priceDelta
                    ? ` +$${priceDelta % 1 === 0 ? priceDelta : priceDelta.toFixed(2)}`
                    : '';
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => handleOptionSelect(option.name, value)}
                      disabled={!optionValueAvailable}
                      aria-label={`${value}${deltaLabel}${optionValueAvailable ? '' : ' — unavailable'}`}
                      className={`px-3.5 py-2 min-h-10 text-sm border rounded-sm transition-all duration-200 ${
                        selectedOptions[option.name] === value
                          ? 'border-foreground bg-foreground text-background'
                          : optionValueAvailable
                          ? 'border-border hover:border-foreground/50'
                          : 'cursor-not-allowed border-border text-muted-foreground opacity-45'
                      }`}
                    >
                      {value}
                      {deltaLabel && (
                        <span className="ml-1.5 text-xs opacity-75">{deltaLabel}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              {option.kind === 'size' && isCustomSizeSelected && (
                <button type="button" onClick={() => setHowToMeasureOpen(true)} className="text-xs font-medium text-link underline underline-offset-4">How to Measure</button>
              )}
            {option.kind === 'size' && option.values.some((value) => !isVariantOptionValueAvailable(variantNodes, option.name, value)) && (<p className="text-xs text-muted-foreground">Need size 44+? Select Custom Tailored (MTM) above — includes 2&quot; seam allowance + $20 fit credit.</p>)}
            </div>
          ))}
        </div>

        {/* ─── Utsav-Style Bridal Sizing & Custom Tailoring Studio ─── */}
        {isUtsavBridal && (
          <UtsavBridalTailoringPanel
            selectedSize={selectedOptions.Size || purchasableVariant?.node.title || '38'}
            isCustomFit={isCustomSizeSelected}
            value={utsavTailoring}
            onChange={setUtsavTailoring}
            onSelectSize={(size) => handleOptionSelect('Size', size)}
          />
        )}

        {/* ─── Stitching Type Selector (for stitchable products) ─── */}
        {isStitchable && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Scissors className="h-4 w-4 text-primary" />
                <label className="text-sm font-medium uppercase tracking-wide">
                  Stitching Type
                </label>
              </div>
              <button
                onClick={() => setShowStitchingInfo(showStitchingInfo ? null : 'main')}
                className="text-xs font-medium text-link hover:text-link/80 underline underline-offset-4"
              >
                What's this?
              </button>
            </div>

            {showStitchingInfo && (
              <div className="bg-secondary/50 border border-border rounded-sm p-4 text-sm text-muted-foreground space-y-3">
                <p><strong className="text-foreground">Standard Fit:</strong> Select a size offered on this listing; contact LuxeMia if you need help confirming fit or local alteration options.</p>
                <p><strong className="text-foreground">Ready to Wear:</strong> A listing-specific request that requires LuxeMia to confirm the stated size, availability, timing, and any charge.</p>
                <p><strong className="text-foreground">Made to Measure (UDesign):</strong> The design choices, measurements, timing, and charge require LuxeMia confirmation before alterations.</p>
              </div>
            )}

            <div className="space-y-2.5">
              {STITCHING_TYPE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    handleStitchingTypeSelect(option.id);
                  }}
                  className={`w-full text-left p-3.5 border rounded-sm transition-all duration-200 ${
                    selectedStitchingType === option.id
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border hover:border-foreground/30'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-medium ${
                        selectedStitchingType === option.id ? 'text-link' : 'text-foreground'
                      }`}>
                        {option.label}
                      </span>
                      {option.id === 'semi-stitched' && (
                        <span className="text-[10px] font-medium uppercase tracking-wider bg-primary/20 text-link px-2 py-0.5 rounded">Popular</span>
                      )}
                      {option.id === 'made-to-measure' && (
                        <span className="text-[10px] font-medium uppercase tracking-wider bg-[#D4AF37]/15 text-[#D4AF37] px-2 py-0.5 rounded">UDesign</span>
                      )}
                    </div>
                    <span className={`text-xs sm:text-sm font-medium ${
                      option.requiresQuote
                        ? 'text-foreground'
                        : 'text-green-600 dark:text-green-400'
                    }`}>
                      {option.requiresQuote ? 'Confirmation required' : 'Included'}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {option.description}
                  </p>
                </button>
              ))}
            </div>

            {selectedStitchingType === 'made-to-measure' && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-sm">
                <Info className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">
                  After checkout, LuxeMia will use the order contact details to confirm whether tailoring is available, the exact measurements, timing, and any charge before alterations. Contact LuxeMia before ordering for a fixed event date.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── Menswear Size Selector ─── */}
        {isMenswear && !productHasNativeSizes && !measurementNow && (
          <StitchingSizeSelector
            selectedSize={stitchingSize}
            onSizeChange={setStitchingSize}
            showValidation={showSizeValidation}
          />
        )}

        {customizableProduct && (
          <section className="space-y-4 rounded-sm border border-primary/30 bg-primary/5 p-4" aria-labelledby="made-to-order-heading">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-link">Fit and color requests require confirmation</p>
              <h2 id="made-to-order-heading" className="mt-1 font-serif text-xl sm:text-2xl">Custom color and measurements</h2>
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-xs sm:text-sm leading-relaxed text-muted-foreground">
              <li>Request a color only if LuxeMia confirms availability in writing; a custom color is not guaranteed.</li>
              <li>The listed item may be altered to confirmed measurements; the supplied construction remains as described.</li>
              <li>Other design changes are not included unless LuxeMia confirms them in writing.</li>
            </ul>
            <p className="text-xs sm:text-sm text-foreground">
              Before ordering for a fixed event date, send the product link, requested color, event date, and country to LuxeMia for confirmation.
            </p>
            <div className="space-y-2">
              <label htmlFor="requested-custom-color" className="text-sm font-medium">Requested color</label>
              <input
                id="requested-custom-color"
                value={requestedCustomColor}
                onChange={(event) => setRequestedCustomColor(event.target.value)}
                placeholder="For example: emerald green"
                className="w-full rounded-sm border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary"
              />
              <p className="text-xs text-muted-foreground">Your request is subject to fabric availability and is not final until LuxeMia confirms it.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  const message = encodeURIComponent(`Hi LuxeMia, I would like to confirm a custom color and measurements for ${product.title} (${window.location.href}). My requested color is: `);
                  window.open(`https://wa.me/12153419990?text=${message}`, '_blank', 'noopener,noreferrer');
                }}
                className="inline-flex items-center gap-2 rounded-sm bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <MessageCircle className="h-4 w-4" /> Confirm custom details
              </button>
              <Link to="/contact" className="inline-flex items-center rounded-sm border border-border px-4 py-2.5 text-sm font-medium hover:border-primary">
                Contact options
              </Link>
            </div>
          </section>
        )}

        {tailoringEnquiryOnly && (
          <section className="space-y-3 rounded-sm border border-primary/30 bg-primary/5 p-4" aria-labelledby="tailoring-enquiry-heading">
            <h3 id="tailoring-enquiry-heading" className="font-serif text-xl">Garment alteration / custom size enquiry</h3>
            <p className="text-sm text-muted-foreground">{TAILORING_ENQUIRY_NOTICE}</p>
            <p className="text-sm">The garment with listed catalog size label 32 can be purchased without a tailoring request. This label is not a supplier-verified measurement, inches or a US size. No additional garment sizes, measurements or alteration allowance are confirmed here.</p>
            <Link to={TAILORING_ENQUIRY_CONTACT_PATH} className="inline-flex rounded-sm border border-link/40 px-4 py-2 text-sm font-medium text-link hover:bg-link/5">Request written tailoring confirmation</Link>
            {selectionRequiresEnquiry && <p role="status" className="text-sm font-medium">Quote required — this request cannot be added to bag.</p>}
          </section>
        )}

        {availableServiceAddOnCodes.length > 0 && (
          <details
            open={selectedAvailableServiceAddOnCodes.length > 0 || undefined}
            className="group rounded-sm border border-primary/25 bg-primary/5 p-3"
            aria-labelledby="listing-service-add-ons-heading"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-link">
                  {isSareeListing ? 'Optional saree finishing' : 'Optional services'}
                </span>
                <h3 id="listing-service-add-ons-heading" className="font-serif text-base sm:text-lg leading-snug">
                  {isSareeListing ? 'Finish your saree' : 'Optional finishing & tailoring'}
                </h3>
              </div>
              <span className="shrink-0 text-xs font-medium text-link hover:text-link/80 underline underline-offset-4">
                {selectedAvailableServiceAddOnCodes.length > 0
                  ? `+${formatPrice(selectedServiceAddOnCharge.toFixed(2), basePrice.currencyCode)}`
                  : 'View options'}
              </span>
            </summary>
            <div className="mt-3 space-y-2.5">
              <p className="text-xs leading-relaxed text-muted-foreground">
                {isSareeListing
                  ? 'Choose from the finishing and accessory options shown for this saree before adding it to bag. The selected options are included with this saree order.'
                  : 'Only services supported by this product’s stated construction are shown and included with this garment order.'}
              </p>
              <div className="space-y-2">
                {availableServiceAddOnCodes.map((code) => {
                  const service = SERVICE_ADD_ONS[code];
                  const selected = selectedAvailableServiceAddOnCodes.includes(code);
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        if (code === 'blouse-stitching') setBlouseServiceConfirmed(false);
                        setStitchingSize(null);
                        setShowSizeValidation(false);
                        setSelectedServiceAddOnCodes((current) =>
                          current.includes(code)
                            ? current.filter((currentCode) => currentCode !== code)
                            : [...current, code],
                        );
                      }}
                      className={`flex w-full items-start justify-between gap-3 rounded-sm border p-3 text-left transition-colors ${
                        selected ? 'border-primary bg-background ring-1 ring-primary' : 'border-border bg-background hover:border-primary/60'
                      }`}
                    >
                      <span className="flex items-start gap-2.5">
                        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/50'
                        }`}>
                          {selected && <Check className="h-3 w-3" aria-hidden="true" />}
                        </span>
                        <span>
                          <span className="block text-sm font-medium text-foreground">{service.label}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{service.description}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-foreground">+{formatPrice(serviceVariants.get(code)!.price.amount, serviceVariants.get(code)!.price.currencyCode)}</span>
                    </button>
                  );
                })}
              </div>
              {needsBlouseServiceConfirmation && (
                <div ref={blouseConfirmationRef} className="space-y-2 rounded-sm border border-primary/30 bg-background p-3">
                  <p className="text-sm font-medium">Blouse measurements and design confirmation</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    The included blouse is supplied as fabric. No finished blouse size is guaranteed by this listing.
                    LuxeMia will confirm what can be made from the supplied fabric before stitching starts.
                    Contact us before ordering if you need to confirm a particular fit, design or event date.
                  </p>
                  <label className="flex items-start gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={blouseServiceConfirmed}
                      onChange={(event) => setBlouseServiceConfirmed(event.target.checked)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <span>{measurementNow ? 'I have provided measurements for review. LuxeMia must confirm fabric suitability, design and fit feasibility, and dispatch timing before stitching begins.' : BLOUSE_SERVICE_CONFIRMATION_NOTICE}</span>
                  </label>
                </div>
              )}
              {selectedAvailableServiceAddOnCodes.length > 0 && (
                <p className="text-sm font-medium text-foreground">
                  Selected services: +{formatPrice(selectedServiceAddOnCharge.toFixed(2), basePrice.currencyCode)}
                </p>
              )}
            </div>
          </details>
        )}

        {isCustomSizeSelected && !customizableProduct && !tailoringEnquiryOnly && (
          <section ref={customSizeConfirmationRef} className="space-y-3 rounded-sm border border-primary/30 bg-primary/5 p-4" aria-labelledby="custom-size-confirmation-heading">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-link">Custom size selected</p>
              <h3 id="custom-size-confirmation-heading" className="mt-1 font-serif text-xl">Measurements must be confirmed before alterations</h3>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Your selected Custom size is recorded with this order. LuxeMia will confirm measurements before tailoring begins; do not assume other design changes are included unless confirmed in writing.
            </p>
            <label className="flex items-start gap-3 rounded-sm border border-border bg-background p-3 text-sm text-foreground">
              <input
                type="checkbox"
                checked={customSizeConfirmed}
                onChange={(event) => setCustomSizeConfirmed(event.target.checked)}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <span>I understand that LuxeMia must confirm my measurements before alterations begin.</span>
            </label>
            <div className="flex flex-wrap gap-3 text-sm">
              <Link to="/size-guide" className="font-medium text-link hover:text-link/80 underline underline-offset-4">View the sizing guide</Link>
              <button
                type="button"
                onClick={() => {
                  const message = encodeURIComponent(`Hi LuxeMia, I selected Custom size for ${product.title} (${window.location.href}) and would like to confirm measurements before ordering.`);
                  window.open(`https://wa.me/12153419990?text=${message}`, '_blank', 'noopener,noreferrer');
                }}
                className="font-medium text-link hover:text-link/80 underline underline-offset-4"
              >
                Confirm measurements by WhatsApp
              </button>
            </div>
          </section>
        )}

        {measurementEligible && metaToken && <p className="text-sm">For this shopping-link checkout, provide measurements after ordering. To provide them now, open this product directly from the store and add it to your bag.</p>}
        {measurementEligible && !metaToken && <MeasurementRequestForm
          key={measurementContext}
          value={measurementDraft}
          variant={isCustomSizeSelected ? 'custom-fit' : 'default'}
          onChange={draft => {
            if (draft.choice !== measurementDraft.choice) { setStitchingSize(null); setBlouseServiceConfirmed(false); }
            setMeasurementState({ context: measurementContext, draft }); setMeasurementValidation(undefined);
          }}
          error={measurementValidation}
        />}

        {/* ─── Stitching Size Selector (when product doesn't have Shopify size variants) ─── */}
        {showStitchingSizeSelector && !isMenswear && !measurementNow && (
          <StitchingSizeSelector
            selectedSize={stitchingSize}
            onSizeChange={setStitchingSize}
            showValidation={showSizeValidation}
          />
        )}

        {/* ─── Bottom / Lower Style Selector ─── */}
        {showBottomStyleOption && needsStitchingSize && (
          <BottomStyleSelector
            selected={selectedBottomStyle}
            onChange={setSelectedBottomStyle}
          />
        )}

        {/* ─── Blouse Neckline Selector ─── */}
        {showNeckline && (
          <NecklineSelector selected={selectedNeckline} onChange={setSelectedNeckline} />
        )}

        {/* ─── Sleeve Style Selector (Made to Measure only) ─── */}
        {showSleeveStyle && (
          <SleeveStyleSelector
            selected={selectedSleeveStyle}
            onChange={setSelectedSleeveStyle}
          />
        )}

        {/* ─── Optional Fit Request ─── */}
        {(isStitchable || isMenswear) && (
          <details className="rounded-sm border border-border/70 bg-card/30 px-3.5 py-2.5 text-sm">
            <summary className="cursor-pointer font-medium text-foreground">
              Add an optional fit request
            </summary>
            <div className="mt-2.5 space-y-2">
              <textarea
                value={customAlteration}
                onChange={(e) => setCustomAlteration(e.target.value)}
                placeholder="Describe a fit request you would like LuxeMia to review..."
                className="w-full min-h-[72px] p-3 text-sm bg-background border border-border rounded-sm focus:border-primary outline-none transition-colors resize-none"
              />
              <p className="text-[11px] text-muted-foreground italic">
                * Requests are not guaranteed. Contact LuxeMia before ordering to confirm feasibility, timing, and any additional charge.
              </p>
            </div>
          </details>
        )}

        <HowToMeasureModal open={howToMeasureOpen} onOpenChange={setHowToMeasureOpen} />

        {/* Quantity + Add to Cart — inline so Add to Bag stays high in view */}
        <div id="product-add-to-bag" className="space-y-2.5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center border border-border rounded-sm h-14 shrink-0" role="group" aria-label="Quantity">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="p-3 hover:bg-secondary transition-colors h-full"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-medium">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={!!metaToken && quantity >= 99}
                onClick={() => setQuantity(metaToken ? Math.min(99, quantity + 1) : quantity + 1)}
                className="p-3 hover:bg-secondary transition-colors h-full"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <motion.div className="flex-1 min-w-0" whileTap={{ scale: 0.98 }}>
              <Button
                onClick={handleAddToCart}
                disabled={!isAvailable || isAdding || selectionRequiresEnquiry}
                className="w-full h-14 text-base whitespace-nowrap relative overflow-hidden group"
                variant="luxury"
              >
                {isAdding ? (
                  <span className="flex items-center justify-center gap-2">
                    <Check className="h-5 w-5 shrink-0" />
                    Added!
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5 shrink-0" />
                    {selectionRequiresEnquiry
                      ? 'Quote Required'
                      : isAvailable
                        ? isPreviewJewelryListing
                          ? 'Order via WhatsApp'
                          : isPreviewCatalogListing
                            ? 'Order Selected Fit'
                            : 'Add to Bag'
                        : hasAvailableVariant
                          ? 'Select Options'
                          : 'Out of Stock'}
                  </span>
                )}
              </Button>
            </motion.div>

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-14 w-12 sm:w-14 shrink-0"
              aria-label={isWishlisted ? 'Remove product from wishlist' : 'Save product to wishlist'}
              aria-pressed={isWishlisted}
              onClick={handleWishlistToggle}
            >
              <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-primary text-primary' : ''}`} />
            </Button>

            
          </div>
          <SocialShare
              productTitle={product.title}
              productUrl={`https://luxemia.shop/product/${product.handle}`}
              productImage={product.images.edges[0]?.node.url || undefined}
              productColor={productSpecs.color}
              productMaterial={productSpecs.fabric}
              productCategory={productSpecs.type}
              productOccasion={pinOccasion}
              fulfillment={pinFulfillment}
              className="hidden sm:flex gap-2"
            />

          <p className="text-xs leading-relaxed text-muted-foreground">{WELCOME_OFFER.enabled ? <>{WELCOME_OFFER.code} saves {WELCOME_OFFER.discountPercent}% on an eligible first order · </> : null}<a href="https://wa.me/12153419990" className="font-medium text-link underline underline-offset-2">10-min styling on WhatsApp: +1-215-341-9990</a> · <a href="mailto:hello@luxemia.shop" className="font-medium text-link underline underline-offset-2">hello@luxemia.shop</a></p>

          {/* Dynamic Estimated Delivery Badge directly under Add to Cart */}
          <details className="text-xs">
            <summary className="cursor-pointer font-medium">Estimated delivery</summary>
            <EstimatedDeliveryBadge
              isCustomTailored={requiresNativeTimingConfirmation || hasSelectedAlterations || currentSelectionIsMadeToOrder}
              confirmAvailability={product.tags?.includes('availability:Confirm before ordering')}
              isUnstitched={isUnstitchedDelivery}
            />
          </details>

          {/* Trust micro-strip */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-green-600" />3-Point QA Checked</span>
            <span className="flex items-center gap-1"><Lock className="h-3.5 w-3.5" />Secure checkout</span>
            <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" />Philadelphia, PA support</span>
          </div>

          <WhyBuyFromLuxeMia />
        </div>

        {productHasNativeSizes && (
          <details className="rounded-sm border border-border/70 bg-muted/30 px-3.5 py-2.5 text-xs sm:text-sm" aria-labelledby="sizing-explainer-heading">
            <summary id="sizing-explainer-heading" className="cursor-pointer font-medium text-foreground">
              {isReadyToWearSaree
                ? 'Supplied ready to wear — how sizing works'
                : isSareeListing
                ? 'One-size saree with blouse piece — how sizing & stitching work'
                : 'How sizing & stitching work'}
            </summary>
            <div className="mt-2 space-y-2 text-muted-foreground leading-relaxed">
              {isReadyToWearSaree ? (
                <>
                  <p>This saree is supplied <strong className="text-foreground">ready to wear</strong>, as described in Included Pieces. The size options record your preferred fit; they do not add a separate blouse piece.</p>
                  <p>Confirm blouse inclusion with LuxeMia if it is not listed. Alterations, if needed, are charged separately.</p>
                </>
              ) : isSareeListing ? (
                <>
                  <p>The saree is one size and comes with a <strong className="text-foreground">blouse piece</strong>. The <strong className="text-foreground">Blouse Size</strong> you choose is the size the blouse will be stitched to if you add blouse stitching; the saree itself is not sized. Choose the <strong className="text-foreground">Petticoat Size</strong> separately if you are adding a stitched petticoat.</p>
                  <p><strong className="text-foreground">Blouse stitching is not included in the saree price.</strong> Stitching and any petticoat are separate services; add them from the options on this page or confirm the charge with LuxeMia before ordering.</p>
                </>
              ) : (
                <p>Every size shown is stitched to our size chart. <strong className="text-foreground">Stitching is included in the price shown</strong> for that size; no stitching charge is added at checkout.</p>
              )}
              <p><strong className="text-foreground">Custom Fit:</strong> select it, then either enter your measurements in the form that appears before you add to bag, or choose to provide them after ordering. We confirm measurements before cutting. Standard sizes need no measurements.</p>
            </div>
          </details>
        )}
      </div>

      <Separator />

      <SizingAlterationCallout
        productTitle={product.title}
        productType={product.productType}
        description={product.description}
        tags={product.tags}
        includedPieces={productSpecs.includedPieces}
        includedBulletItems={includedBulletItems}
        isUnstitched={isUnstitchedDelivery}
        isAccessory={isAccessoryProductType(product.productType)}
      />

      <ProductDeliverySummary
        hasAlterations={requiresNativeTimingConfirmation || hasSelectedAlterations || currentSelectionIsMadeToOrder}
        confirmAvailability={product.tags?.includes('availability:Confirm before ordering')}
        isUnstitched={isUnstitchedDelivery}
      >
        <p className="text-xs text-muted-foreground">{DESTINATION_IMPORT_NOTICE}</p>
        {customizableProduct && <p className="text-xs text-muted-foreground">{alterationShippingTimingNotice()} For deliveries outside the United States, import-charge treatment must be confirmed in writing before the order is accepted; do not assume duty-free delivery. {CUSTOM_RETURN_SUMMARY}</p>}

        {/* Shipping terms — timing is confirmed from the selected product and service */}
        <DeliveryEstimate hasSemiStitchedVariant={hasSemiStitchedVariant} hasStitching={needsStitchingSize} isMadeToOrder={currentSelectionIsMadeToOrder} isUnstitched={isUnstitchedDelivery} hasStitchedBlouse={hasStitchedBlouse} confirmAvailability={product.tags?.includes('availability:Confirm before ordering')} requiresTailoringTimingConfirmation={requiresNativeTimingConfirmation} hasSelectedAlterations={hasSelectedAlterations} />
      </ProductDeliverySummary>

      {/* ─── Utsav-style "Customize" Section ─── */}
      {showCustomizeHeader && (
        <div className="rounded-sm border border-border/60 px-3.5 py-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm text-foreground font-medium truncate">Selected: {product.title}</span>
            <span className="text-xs sm:text-sm text-foreground font-medium shrink-0">
              {formatPrice(basePrice.amount, basePrice.currencyCode)}
            </span>
          </div>
        </div>
      )}

      <nav aria-label="Purchase help" className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs">
        <Link to="/size-guide" className="font-medium text-link hover:text-link/80 underline underline-offset-4">
          {SIZING_GUIDANCE_LABEL}
        </Link>
        <Link to="/shipping" className="font-medium text-link hover:text-link/80 underline underline-offset-4">
          Shipping details
        </Link>
        <Link to="/returns" className="font-medium text-link hover:text-link/80 underline underline-offset-4">
          Returns &amp; cancellations
        </Link>
        <SocialShare
          productTitle={product.title}
          productUrl={`https://luxemia.shop/product/${product.handle}`}
          productImage={product.images.edges[0]?.node.url || undefined}
          productColor={productSpecs.color}
          productMaterial={productSpecs.fabric}
          productCategory={productSpecs.type}
          productOccasion={pinOccasion}
          fulfillment={pinFulfillment}
          className="sm:hidden flex flex-col gap-2"
        />
      </nav>

      <button
        type="button"
        onClick={() => {
          const message = encodeURIComponent(`Hi LuxeMia, can you share more photos or a product video for ${product.title}?`);
          window.open(`https://wa.me/12153419990?text=${message}`, '_blank', 'noopener,noreferrer');
        }}
        className="w-full flex items-center justify-center gap-2 text-sm font-medium text-link hover:text-link/80 hover:underline underline-offset-4"
      >
        <MessageCircle className="h-4 w-4" /> Ask for more photos or a product video
      </button>

      <Separator />

      {/* Standard product specification template. Each field is either sourced
          from the current listing or uses a clear, non-invented fallback. */}
      <section aria-labelledby="product-specifications-heading" className="space-y-4">
        <h2 id="product-specifications-heading" className="font-serif text-2xl">Product Specifications</h2>
        <dl className="grid grid-cols-[minmax(8rem,0.8fr)_minmax(0,1.2fr)] gap-x-6 gap-y-3 text-sm">
          <dt className="font-medium text-foreground">Fabric Details</dt>
          <dd className="text-muted-foreground">
            {productSpecs.fabric || 'Review the product description for the fabric supplied with this listing.'}
          </dd>

          <dt className="font-medium text-foreground">Included Pieces</dt>
          <dd className="text-muted-foreground">
            {productSpecs.includedPieces || 'See the product description and images. Contact LuxeMia before ordering if the set contents are not stated.'}
          </dd>

          <dt className="font-medium text-foreground">Sizing & Measurements</dt>
          <dd className="text-muted-foreground">
            {!listedSizeOptions
              ? `${NO_FINISHED_GARMENT_SIZE_NOTICE} `
              : tailoringEnquiryOnly
              ? `Listed catalog size label: ${listedSizeOptions}. Not supplier-verified measurements or a US size. Tailoring requests require written confirmation before ordering. `
              : currentSelectionIsMadeToOrder
              ? 'Alteration measurements must be confirmed with LuxeMia. '
              : `Listed garment sizes: ${listedSizeOptions}. `}
            {hasStitchedBlouse ? (
              <span>The size applies to the stitched blouse. Contact LuxeMia with full-bust and underbust measurements if you need fit guidance; these labels do not specify bra cup sizes.</span>
            ) : (
              <Link to="/size-guide" className="font-medium text-link hover:text-link/80 underline underline-offset-4">
                {SIZING_GUIDANCE_LABEL}
              </Link>
            )}
          </dd>


          {productSpecs.color && (
            <>
              <dt className="font-medium text-foreground">Color</dt>
              <dd className="text-muted-foreground">{productSpecs.color}</dd>
            </>
          )}
          {productSpecs.work && (
            <>
              <dt className="font-medium text-foreground">Work</dt>
              <dd className="text-muted-foreground">{productSpecs.work}</dd>
            </>
          )}
          {productSpecs.type && (
            <>
              <dt className="font-medium text-foreground">Type</dt>
              <dd className="text-muted-foreground">{productSpecs.type}</dd>
            </>
          )}
          {productSpecs.closure && (
            <>
              <dt className="font-medium text-foreground">Closure</dt>
              <dd className="text-muted-foreground">{productSpecs.closure}</dd>
            </>
          )}
          <dt className="font-medium text-foreground">Seller</dt>
          <dd className="text-muted-foreground">LuxeMia</dd>
        </dl>
      </section>

      <Separator />

      {/* Description */}
      <section aria-labelledby="product-description-heading" className="space-y-2">
        <h2 id="product-description-heading" className="font-serif text-2xl">Product Description</h2>
        <p className="text-muted-foreground leading-relaxed text-sm">
          {shortDescription}
        </p>
        <p className="text-xs text-muted-foreground">
          Full specifications, set contents, shipping and care details are in the Product Details tabs below.
        </p>
        <p className="text-xs text-muted-foreground">
          On-screen colors can vary slightly between devices and finished fabric. Decorative items shown for styling are not part of this listing unless listed in Product Details.
        </p>
      </section>

      <Separator />

      {/* Fit guidance — no unsupported refund or credit promise. */}
      <div className="flex items-center gap-3 p-3 bg-card/50 rounded-sm border border-border/30">
        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <BadgeCheck className="h-5 w-5 text-primary" />
        </div>
        <div>
          <p className="text-sm font-medium">Order with sizing confidence</p>
          <p className="text-xs text-muted-foreground">
            Message Mini on WhatsApp for personal sizing help before you order.
          </p>
        </div>
      </div>

      {/* Trust Badges - Enhanced */}
      <div className="grid grid-cols-2 gap-3 pt-4">
        <div className="flex items-center gap-3 p-3 bg-card/50 rounded-sm border border-border/30">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <MessageCircle className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium">U.S.-Based Support</p>
            <p className="text-xs text-muted-foreground">Product and sizing help before purchase</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 bg-card/50 rounded-sm border border-border/30">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Truck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium">Tracked shipping</p>
            <p className="text-xs text-muted-foreground">the United States, Canada, the United Kingdom, Australia, New Zealand, South Africa, and Mauritius</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 bg-card/50 rounded-sm border border-border/30">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Lock className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium">Secure Checkout</p>
            <p className="text-xs text-muted-foreground">Secure Shopify checkout</p>
          </div>
        </div>
        <div className="flex items-center gap-3 p-3 bg-card/50 rounded-sm border border-border/30">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Info className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium">Order Issue Support</p>
            <p className="text-xs text-muted-foreground">Guidance for reporting a damaged, incorrect, or missing item</p>
          </div>
        </div>
      </div>

      {/* Additional Trust Elements */}
      <div className="space-y-3 pt-4">
        {/* Urgency info now shown in DeliveryEstimate component */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <MessageCircle className="h-4 w-4 text-primary" />
          <span>Contact LuxeMia before ordering for product or sizing help</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Package className="h-4 w-4 text-primary" />
          <span>Carefully packaged for transit</span>
        </div>
      </div>

      {/* Payment methods vary by order, device, and Shopify eligibility. */}
      <div className="pt-4 border-t border-border/30 mt-4">
        <p className="text-xs text-muted-foreground">
          Payment methods available for this order are shown at secure Shopify checkout.
        </p>
      </div>
    </div>
  );
};
