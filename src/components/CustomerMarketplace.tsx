import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Store,
  Star,
  Plus,
  Minus,
  ShoppingBag,
  Sparkles,
  Grid,
  Map as MapIcon,
  ArrowLeft,
  Clock,
  CheckCircle2,
  X,
  Loader2,
  CreditCard,
  Truck,
  ChevronRight,
  Leaf,
  Croissant,
  Flame,
  Coffee,
  Package,
  BookOpen,
  Smartphone,
  ShieldCheck,
  ArrowRight,
  ArrowUpRight,
  HeartHandshake,
} from 'lucide-react';
import {
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  makeId,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_CENTER,
  deriveNeighborhoodFromAddress,
  formatDateTime,
  formatDistanceKm,
  formatINR,
  GENERATED_ASSETS,
  haversineKm,
} from '../lib/geo';
import { safeParseJsonResponse } from '../lib/http';
import {
  fetchFirestoreProducts,
  searchCatalogueProducts,
  searchFirestoreProducts,
} from '../lib/productSearch';
import { computeVendorRatingMap } from '../lib/reviews';
import { seedInitialMarketplaceIfEmpty } from '../lib/seedMarketplace';
import {
  FIELD_LIMITS,
  MARKET_CATEGORIES,
  type CartItem,
  type CatalogueItem,
  type Order,
  type Product,
  type Review,
  type UserPrivateInfo,
  type UserProfile,
  type VendorProduct,
  type VendorShop,
} from '../types/marketplace';
import { DeliveryRouteMap, LocationPicker, ShopLocatorMap } from './MapsView';
import {
  getShopById,
  LOCAL_CATEGORIES,
  LOCAL_PRODUCTS,
  LOCAL_SHOPS,
} from '../data/shops';
import { ShopCard as LocalShopCard } from './marketplace/ShopCard';
import { ProductCard as LocalProductCard } from './marketplace/ProductCard';
import { CartDrawer } from './marketplace/CartDrawer';
import { SearchOverlay } from './marketplace/SearchOverlay';
import { VendorComparisonModal } from './marketplace/VendorComparisonModal';

interface CustomerMarketplaceProps {
  activeSection: 'discover' | 'categories' | 'shops' | 'orders';
  onChangeSection: (
    section: 'discover' | 'categories' | 'shops' | 'orders'
  ) => void;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  vendors: VendorShop[];
  catalogueItems?: CatalogueItem[];
  catalogueLoaded?: boolean;
  vendorProducts?: VendorProduct[];
  products: Product[];
  productsLoaded?: boolean;
  reviews: Review[];
  orders: Order[];
  cartItems: CartItem[];
  cartOpen: boolean;
  onCloseCart: () => void;
  onUpdateCart: (items: CartItem[]) => Promise<void>;
  onOpenAuth: () => void;
  onOpenVendorPortal?: () => void;
  onOpenAiAssistant: () => void;
  onOpenAdminCatalogue?: () => void;
  onStartPayment: (order: Order) => void;
  selectedVendorId: string | null;
  onSelectVendorId: (id: string | null) => void;
  onOpenLocalMarket?: (shopId?: string) => void;
  externalSearchQuery?: string;
  onSearchSync?: (value: string) => void;
  externalCategory?: string;
  onCategorySync?: (cat: string) => void;
  openLocationTick?: number;
  searchSubmitTick?: number;
  onNeighborhoodSync?: (neighborhood: string) => void;
}

const DELIVERY_FEE = 25;
const BROWSE_LOCATION_STORAGE_KEY = 'mohalla_mart_browse_location';

interface BrowseLocationState {
  address: string;
  neighborhood: string;
  lat: number;
  lng: number;
}

function readStoredBrowseLocation(): BrowseLocationState | null {
  try {
    const raw = localStorage.getItem(BROWSE_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BrowseLocationState>;
    if (
      typeof parsed.neighborhood === 'string' &&
      parsed.neighborhood.trim().length > 0 &&
      typeof parsed.lat === 'number' &&
      Number.isFinite(parsed.lat) &&
      typeof parsed.lng === 'number' &&
      Number.isFinite(parsed.lng)
    ) {
      return {
        address:
          typeof parsed.address === 'string' && parsed.address.trim()
            ? parsed.address
            : parsed.neighborhood,
        neighborhood: parsed.neighborhood.trim(),
        lat: parsed.lat,
        lng: parsed.lng,
      };
    }
    return null;
  } catch {
    return null;
  }
}

const ORDER_STEPS: Array<{ key: Order['status']; label: string }> = [
  { key: 'placed', label: 'Placed' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready_for_pickup', label: 'Ready' },
  { key: 'out_for_delivery', label: 'On the way' },
  { key: 'delivered', label: 'Delivered' },
];

const CATEGORY_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  All: ShoppingBag,
  'Fruits & Vegetables': Leaf,
  'Dairy, Bread & Eggs': Croissant,
  'Atta, Rice & Dal': Store,
  'Oils, Ghee & Masala': Flame,
  'Tea, Coffee & Beverages': Coffee,
  'Snacks & Biscuits': Package,
  'Instant Foods & Sauces': Coffee,
  'Personal Care': ShieldCheck,
  'Home & Cleaning': Package,
  'Household & Stationery': BookOpen,
  'Groceries & Produce': Leaf,
  'Bakery & Dairy': Croissant,
  'Spices & Pantry': Flame,
  'Snacks & Beverages': Coffee,
  'Household & Care': Package,
  'Stationery & Print': BookOpen,
  'Kirana & Groceries': Store,
  'Snacks & Drinks': Coffee,
  'Mobile & Tech': Smartphone,
  'Chemist & Hygiene': ShieldCheck,
};

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  All: GENERATED_ASSETS.heroCream,
  'Fruits & Vegetables': '/src/assets/images/prod_red_tomatoes_1795800273625.jpg',
  'Dairy, Bread & Eggs': GENERATED_ASSETS.shopBakery,
  'Atta, Rice & Dal': '/src/assets/images/prod_wheat_atta_rice_1795800272214.jpg',
  'Oils, Ghee & Masala': '/src/assets/images/prod_toor_dal_oil_1795800272704.jpg',
  'Tea, Coffee & Beverages': '/src/assets/images/prod_cola_cold_drinks_1795800399457.jpg',
  'Snacks & Biscuits': '/src/assets/images/prod_tea_biscuits_bhujia_1795800273536.jpg',
  'Instant Foods & Sauces': '/src/assets/images/prod_masala_noodles_1795800276078.jpg',
  'Personal Care': '/src/assets/images/prod_toothpaste_shampoo_1795800399161.jpg',
  'Home & Cleaning': '/src/assets/images/prod_hand_sanitizer_soap_1795800399845.jpg',
  'Household & Stationery': '/src/assets/images/prod_ruled_notebooks_1795800271205.jpg',
  'Stationery & Print': '/src/assets/images/prod_ruled_notebooks_1795800271205.jpg',
  'Kirana & Groceries': '/src/assets/images/prod_wheat_atta_rice_1795800272214.jpg',
  'Snacks & Drinks': '/src/assets/images/prod_potato_chips_1795800276081.jpg',
  'Mobile & Tech': '/src/assets/images/prod_usbc_cable_1795800366809.jpg',
  'Chemist & Hygiene': '/src/assets/images/prod_hand_sanitizer_soap_1795800399845.jpg',
  'Groceries & Produce': '/src/assets/images/prod_red_tomatoes_1795800273625.jpg',
  'Bakery & Dairy': GENERATED_ASSETS.shopBakery,
  'Spices & Pantry': GENERATED_ASSETS.productPantry,
  'Snacks & Beverages': '/src/assets/images/prod_potato_chips_1795800276081.jpg',
  'Household & Care': '/src/assets/images/prod_hand_sanitizer_soap_1795800399845.jpg',
};

const CATEGORY_TINT_CLASSES = [
  'category-picture-mint',
  'category-picture-peach',
  'category-picture-sky',
] as const;

export const CustomerMarketplace: React.FC<CustomerMarketplaceProps> = ({
  activeSection,
  onChangeSection,
  firebaseUser,
  profile,
  privateInfo,
  vendors,
  catalogueItems = [],
  catalogueLoaded = true,
  vendorProducts = [],
  products,
  productsLoaded = true,
  reviews,
  orders,
  cartItems,
  cartOpen,
  onCloseCart,
  onUpdateCart,
  onOpenAuth,
  onOpenVendorPortal,
  onOpenAiAssistant,
  onOpenAdminCatalogue,
  onStartPayment,
  selectedVendorId,
  onSelectVendorId,
  onOpenLocalMarket,
  externalSearchQuery,
  onSearchSync,
  externalCategory,
  onCategorySync,
  openLocationTick = 0,
  searchSubmitTick = 0,
  onNeighborhoodSync,
}) => {
  const [searchQuery, setSearchQuery] = useState(externalSearchQuery ?? '');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(
    (externalSearchQuery ?? '').trim()
  );
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    externalCategory || 'All'
  );
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<
    'featured' | 'price_asc' | 'price_desc' | 'stock_desc'
  >('featured');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(50);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [comparingCatalogueItem, setComparingCatalogueItem] =
    useState<CatalogueItem | null>(null);
  const [cartConflict, setCartConflict] = useState<{
    currentVendorName: string;
    currentCount: number;
    nextVendorName: string;
    nextItem: CartItem;
  } | null>(null);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);

  // Direct Firestore product search state
  const [dbSearchCatalog, setDbSearchCatalog] = useState<Product[] | null>(null);
  const [searchingDb, setSearchingDb] = useState(false);
  const [searchDbError, setSearchDbError] = useState<string | null>(null);

  // AI Recommendations state
  const [showAiPicks, setShowAiPicks] = useState(false);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState('');
  const [aiRecs, setAiRecs] = useState<{ ids: string[]; reason: string } | null>(
    null
  );
  const [recsError, setRecsError] = useState<string | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // Starter catalog seed state (Admin only)
  const [seedingStarter, setSeedingStarter] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const isAdminUser = firebaseUser?.email?.toLowerCase() === 'goeludayan@gmail.com';

  // Location override state for customer browsing
  const storedLocation = useMemo(() => readStoredBrowseLocation(), []);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [locationManuallySet, setLocationManuallySet] = useState(
    Boolean(storedLocation)
  );
  const [browseLocation, setBrowseLocation] = useState<BrowseLocationState>(
    () =>
      storedLocation ?? {
        address: privateInfo?.savedAddress || 'Central Neighbourhood',
        neighborhood: profile?.neighborhood || DEFAULT_CENTER.neighborhood,
        lat: profile?.lat ?? privateInfo?.savedLat ?? DEFAULT_CENTER.lat,
        lng: profile?.lng ?? privateInfo?.savedLng ?? DEFAULT_CENTER.lng,
      }
  );
  const [draftLocation, setDraftLocation] =
    useState<BrowseLocationState>(browseLocation);
  const [applyingLocation, setApplyingLocation] = useState(false);
  const [locationApplyError, setLocationApplyError] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (locationManuallySet || !profile) return;
    setBrowseLocation({
      address: privateInfo?.savedAddress || profile.neighborhood || 'Central Neighbourhood',
      neighborhood: profile.neighborhood || DEFAULT_CENTER.neighborhood,
      lat: profile.lat ?? privateInfo?.savedLat ?? DEFAULT_CENTER.lat,
      lng: profile.lng ?? privateInfo?.savedLng ?? DEFAULT_CENTER.lng,
    });
  }, [profile, privateInfo, locationManuallySet]);

  useEffect(() => {
    onNeighborhoodSync?.(browseLocation.neighborhood);
  }, [browseLocation.neighborhood, onNeighborhoodSync]);

  useEffect(() => {
    if (externalSearchQuery !== undefined && externalSearchQuery !== searchQuery) {
      setSearchQuery(externalSearchQuery);
      if (!externalSearchQuery.trim()) {
        setDebouncedSearchQuery('');
        setDbSearchCatalog(null);
        setSearchDbError(null);
      }
    }
  }, [externalSearchQuery]);

  // Short debounce (280ms) before executing Firestore product search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setDebouncedSearchQuery('');
      setDbSearchCatalog(null);
      setSearchDbError(null);
      setSearchingDb(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(trimmed);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Immediate trigger when user presses Enter / clicks Search button
  useEffect(() => {
    if (searchSubmitTick <= 0) return;
    setDebouncedSearchQuery(searchQuery.trim());
  }, [searchSubmitTick]);

  // Keep search catalog automatically synchronized whenever Firestore live snapshot updates (adds/edits/stock)
  useEffect(() => {
    if (products.length > 0 || productsLoaded) {
      setDbSearchCatalog(products);
    }
  }, [products, productsLoaded]);

  // Query Firestore directly after debounce for non-empty search terms
  useEffect(() => {
    if (!debouncedSearchQuery) return;
    let cancelled = false;
    setSearchingDb(true);
    setSearchDbError(null);
    fetchFirestoreProducts()
      .then((fetched) => {
        if (cancelled) return;
        setDbSearchCatalog(fetched);
      })
      .catch(() => {
        if (!cancelled) {
          setSearchDbError('Unable to fetch latest products from Firestore.');
        }
      })
      .finally(() => {
        if (!cancelled) setSearchingDb(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearchQuery, searchSubmitTick]);

  useEffect(() => {
    if (externalCategory !== undefined && externalCategory !== selectedCategory) {
      setSelectedCategory(externalCategory);
    }
  }, [externalCategory]);

  const updateSearchValue = (nextVal: string) => {
    setSearchQuery(nextVal);
    if (!nextVal.trim()) {
      setDebouncedSearchQuery('');
      setDbSearchCatalog(null);
      setSearchDbError(null);
    }
    onSearchSync?.(nextVal);
  };

  const updateSelectedCategory = (nextCat: string) => {
    setSelectedCategory(nextCat);
    setSelectedSubcategory('All');
    onCategorySync?.(nextCat);
  };

  const openLocationModal = () => {
    setDraftLocation(browseLocation);
    setLocationApplyError(null);
    setShowLocationModal(true);
  };

  useEffect(() => {
    if (openLocationTick > 0) {
      setDraftLocation(browseLocation);
      setLocationApplyError(null);
      setShowLocationModal(true);
    }
  }, [openLocationTick]);

  const handleApplyLocation = async () => {
    setApplyingLocation(true);
    setLocationApplyError(null);
    try {
      let finalLocation: BrowseLocationState = {
        address:
          draftLocation.address.trim() ||
          draftLocation.neighborhood.trim() ||
          DEFAULT_CENTER.neighborhood,
        neighborhood:
          draftLocation.neighborhood.trim() ||
          deriveNeighborhoodFromAddress(draftLocation.address),
        lat: draftLocation.lat,
        lng: draftLocation.lng,
      };

      const typedNewAddress =
        draftLocation.address.trim().length > 0 &&
        draftLocation.address.trim() !== browseLocation.address.trim();
      const coordsUnchanged =
        Math.abs(draftLocation.lat - browseLocation.lat) < 0.00001 &&
        Math.abs(draftLocation.lng - browseLocation.lng) < 0.00001;

      // If user typed a new address without clicking "Find on Map", try resolving coordinates automatically
      if (typedNewAddress && coordsUnchanged) {
        try {
          const res = await fetch(
            `/api/maps/geocode?address=${encodeURIComponent(
              draftLocation.address.trim()
            )}`
          );
          const parsed = await safeParseJsonResponse<{
            formattedAddress?: string;
            neighborhood?: string;
            lat?: number;
            lng?: number;
          }>(res);
          if (parsed.ok && parsed.isJson && parsed.data) {
            const data = parsed.data;
            if (typeof data.lat === 'number' && typeof data.lng === 'number') {
              const userEditedArea =
                draftLocation.neighborhood.trim() &&
                draftLocation.neighborhood.trim() !== browseLocation.neighborhood.trim() &&
                draftLocation.neighborhood.trim() !== DEFAULT_CENTER.neighborhood;
              finalLocation = {
                address: data.formattedAddress || draftLocation.address.trim(),
                neighborhood: userEditedArea
                  ? draftLocation.neighborhood.trim()
                  : data.neighborhood?.trim() ||
                    deriveNeighborhoodFromAddress(
                      data.formattedAddress || draftLocation.address
                    ),
                lat: data.lat,
                lng: data.lng,
              };
            }
          }
        } catch {
          // Keep user's text & neighborhood update even if geocoder is offline
        }
      }

      setLocationManuallySet(true);
      setBrowseLocation(finalLocation);
      try {
        localStorage.setItem(
          BROWSE_LOCATION_STORAGE_KEY,
          JSON.stringify(finalLocation)
        );
      } catch {
        // Ignore storage quota errors
      }

      if (firebaseUser && profile) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            neighborhood: finalLocation.neighborhood.slice(0, 100),
            lat: finalLocation.lat,
            lng: finalLocation.lng,
            updatedAt: serverTimestamp(),
          });
          if (privateInfo) {
            await updateDoc(
              doc(db, 'users', firebaseUser.uid, 'private', 'contact'),
              {
                savedAddress: finalLocation.address.slice(0, 300),
                savedLat: finalLocation.lat,
                savedLng: finalLocation.lng,
                updatedAt: serverTimestamp(),
              }
            );
          } else {
            await setDoc(
              doc(db, 'users', firebaseUser.uid, 'private', 'contact'),
              {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                savedAddress: finalLocation.address.slice(0, 300),
                savedLat: finalLocation.lat,
                savedLng: finalLocation.lng,
                updatedAt: serverTimestamp(),
              }
            );
          }
        } catch {
          // Local browse location still persists even if remote profile sync is restricted
        }
      }

      setShowLocationModal(false);
    } catch (err) {
      setLocationApplyError(
        err instanceof Error ? err.message : 'Unable to apply location.'
      );
    } finally {
      setApplyingLocation(false);
    }
  };

  const handleSeedStarterMarketplace = async () => {
    if (!firebaseUser || !isAdminUser || seedingStarter) return;
    setSeedingStarter(true);
    setSeedError(null);
    try {
      await seedInitialMarketplaceIfEmpty({
        ownerUid: firebaseUser.uid,
        lat: activeCoords.lat,
        lng: activeCoords.lng,
        neighborhood: browseLocation.neighborhood,
      });
      setMaxDistanceKm(50);
      setSelectedCategory('All');
      setSearchQuery('');
    } catch (err) {
      setSeedError(
        err instanceof Error
          ? err.message
          : 'Unable to publish starter shops and products.'
      );
    } finally {
      setSeedingStarter(false);
    }
  };

  // Checkout fields inside cart drawer
  const [checkoutAddress, setCheckoutAddress] = useState<string | null>(null);
  const [checkoutPhone, setCheckoutPhone] = useState<string | null>(null);
  const [placingVendorId, setPlacingVendorId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);
  const [orderActionError, setOrderActionError] = useState<string | null>(null);

  // Review state
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const activeCoords = useMemo(
    () => ({
      lat: browseLocation.lat ?? profile?.lat ?? DEFAULT_CENTER.lat,
      lng: browseLocation.lng ?? profile?.lng ?? DEFAULT_CENTER.lng,
    }),
    [browseLocation, profile]
  );

  const vendorRatingMap = useMemo(
    () => computeVendorRatingMap(reviews),
    [reviews]
  );

  // Genuine customer review summary per vendor (never fabricated)
  const vendorStats = useMemo(() => {
    const result: Record<string, { avg: number; count: number }> = {};
    for (const [vendorId, summary] of vendorRatingMap.entries()) {
      if (summary.count > 0 && summary.avg !== null) {
        result[vendorId] = { avg: summary.avg, count: summary.count };
      }
    }
    return result;
  }, [vendorRatingMap]);

  const activeCatalogueItems = useMemo(
    () => catalogueItems.filter((c) => c.isActive !== false),
    [catalogueItems]
  );

  const catalogueMap = useMemo(() => {
    const map: Record<string, CatalogueItem> = {};
    for (const c of catalogueItems) {
      map[c.id] = c;
    }
    return map;
  }, [catalogueItems]);

  const vendorMap = useMemo(() => {
    const map: Record<string, VendorShop> = {};
    for (const v of vendors) {
      map[v.id] = v;
    }
    return map;
  }, [vendors]);

  // Unified offer/product map so CartDrawer, handleStepCart, & checkout read live price & stock
  const offerSourceById = useMemo(() => {
    const map: Record<
      string,
      { offerSource: 'vendorProducts' | 'products'; catalogueId?: string }
    > = {};
    for (const p of products) {
      map[p.id] = { offerSource: 'products' };
    }
    for (const vp of vendorProducts) {
      map[vp.id] = {
        offerSource: 'vendorProducts',
        catalogueId: vp.catalogueId,
      };
    }
    return map;
  }, [products, vendorProducts]);

  const productMap = useMemo(() => {
    const map: Record<string, Product> = {};
    for (const p of products) {
      map[p.id] = p;
    }
    for (const vp of vendorProducts) {
      const cat = catalogueMap[vp.catalogueId];
      if (!cat) continue;
      map[vp.id] = {
        id: vp.id,
        vendorId: vp.vendorId,
        vendorOwnerId: vp.vendorOwnerId,
        vendorName: vp.vendorName,
        name: cat.name,
        brand: cat.brand,
        keywords: cat.keywords,
        description: cat.description,
        category: cat.category,
        price: vp.price,
        unit: cat.unit,
        stock: vp.stock,
        imageUrl: cat.imageUrl,
        isAvailable: vp.isAvailable && cat.isActive !== false,
        createdAt: vp.createdAt,
        updatedAt: vp.updatedAt,
      };
    }
    return map;
  }, [products, vendorProducts, catalogueMap]);

  const vendorIdSet = useMemo(() => new Set(vendors.map((v) => v.id)), [vendors]);

  const resolveVendorIdForProduct = (product: Product): string => {
    if (vendorIdSet.has(product.vendorId)) return product.vendorId;
    const byOwner = vendors.find((v) => v.ownerId === product.vendorOwnerId);
    return byOwner ? byOwner.id : product.vendorId;
  };

  const vendorCategoriesMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const p of products) {
      const targetVendorId = resolveVendorIdForProduct(p);
      if (!map[targetVendorId]) map[targetVendorId] = new Set();
      map[targetVendorId].add(p.category.toLowerCase());
    }
    for (const vp of vendorProducts) {
      const cat = catalogueMap[vp.catalogueId];
      if (!cat) continue;
      const targetVendorId = vendorIdSet.has(vp.vendorId)
        ? vp.vendorId
        : vendors.find((v) => v.ownerId === vp.vendorOwnerId)?.id || vp.vendorId;
      if (!map[targetVendorId]) map[targetVendorId] = new Set();
      map[targetVendorId].add(cat.category.toLowerCase());
    }
    return map;
  }, [products, vendorProducts, catalogueMap, vendors, vendorIdSet]);

  const vendorProductCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      const targetVendorId = resolveVendorIdForProduct(p);
      map[targetVendorId] = (map[targetVendorId] ?? 0) + 1;
    }
    for (const vp of vendorProducts) {
      if (!catalogueMap[vp.catalogueId]) continue;
      const targetVendorId = vendorIdSet.has(vp.vendorId)
        ? vp.vendorId
        : vendors.find((v) => v.ownerId === vp.vendorOwnerId)?.id || vp.vendorId;
      map[targetVendorId] = (map[targetVendorId] ?? 0) + 1;
    }
    return map;
  }, [products, vendorProducts, catalogueMap, vendors, vendorIdSet]);

  const vendorProductsIndexMap = useMemo(() => {
    const map: Record<string, Product[]> = {};
    for (const p of products) {
      const targetVendorId = resolveVendorIdForProduct(p);
      if (!map[targetVendorId]) map[targetVendorId] = [];
      map[targetVendorId].push(p);
    }
    for (const vp of vendorProducts) {
      const joined = productMap[vp.id];
      if (!joined) continue;
      const targetVendorId = vendorIdSet.has(vp.vendorId)
        ? vp.vendorId
        : vendors.find((v) => v.ownerId === vp.vendorOwnerId)?.id || vp.vendorId;
      if (!map[targetVendorId]) map[targetVendorId] = [];
      map[targetVendorId].push(joined);
    }
    return map;
  }, [products, vendorProducts, productMap, vendors, vendorIdSet]);

  const getSafeVendorCoords = (v: VendorShop) => ({
    lat:
      typeof v.lat === 'number' && Number.isFinite(v.lat)
        ? v.lat
        : DEFAULT_CENTER.lat,
    lng:
      typeof v.lng === 'number' && Number.isFinite(v.lng)
        ? v.lng
        : DEFAULT_CENTER.lng,
  });

  const distanceMatchedVendorIds = useMemo(() => {
    return new Set(
      vendors
        .filter((v) => {
          if (maxDistanceKm >= 50) return true;
          const coords = getSafeVendorCoords(v);
          return (
            haversineKm(activeCoords.lat, activeCoords.lng, coords.lat, coords.lng) <=
            maxDistanceKm
          );
        })
        .map((v) => v.id)
    );
  }, [vendors, activeCoords, maxDistanceKm]);

  const filteredVendors = useMemo(() => {
    const shopQ = shopSearchQuery.trim().toLowerCase();
    const catLower = selectedCategory.toLowerCase();
    return vendors
      .map((v) => {
        const coords = getSafeVendorCoords(v);
        return {
          vendor: v,
          distance: haversineKm(
            activeCoords.lat,
            activeCoords.lng,
            coords.lat,
            coords.lng
          ),
        };
      })
      .filter(({ vendor, distance }) => {
        if (maxDistanceKm < 50 && distance > maxDistanceKm) return false;
        if (selectedCategory !== 'All') {
          const matchesShopCat =
            (vendor.category || '').toLowerCase() === catLower;
          const hasCatProduct = vendorCategoriesMap[vendor.id]?.has(catLower);
          if (!matchesShopCat && !hasCatProduct) {
            return false;
          }
        }
        if (shopQ) {
          const matchesShop =
            vendor.shopName.toLowerCase().includes(shopQ) ||
            (vendor.neighborhood || '').toLowerCase().includes(shopQ) ||
            (vendor.category || '').toLowerCase().includes(shopQ) ||
            (vendor.description || '').toLowerCase().includes(shopQ) ||
            (vendor.address || '').toLowerCase().includes(shopQ);
          const matchesVendorProduct = (
            vendorProductsIndexMap[vendor.id] || []
          ).some((p) => p.name.toLowerCase().includes(shopQ));
          if (!matchesShop && !matchesVendorProduct) return false;
        }
        return true;
      })
      .sort((a, b) => a.distance - b.distance);
  }, [
    vendors,
    activeCoords,
    maxDistanceKm,
    selectedCategory,
    vendorCategoriesMap,
    vendorProductsIndexMap,
    shopSearchQuery,
  ]);

  const activeSearchTerm = debouncedSearchQuery.trim();
  const isSearching = activeSearchTerm.length > 0;
  const searchCatalog = dbSearchCatalog ?? products;

  // Aggregate live vendor offer counts and lowest prices for every Master Catalogue item
  const catalogueOfferSummary = useMemo(() => {
    const openVendorIds = new Set(
      vendors
        .filter((v) => {
          if (v.isOpen === false || v.isActive === false) return false;
          if (maxDistanceKm < 50 && !distanceMatchedVendorIds.has(v.id)) {
            return false;
          }
          return true;
        })
        .map((v) => v.id)
    );
    const openOwnerIds = new Set(
      vendors
        .filter((v) => openVendorIds.has(v.id) && v.ownerId)
        .map((v) => v.ownerId)
    );

    const map: Record<string, { minPrice: number | null; shopCount: number }> = {};
    for (const vp of vendorProducts) {
      if (!vp.isAvailable || vp.stock <= 0 || vp.price <= 0) continue;
      if (
        vendors.length > 0 &&
        !openVendorIds.has(vp.vendorId) &&
        !openOwnerIds.has(vp.vendorOwnerId)
      ) {
        continue;
      }
      const cur = map[vp.catalogueId] || { minPrice: null, shopCount: 0 };
      cur.shopCount += 1;
      cur.minPrice =
        cur.minPrice === null ? vp.price : Math.min(cur.minPrice, vp.price);
      map[vp.catalogueId] = cur;
    }
    return map;
  }, [vendorProducts, vendors, maxDistanceKm, distanceMatchedVendorIds]);

  const stockedCatalogueIdSet = useMemo(
    () => new Set(Object.keys(catalogueOfferSummary)),
    [catalogueOfferSummary]
  );

  const availableSubcategories = useMemo(() => {
    if (selectedCategory === 'All' || activeCatalogueItems.length === 0) return [];
    const set = new Set<string>();
    for (const item of activeCatalogueItems) {
      if (item.category.toLowerCase() === selectedCategory.toLowerCase() && item.subcategory) {
        set.add(item.subcategory);
      }
    }
    return Array.from(set);
  }, [activeCatalogueItems, selectedCategory]);

  const filteredCatalogueItems = useMemo(() => {
    if (activeCatalogueItems.length === 0) return [];

    let list: CatalogueItem[];
    if (isSearching) {
      list = searchCatalogueProducts(activeCatalogueItems, activeSearchTerm, {
        category: selectedCategory,
        subcategory: selectedSubcategory,
        stockedCatalogueIds: stockedCatalogueIdSet,
      });
    } else {
      list = activeCatalogueItems.filter((item) => {
        if (
          selectedCategory !== 'All' &&
          item.category.toLowerCase() !== selectedCategory.toLowerCase()
        ) {
          return false;
        }
        if (
          selectedSubcategory !== 'All' &&
          item.subcategory.toLowerCase() !== selectedSubcategory.toLowerCase()
        ) {
          return false;
        }
        return true;
      });
    }

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => {
        const pa = catalogueOfferSummary[a.id]?.minPrice ?? Number.POSITIVE_INFINITY;
        const pb = catalogueOfferSummary[b.id]?.minPrice ?? Number.POSITIVE_INFINITY;
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name);
      });
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => {
        const pa = catalogueOfferSummary[a.id]?.minPrice ?? -1;
        const pb = catalogueOfferSummary[b.id]?.minPrice ?? -1;
        if (pb !== pa) return pb - pa;
        return a.name.localeCompare(b.name);
      });
    } else if (sortBy === 'stock_desc') {
      list = [...list].sort((a, b) => {
        const sa = catalogueOfferSummary[a.id]?.shopCount ?? 0;
        const sb = catalogueOfferSummary[b.id]?.shopCount ?? 0;
        if (sb !== sa) return sb - sa;
        return a.name.localeCompare(b.name);
      });
    } else if (!isSearching) {
      // Featured: items stocked by nearby open shops first, then full curated catalogue
      list = [...list].sort((a, b) => {
        const sa = catalogueOfferSummary[a.id]?.shopCount ?? 0;
        const sb = catalogueOfferSummary[b.id]?.shopCount ?? 0;
        if ((sb > 0 ? 1 : 0) !== (sa > 0 ? 1 : 0)) {
          return (sb > 0 ? 1 : 0) - (sa > 0 ? 1 : 0);
        }
        if (sb !== sa) return sb - sa;
        return a.name.localeCompare(b.name);
      });
    }

    return list;
  }, [
    activeCatalogueItems,
    isSearching,
    activeSearchTerm,
    selectedCategory,
    selectedSubcategory,
    stockedCatalogueIdSet,
    sortBy,
    catalogueOfferSummary,
  ]);

  const filteredProducts = useMemo(() => {
    const getCreatedMillis = (ts: unknown): number =>
      ts && typeof ts === 'object' && 'toMillis' in ts
        ? (ts as { toMillis: () => number }).toMillis()
        : 0;

    let list: Product[];

    if (isSearching) {
      list = searchFirestoreProducts(searchCatalog, activeSearchTerm, {
        category: selectedCategory,
        allowedVendorIds:
          maxDistanceKm < 50 && vendors.length > 0
            ? distanceMatchedVendorIds
            : null,
      });
    } else {
      list = products.filter((p) => {
        if (
          maxDistanceKm < 50 &&
          vendors.length > 0 &&
          !distanceMatchedVendorIds.has(p.vendorId)
        ) {
          return false;
        }
        if (
          selectedCategory !== 'All' &&
          p.category.toLowerCase() !== selectedCategory.toLowerCase()
        ) {
          return false;
        }
        return true;
      });
    }

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'stock_desc') {
      list = [...list].sort((a, b) => {
        const aAvail = a.isAvailable && a.stock > 0 ? 1 : 0;
        const bAvail = b.isAvailable && b.stock > 0 ? 1 : 0;
        if (bAvail !== aAvail) return bAvail - aAvail;
        return b.stock - a.stock;
      });
    } else if (sortBy === 'featured' && !isSearching) {
      list = [...list].sort(
        (a, b) =>
          getCreatedMillis(b.createdAt || b.updatedAt) -
          getCreatedMillis(a.createdAt || a.updatedAt)
      );
    }

    return list;
  }, [
    isSearching,
    searchCatalog,
    activeSearchTerm,
    products,
    vendors.length,
    distanceMatchedVendorIds,
    maxDistanceKm,
    selectedCategory,
    sortBy,
  ]);

  const isMasterCatalogueMode = activeCatalogueItems.length > 0;
  const isUsingLocalCatalog =
    !isMasterCatalogueMode &&
    !isSearching &&
    productsLoaded &&
    catalogueLoaded &&
    products.length === 0;
  const isUsingLocalShops = vendors.length === 0;

  const displayCategories = useMemo(
    () =>
      isUsingLocalCatalog
        ? (['All', ...LOCAL_CATEGORIES] as string[])
        : (['All', ...MARKET_CATEGORIES] as string[]),
    [isUsingLocalCatalog]
  );

  useEffect(() => {
    if (!displayCategories.includes(selectedCategory)) {
      setSelectedCategory('All');
      setSelectedSubcategory('All');
    }
  }, [displayCategories, selectedCategory]);

  const filteredLocalProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const catLower = selectedCategory.toLowerCase();
    const featuredIds = new Set([
      'stat-reynolds-pen',
      'stat-notebook-200',
      'kir-aashirvaad-atta',
      'veg-tomato',
      'snk-maggi',
      'snk-lays-classic',
      'mob-usbc-cable',
      'chm-sanitizer',
    ]);

    let list = LOCAL_PRODUCTS.filter((p) => {
      const shop = getShopById(p.shopId);
      if (selectedCategory !== 'All') {
        if (!shop || shop.category.toLowerCase() !== catLower) return false;
      } else if (!q) {
        if (!featuredIds.has(p.id)) return false;
      }

      if (q) {
        const matches =
          p.name.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.unit.toLowerCase().includes(q) ||
          (shop?.name.toLowerCase().includes(q) ?? false) ||
          (shop?.category.toLowerCase().includes(q) ?? false);
        if (!matches) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === 'stock_desc') {
      list = [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock));
    }

    return list;
  }, [selectedCategory, searchQuery, sortBy]);

  const filteredLocalShops = useMemo(() => {
    const catLower = selectedCategory.toLowerCase();
    const shopQ = shopSearchQuery.trim().toLowerCase();
    return LOCAL_SHOPS.filter((shop) => {
      if (selectedCategory !== 'All' && shop.category.toLowerCase() !== catLower) {
        return false;
      }
      if (shopQ) {
        const matches =
          shop.name.toLowerCase().includes(shopQ) ||
          shop.category.toLowerCase().includes(shopQ) ||
          shop.area.toLowerCase().includes(shopQ) ||
          shop.shortDescription.toLowerCase().includes(shopQ);
        if (!matches) return false;
      }
      return true;
    });
  }, [selectedCategory, shopSearchQuery]);

  const selectedVendor = useMemo(
    () =>
      vendors.find(
        (v) => v.id === selectedVendorId || v.ownerId === selectedVendorId
      ) || null,
    [vendors, selectedVendorId]
  );

  const selectedVendorProducts = useMemo(() => {
    if (!selectedVendor) return [];
    const getCreatedMillis = (ts: unknown): number =>
      ts && typeof ts === 'object' && 'toMillis' in ts
        ? (ts as { toMillis: () => number }).toMillis()
        : 0;

    const catalogueOffersForVendor: Product[] = vendorProducts
      .filter(
        (vp) =>
          (vp.vendorId === selectedVendor.id ||
            (Boolean(selectedVendor.ownerId) &&
              vp.vendorOwnerId === selectedVendor.ownerId)) &&
          Boolean(catalogueMap[vp.catalogueId]) &&
          catalogueMap[vp.catalogueId].isActive !== false
      )
      .map((vp) => productMap[vp.id])
      .filter((p): p is Product => Boolean(p));

    const legacyProductsForVendor = products.filter(
      (p) =>
        p.vendorId === selectedVendor.id ||
        (!vendorIdSet.has(p.vendorId) &&
          Boolean(selectedVendor.ownerId) &&
          p.vendorOwnerId === selectedVendor.ownerId)
    );

    return [...catalogueOffersForVendor, ...legacyProductsForVendor].sort(
      (a, b) =>
        getCreatedMillis(b.createdAt || b.updatedAt) -
        getCreatedMillis(a.createdAt || a.updatedAt)
    );
  }, [products, vendorProducts, catalogueMap, productMap, selectedVendor, vendorIdSet]);

  const selectedVendorReviews = useMemo(
    () =>
      selectedVendor
        ? reviews.filter((r) => r.vendorId === selectedVendor.id)
        : [],
    [reviews, selectedVendor]
  );

  const cartQtyMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of cartItems) {
      map[item.productId] = item.quantity;
    }
    return map;
  }, [cartItems]);

  const cartGroupedByVendor = useMemo(() => {
    const groups: Record<
      string,
      { vendorId: string; vendorOwnerId: string; vendorName: string; items: CartItem[] }
    > = {};
    for (const item of cartItems) {
      if (!groups[item.vendorId]) {
        groups[item.vendorId] = {
          vendorId: item.vendorId,
          vendorOwnerId: item.vendorOwnerId,
          vendorName: item.vendorName,
          items: [],
        };
      }
      groups[item.vendorId].items.push(item);
    }
    return Object.values(groups);
  }, [cartItems]);

  const reviewedOrderIds = useMemo(
    () => new Set(reviews.map((r) => r.orderId)),
    [reviews]
  );

  const addCartItemWithSingleVendorCheck = async (
    nextItem: CartItem,
    maxStock: number
  ) => {
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }

    if (
      cartItems.length > 0 &&
      cartItems.some((existing) => existing.vendorId !== nextItem.vendorId)
    ) {
      setCartConflict({
        currentVendorName: cartItems[0].vendorName,
        currentCount: cartItems.reduce((sum, i) => sum + i.quantity, 0),
        nextVendorName: nextItem.vendorName,
        nextItem,
      });
      return;
    }

    const existing = cartItems.find((i) => i.productId === nextItem.productId);
    const nextItems = existing
      ? cartItems.map((i) =>
          i.productId === nextItem.productId
            ? {
                ...i,
                name: nextItem.name,
                price: nextItem.price,
                unit: nextItem.unit,
                quantity: Math.min(50, maxStock, i.quantity + 1),
              }
            : i
        )
      : [...cartItems, nextItem];

    await onUpdateCart(nextItems);
  };

  const handleChooseVendorOffer = async (
    offer: VendorProduct,
    item: CatalogueItem,
    vendor: VendorShop
  ) => {
    if (!offer.isAvailable || offer.stock <= 0 || offer.price <= 0) return;
    await addCartItemWithSingleVendorCheck(
      {
        productId: offer.id,
        vendorProductId: offer.id,
        catalogueId: item.id,
        offerSource: 'vendorProducts',
        vendorId: vendor.id,
        vendorOwnerId: vendor.ownerId,
        vendorName: vendor.shopName,
        name: item.name,
        price: offer.price,
        unit: item.unit,
        quantity: 1,
        imageUrl: item.imageUrl || GENERATED_ASSETS.productBasket,
      },
      offer.stock
    );
  };

  const handleAddToCart = async (product: Product) => {
    if (product.stock <= 0 || !product.isAvailable) return;
    const sourceMeta = offerSourceById[product.id];
    const targetVendor = vendorMap[product.vendorId];
    await addCartItemWithSingleVendorCheck(
      {
        productId: product.id,
        ...(sourceMeta?.offerSource === 'vendorProducts'
          ? {
              vendorProductId: product.id,
              catalogueId: sourceMeta.catalogueId,
              offerSource: 'vendorProducts' as const,
            }
          : { offerSource: 'products' as const }),
        vendorId: targetVendor ? targetVendor.id : product.vendorId,
        vendorOwnerId: targetVendor ? targetVendor.ownerId : product.vendorOwnerId,
        vendorName: targetVendor ? targetVendor.shopName : product.vendorName,
        name: product.name,
        price: product.price,
        unit: product.unit,
        quantity: 1,
        imageUrl: product.imageUrl || GENERATED_ASSETS.productBasket,
      },
      product.stock
    );
  };

  const handleConfirmSwitchShop = async () => {
    if (!cartConflict) return;
    const chosen = cartConflict.nextItem;
    setCartConflict(null);
    await onUpdateCart([chosen]);
  };

  const handleStepCart = async (productId: string, delta: number) => {
    const prod = productMap[productId];
    if (delta > 0 && (!prod || !prod.isAvailable || prod.stock <= 0)) {
      return;
    }
    const maxStock = prod ? Math.min(50, prod.stock) : 50;
    const nextItems = cartItems
      .map((item) => {
        if (item.productId !== productId) return item;
        const nextQty = Math.min(maxStock, item.quantity + delta);
        return prod
          ? {
              ...item,
              name: prod.name,
              price: prod.price,
              unit: prod.unit,
              quantity: nextQty,
            }
          : { ...item, quantity: nextQty };
      })
      .filter((item) => item.quantity > 0);
    await onUpdateCart(nextItems);
  };

  const handleSetCartQuantity = async (productId: string, quantity: number) => {
    const prod = productMap[productId];
    const maxStock = prod ? Math.min(50, prod.stock) : 50;
    const clamped = Math.max(0, Math.min(maxStock, quantity));
    const nextItems = cartItems
      .map((item) =>
        item.productId === productId
          ? {
              ...item,
              ...(prod
                ? { name: prod.name, price: prod.price, unit: prod.unit }
                : {}),
              quantity: clamped,
            }
          : item
      )
      .filter((item) => item.quantity > 0);
    await onUpdateCart(nextItems);
  };

  const handleRemoveFromCart = async (productId: string) => {
    const nextItems = cartItems.filter((item) => item.productId !== productId);
    await onUpdateCart(nextItems);
  };

  const handleClearCart = async () => {
    setCheckoutError(null);
    await onUpdateCart([]);
  };

  const handleClearSearch = () => {
    updateSearchValue('');
    setDebouncedSearchQuery('');
    setDbSearchCatalog(null);
    setSearchDbError(null);
  };

  const fetchAiRecommendations = async (overrideInterests?: string[]) => {
    if (products.length === 0) return;
    setLoadingRecs(true);
    setRecsError(null);
    const activeInterests = [
      ...(overrideInterests ?? selectedInterests),
      ...(customInterest.trim() ? [customInterest.trim()] : []),
    ];
    try {
      const res = await fetch('/api/ai/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interests: activeInterests,
          selectedCategory,
          searchQuery: searchQuery.trim(),
          cartNames: cartItems.map((c) => c.name),
          recentOrders: orders.flatMap((o) => o.items.map((i) => i.name)).slice(0, 8),
          products,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        productIds?: string[];
        reason?: string;
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.isJson) {
        setRecsError(
          parsed.errorMessage ||
            parsed.data?.error ||
            'Unable to fetch AI recommendations.'
        );
        return;
      }
      if (Array.isArray(parsed.data?.productIds)) {
        setAiRecs({
          ids: parsed.data.productIds,
          reason: parsed.data.reason || 'Picked from nearby shops.',
        });
      }
    } catch {
      setRecsError('Network error while loading recommendations.');
    } finally {
      setLoadingRecs(false);
    }
  };

  const toggleInterestAndFetch = (label: string) => {
    const next = selectedInterests.includes(label)
      ? selectedInterests.filter((item) => item !== label)
      : [...selectedInterests, label];
    setSelectedInterests(next);
    void fetchAiRecommendations(next);
  };

  const handleCheckoutVendor = async (group: {
    vendorId: string;
    vendorOwnerId: string;
    vendorName: string;
    items: CartItem[];
  }) => {
    if (!firebaseUser || !profile) {
      onOpenAuth();
      return;
    }

    const addr = (
      checkoutAddress ??
      privateInfo?.savedAddress ??
      browseLocation.address
    )
      .trim()
      .slice(0, FIELD_LIMITS.ADDRESS_MAX);

    if (addr.length < 3) {
      setCheckoutError('Please enter a valid delivery street address.');
      return;
    }

    setPlacingVendorId(group.vendorId);
    setCheckoutError(null);

    try {
      const orderId = makeId('ord');
      const createdOrder = await runTransaction(db, async (tx) => {
        const vendorDocSnap = await tx.get(doc(db, 'vendors', group.vendorId));
        const liveVendor = vendorDocSnap.exists()
          ? (vendorDocSnap.data() as VendorShop)
          : vendorMap[group.vendorId];
        if (liveVendor && liveVendor.isOpen === false) {
          throw new Error(
            `${group.vendorName} is currently closed for new orders.`
          );
        }

        const resolvedDeliveryFee =
          liveVendor &&
          typeof liveVendor.deliveryFee === 'number' &&
          Number.isFinite(liveVendor.deliveryFee) &&
          liveVendor.deliveryFee >= 0
            ? liveVendor.deliveryFee
            : DELIVERY_FEE;

        const validatedItems: Array<{
          productId: string;
          vendorProductId?: string;
          catalogueId?: string;
          offerSource: 'vendorProducts' | 'products';
          name: string;
          imageUrl?: string;
          price: number;
          unit: string;
          quantity: number;
        }> = [];

        for (const item of group.items) {
          const isOffer =
            item.offerSource === 'vendorProducts' || Boolean(item.vendorProductId);

          if (isOffer) {
            const offerId = item.vendorProductId || item.productId;
            const oSnap = await tx.get(doc(db, 'vendorProducts', offerId));
            if (!oSnap.exists()) {
              throw new Error(
                `"${item.name}" is no longer available from ${group.vendorName}. Please remove it from your basket.`
              );
            }
            const freshOffer = oSnap.data() as VendorProduct;
            if (freshOffer.vendorId !== group.vendorId) {
              throw new Error(`"${item.name}" does not belong to ${group.vendorName}.`);
            }
            if (!freshOffer.isAvailable || freshOffer.stock <= 0) {
              throw new Error(
                `"${item.name}" is currently out of stock. Please remove it from your basket.`
              );
            }
            if (freshOffer.stock < item.quantity) {
              throw new Error(
                `"${item.name}" only has ${freshOffer.stock} left in stock. Please lower the quantity in your basket.`
              );
            }

            const catSnap = await tx.get(
              doc(db, 'catalogue', freshOffer.catalogueId)
            );
            const catItem = catSnap.exists()
              ? (catSnap.data() as CatalogueItem)
              : catalogueMap[freshOffer.catalogueId];
            if (catItem && catItem.isActive === false) {
              throw new Error(
                `"${catItem.name}" has been deactivated in the Mohalla Mart catalogue.`
              );
            }

            validatedItems.push({
              productId: offerId,
              vendorProductId: offerId,
              catalogueId: freshOffer.catalogueId,
              offerSource: 'vendorProducts',
              name: catItem?.name || item.name,
              ...(catItem?.imageUrl || item.imageUrl
                ? { imageUrl: catItem?.imageUrl || item.imageUrl }
                : {}),
              price: freshOffer.price,
              unit: catItem?.unit || item.unit,
              quantity: item.quantity,
            });
          } else {
            const pSnap = await tx.get(doc(db, 'products', item.productId));
            if (!pSnap.exists()) {
              throw new Error(
                `"${item.name}" is no longer listed. Please remove it from your basket.`
              );
            }
            const fresh = pSnap.data() as Product;
            if (fresh.vendorId !== group.vendorId) {
              throw new Error(
                `"${fresh.name}" does not belong to ${group.vendorName}.`
              );
            }
            if (!fresh.isAvailable || fresh.stock <= 0) {
              throw new Error(
                `"${fresh.name}" is currently out of stock. Please remove it from your basket.`
              );
            }
            if (fresh.stock < item.quantity) {
              throw new Error(
                `"${fresh.name}" only has ${fresh.stock} left in stock. Please lower the quantity in your basket.`
              );
            }

            validatedItems.push({
              productId: item.productId,
              offerSource: 'products',
              name: fresh.name,
              ...(fresh.imageUrl || item.imageUrl
                ? { imageUrl: fresh.imageUrl || item.imageUrl }
                : {}),
              price: fresh.price,
              unit: fresh.unit,
              quantity: item.quantity,
            });
          }
        }

        const subtotal =
          Math.round(
            validatedItems.reduce(
              (sum, entry) => sum + entry.price * entry.quantity,
              0
            ) * 100
          ) / 100;
        const totalAmount =
          Math.round((subtotal + resolvedDeliveryFee) * 100) / 100;

        const orderDoc: Record<string, unknown> = {
          id: orderId,
          customerId: firebaseUser.uid,
          customerName: profile.displayName,
          vendorId: group.vendorId,
          vendorOwnerId: liveVendor?.ownerId || group.vendorOwnerId,
          vendorName: liveVendor?.shopName || group.vendorName,
          items: validatedItems,
          subtotal,
          deliveryFee: resolvedDeliveryFee,
          totalAmount,
          deliveryAddress: addr,
          deliveryLat: activeCoords.lat,
          deliveryLng: activeCoords.lng,
          customerPhone: (checkoutPhone ?? privateInfo?.phone ?? '').trim().slice(0, 30),
          status: 'pending_payment',
          paymentStatus: 'unpaid',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        tx.set(doc(db, 'orders', orderId), orderDoc);
        return orderDoc;
      }).catch((err) => {
        if (
          err instanceof Error &&
          !err.message.includes('Missing or insufficient permissions')
        ) {
          throw err;
        }
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
        throw err;
      });

      // Remove checked-out vendor items from cart
      const remaining = cartItems.filter((i) => i.vendorId !== group.vendorId);
      await onUpdateCart(remaining);

      onCloseCart();
      onChangeSection('orders');

      onStartPayment({
        ...(createdOrder as unknown as Order),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Unable to place order.'
      );
    } finally {
      setPlacingVendorId(null);
    }
  };

  const handleCancelOrder = async (order: Order) => {
    if (cancellingOrderId === order.id) return;
    setCancellingOrderId(order.id);
    setOrderActionError(null);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      if (order.status === 'placed' && profile) {
        const notifId = makeId('notif');
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: order.vendorOwnerId,
          title: 'Order Cancelled by Customer',
          message: `${profile.displayName} cancelled order ${order.id} before acceptance.`,
          type: 'order',
          relatedId: order.id,
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes('Missing or insufficient permissions')
      ) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
      }
      console.error('Cancel order failed:', err);
      setOrderActionError(
        err instanceof Error ? err.message : 'Unable to cancel this order.'
      );
    } finally {
      setCancellingOrderId(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !reviewOrder) return;
    const comment = reviewComment.trim().slice(0, FIELD_LIMITS.REVIEW_COMMENT_MAX);
    if (comment.length < 2) {
      setReviewError('Please enter at least 2 characters for your review.');
      return;
    }

    setSubmittingReview(true);
    setReviewError(null);
    try {
      const reviewId = makeId('rev');
      const batch = writeBatch(db);
      batch.set(doc(db, 'reviews', reviewId), {
        id: reviewId,
        orderId: reviewOrder.id,
        vendorId: reviewOrder.vendorId,
        customerId: firebaseUser.uid,
        customerName: profile.displayName,
        rating: reviewRating,
        comment,
        createdAt: serverTimestamp(),
      });
      const notifId = makeId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: reviewOrder.vendorOwnerId,
        title: `New ${reviewRating}-Star Review`,
        message: `${profile.displayName} rated ${reviewOrder.vendorName}: "${comment.slice(0, 90)}"`,
        type: 'system',
        relatedId: reviewOrder.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      setReviewOrder(null);
      setReviewComment('');
      setReviewRating(5);
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes('Missing or insufficient permissions')
      ) {
        handleFirestoreError(err, OperationType.CREATE, 'reviews');
      }
      console.error('Submit review failed:', err);
      setReviewError(
        err instanceof Error ? err.message : 'Could not submit your review.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  // --- Shop Detail View ---
  if (selectedVendor) {
    const stat = vendorStats[selectedVendor.id];
    const safeCoords = getSafeVendorCoords(selectedVendor);
    const dist = haversineKm(
      activeCoords.lat,
      activeCoords.lng,
      safeCoords.lat,
      safeCoords.lng
    );

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8">
        <button
          type="button"
          onClick={() => onSelectVendorId(null)}
          className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 -ml-2 sm:-ml-3 text-sm font-semibold text-slate-700 hover:text-emerald-700 hover:bg-white rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Marketplace
        </button>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-[196px] sm:h-auto sm:min-h-[260px]">
            <img
              src={selectedVendor.imageUrl || GENERATED_ASSETS.shopGreens}
              alt={selectedVendor.shopName}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = GENERATED_ASSETS.shopGreens;
              }}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">{selectedVendor.category}</span>
                <span aria-hidden="true">·</span>
                <span>{selectedVendor.neighborhood}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formatDistanceKm(dist)}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    selectedVendor.isOpen
                      ? 'text-emerald-700 font-semibold'
                      : 'text-slate-500 font-medium'
                  }
                >
                  {selectedVendor.isOpen ? 'Open for orders' : 'Currently closed'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 tracking-tight">
                {selectedVendor.shopName}
              </h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed max-w-2xl">
                {selectedVendor.description ||
                  'Trusted neighbourhood storefront delivering fresh essentials straight to your doorstep.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  {selectedVendor.address}
                </span>
                {stat ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {stat.avg} ({stat.count} {stat.count === 1 ? 'review' : 'reviews'})
                  </span>
                ) : (
                  <span className="text-slate-500 font-medium">No reviews yet</span>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700 tabular-nums">
                {selectedVendorProducts.length} products listed
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {typeof selectedVendor.deliveryFee === 'number' &&
                selectedVendor.deliveryFee === 0
                  ? 'Free neighbourhood delivery'
                  : `Delivery ${formatINR(selectedVendor.deliveryFee ?? DELIVERY_FEE)}`}
                {typeof selectedVendor.estimatedDeliveryMins === 'number' &&
                selectedVendor.estimatedDeliveryMins > 0
                  ? ` · Est. ~${selectedVendor.estimatedDeliveryMins} mins`
                  : ''}
              </span>
            </div>
          </div>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Shop Inventory
          </h2>
          {selectedVendorProducts.length === 0 ? (
            <div className="p-8 rounded-2xl border border-slate-200 bg-white text-center text-sm text-slate-500">
              This shop has not listed any products yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
              {selectedVendorProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  qtyInCart={cartQtyMap[product.id] || 0}
                  onAdd={() => void handleAddToCart(product)}
                  onStep={(d) => void handleStepCart(product.id, d)}
                  onInspect={() => setActiveProduct(product)}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4 pt-4 border-t border-slate-200/80">
          <h2 className="font-display text-xl font-bold text-slate-900">
            Customer Reviews ({selectedVendorReviews.length})
          </h2>
          {selectedVendorReviews.length === 0 ? (
            <p className="text-sm text-slate-500">
              No reviews yet. Complete an order from this shop to leave the first rating.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {selectedVendorReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-white space-y-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      {rev.customerName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {rev.rating}/5
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {rev.comment}
                  </p>
                  <div className="text-xs text-slate-400">
                    {formatDateTime(rev.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {activeProduct && (
          <ProductDetailModal
            product={activeProduct}
            qtyInCart={cartQtyMap[activeProduct.id] || 0}
            onClose={() => setActiveProduct(null)}
            onAdd={() => void handleAddToCart(activeProduct)}
            onStep={(d) => void handleStepCart(activeProduct.id, d)}
          />
        )}

        {cartConflict && (
          <CartSwitchConflictModal
            conflict={cartConflict}
            onKeepCurrent={() => setCartConflict(null)}
            onStartFresh={() => void handleConfirmSwitchShop()}
          />
        )}
      </div>
    );
  }

  return (
    <>
      {activeSection === 'orders' ? (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                My Orders &amp; Live Tracking
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Track preparation, delivery partner progress, and verified payment receipts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeSection('discover')}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-xl transition-colors cursor-pointer"
            >
              Browse Marketplace
            </button>
          </div>

          {!firebaseUser ? (
            <div className="p-8 sm:p-10 rounded-2xl border border-slate-200 bg-white text-center space-y-3 shadow-2xs">
              <p className="text-sm text-slate-600">
                Sign in with your Google account to view your orders and live delivery tracking.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                Sign In to Continue
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 sm:p-12 rounded-2xl border border-slate-200 bg-white text-center space-y-3 shadow-2xs">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium text-slate-700">
                You haven&apos;t placed any neighbourhood orders yet.
              </p>
              <button
                type="button"
                onClick={() => onChangeSection('discover')}
                className="min-h-[44px] px-5 py-2.5 text-sm font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                Explore Nearby Shops
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {orderActionError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-red-700">
                  <span>{orderActionError}</span>
                  <button
                    type="button"
                    onClick={() => setOrderActionError(null)}
                    className="underline font-semibold cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
              {orders.map((order) => {
                const shop = vendors.find((v) => v.id === order.vendorId);
                const stepIdx = ORDER_STEPS.findIndex((s) => s.key === order.status);
                const isActiveDelivery =
                  order.status === 'ready_for_pickup' ||
                  order.status === 'out_for_delivery';

                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 space-y-5 shadow-2xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono">{order.id}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDateTime(order.createdAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              order.paymentStatus === 'paid'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {order.paymentStatus === 'paid'
                              ? 'Payment Verified'
                              : 'Payment Pending'}
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-bold text-slate-900 mt-1">
                          {order.vendorName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 break-words">
                          Deliver to: {order.deliveryAddress}
                        </p>
                      </div>

                      <div className="text-left sm:text-right">
                        <div className="font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                          {formatINR(order.totalAmount)}
                        </div>
                        <div className="text-xs font-medium text-emerald-700 capitalize mt-0.5">
                          {order.status.replace(/_/g, ' ')}
                        </div>
                      </div>
                    </div>

                    {order.status !== 'rejected' &&
                      order.status !== 'cancelled' &&
                      order.status !== 'pending_payment' && (
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-2">
                          {ORDER_STEPS.map((st, idx) => {
                            const done = stepIdx >= idx;
                            return (
                              <div key={st.key} className="space-y-1.5">
                                <div
                                  className={`h-2 rounded-full transition-colors ${
                                    done ? 'bg-[#0C831F]' : 'bg-slate-200'
                                  }`}
                                />
                                <div
                                  className={`text-[11px] truncate ${
                                    done
                                      ? 'font-semibold text-emerald-800'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {st.label}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                    <div className="border-t border-slate-100 pt-3 text-xs text-slate-700 space-y-1.5">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between gap-2 tabular-nums">
                          <span className="truncate">
                            {it.quantity} × {it.name} ({it.unit})
                          </span>
                          <span className="font-mono font-medium shrink-0">
                            {formatINR(it.price * it.quantity)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between text-slate-500 pt-1 tabular-nums">
                        <span>Delivery Fee</span>
                        <span className="font-mono">{formatINR(order.deliveryFee)}</span>
                      </div>
                    </div>

                    {isActiveDelivery && (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3 py-2">
                          <Truck className="w-4 h-4 shrink-0" />
                          <span>
                            {order.deliveryPartnerName
                              ? `Delivery Partner: ${order.deliveryPartnerName}`
                              : 'Waiting for delivery partner pickup'}
                          </span>
                        </div>
                        <DeliveryRouteMap
                          pickupLat={shop?.lat}
                          pickupLng={shop?.lng}
                          pickupLabel={order.vendorName}
                          dropoffLat={order.deliveryLat}
                          dropoffLng={order.deliveryLng}
                          dropoffLabel={order.deliveryAddress}
                        />
                      </div>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-slate-100">
                      {(order.status === 'pending_payment' ||
                        order.status === 'placed') && (
                        <button
                          type="button"
                          disabled={cancellingOrderId === order.id}
                          onClick={() => void handleCancelOrder(order)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl cursor-pointer disabled:opacity-50 text-center"
                        >
                          {cancellingOrderId === order.id
                            ? 'Cancelling...'
                            : 'Cancel Order'}
                        </button>
                      )}
                      {order.status === 'pending_payment' && (
                        <button
                          type="button"
                          onClick={() => onStartPayment(order)}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Complete Payment
                        </button>
                      )}
                      {order.status === 'delivered' &&
                        !reviewedOrderIds.has(order.id) && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewError(null);
                              setReviewOrder(order);
                            }}
                            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-900 bg-amber-100/80 hover:bg-amber-200/80 rounded-xl cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                            Rate &amp; Review Shop
                          </button>
                        )}
                      {order.status === 'delivered' &&
                        reviewedOrderIds.has(order.id) && (
                          <span className="inline-flex items-center justify-center sm:justify-start gap-1 text-xs text-emerald-700 font-semibold min-h-[36px]">
                            <CheckCircle2 className="w-4 h-4" />
                            Review Submitted
                          </span>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="pb-6 sm:pb-12">
          {/* Mobile Search Bar Trigger (opens dedicated full-screen SearchOverlay) */}
          {(activeSection === 'discover' || activeSection === 'categories') && (
            <div className="md:hidden page-width pt-3">
              <button
                type="button"
                onClick={() => setSearchOverlayOpen(true)}
                className="w-full h-[46px] px-3.5 rounded-xl bg-[var(--muted)] border border-[var(--border)] flex items-center gap-2.5 text-left cursor-pointer active:scale-[0.995] transition-transform"
              >
              <Search className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span className="text-sm text-[var(--muted-foreground)] truncate flex-1">
                {searchQuery.trim()
                  ? searchQuery
                  : 'Search milk, butter, rice, atta...'}
              </span>
              {searchQuery.trim() && (
                <span className="text-[11px] font-semibold text-[var(--primary)] shrink-0">
                  Edit
                </span>
              )}
            </button>
            </div>
          )}

          {/* Direct Firestore Search Status Bar (shown while searching inline on desktop) */}
          {isSearching && (
            <div className="page-width pt-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--forest)] bg-[var(--secondary)] border border-[var(--border)] rounded-[10px] px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  {searchingDb ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--primary)] shrink-0" />
                  ) : (
                    <Search className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                  )}
                  <span className="truncate">
                    {searchingDb &&
                    filteredCatalogueItems.length === 0 &&
                    filteredProducts.length === 0
                      ? `Searching Mohalla Mart catalogue for “${activeSearchTerm}”...`
                      : `${
                          isMasterCatalogueMode
                            ? filteredCatalogueItems.length + filteredProducts.length
                            : filteredProducts.length
                        } ${
                          (isMasterCatalogueMode
                            ? filteredCatalogueItems.length + filteredProducts.length
                            : filteredProducts.length) === 1
                            ? 'product'
                            : 'products'
                        } found for “${activeSearchTerm}”`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="min-h-[32px] px-2.5 rounded-[6px] bg-white border border-[var(--border)] hover:border-[var(--primary)] font-semibold shrink-0 cursor-pointer text-[var(--primary)]"
                >
                  Clear Search
                </button>
              </div>
              {searchDbError && (
                <div className="flex items-center justify-between gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-[8px] px-3.5 py-2">
                  <span>{searchDbError}</span>
                  <button
                    type="button"
                    onClick={() => setSearchDbError(null)}
                    className="underline font-semibold shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reference-Exact Hero Banner (compact & clean on mobile, full on desktop) */}
          {activeSection === 'discover' && !isSearching && (
            <section className="page-width mt-3 sm:mt-6">
              <div className="hero-surface hero-fade-overlay min-h-[164px] sm:min-h-[320px] flex items-center">
                <img
                  src={GENERATED_ASSETS.heroCream}
                  alt="Mohalla Mart fresh groceries in a woven cotton bag"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-[76%_center] sm:object-right"
                />

                <div className="relative z-10 w-full md:max-w-[55%] p-4 sm:p-9 lg:px-10 lg:py-9">
                  <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] border border-[var(--primary)]/20 bg-white/60 text-[var(--forest)] text-[11px] font-semibold tracking-wide uppercase mb-4">
                    <Leaf className="w-3 h-3 text-[var(--primary)]" />
                    <span>FRESH FINDS. LOCAL LOVE.</span>
                  </div>

                  <h1 className="font-display text-[20px] sm:text-[36px] lg:text-[42px] font-extrabold text-[var(--forest)] leading-[1.15] tracking-tight max-w-[230px] sm:max-w-none">
                    Your Neighbourhood,
                    <br />
                    Your Marketplace.
                  </h1>

                  <p className="text-[var(--forest)]/90 text-xs sm:text-[13px] leading-[1.55] sm:leading-[1.75] max-w-[230px] sm:max-w-[345px] mt-1.5 sm:mt-3.5 mb-3 sm:mb-5">
                    Fresh groceries &amp; daily essentials from trusted neighbourhood shops.
                  </p>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById('discover-products-section')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="min-h-[40px] sm:h-11 px-4 sm:px-6 rounded-xl sm:rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <span>Shop now</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {onOpenLocalMarket && (
                      <button
                        type="button"
                        onClick={() => onOpenLocalMarket()}
                        className="hidden sm:inline-flex h-11 px-4 rounded-[8px] bg-white/85 hover:bg-white text-[var(--forest)] border border-[var(--primary)]/25 text-xs font-semibold items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Store className="w-3.5 h-3.5 text-[var(--primary)]" />
                        <span>
                          {vendors.length > 0
                            ? `Browse Local Shops (${vendors.length})`
                            : 'Browse 6 Local Shops'}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="hidden sm:flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-4 text-[10px] font-medium text-[var(--forest)]">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-[var(--primary)]" />
                      Local stores you trust
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-[var(--primary)]" />
                      Freshness, every day
                    </span>
                    <button
                      type="button"
                      onClick={openLocationModal}
                      className="inline-flex items-center gap-1 underline decoration-[var(--primary)]/40 hover:text-[var(--primary)] cursor-pointer"
                    >
                      <MapPin className="w-3 h-3 text-[var(--primary)]" />
                      <span>{browseLocation.neighborhood.split(',')[0]}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 4-Column Benefits Strip (Desktop) */}
              <div className="hidden md:grid border-b border-[var(--border)] py-6 mb-7 grid-cols-4 gap-y-4">
                {[
                  {
                    icon: Store,
                    title: 'Your local favourites',
                    text: 'Real shops. Familiar faces.',
                  },
                  {
                    icon: Leaf,
                    title: 'Fresh & quality assured',
                    text: 'Goodness you can count on.',
                  },
                  {
                    icon: Truck,
                    title: 'Right to your doorstep',
                    text: 'Less errands. More you-time.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Simple & secure',
                    text: 'Shop with peace of mind.',
                  },
                ].map((benefit, idx) => (
                  <div
                    key={benefit.title}
                    className={`flex items-center justify-center gap-3 px-3 ${
                      idx < 3 ? 'border-r border-[var(--border)]' : ''
                    }`}
                  >
                    <benefit.icon className="w-6 h-6 text-[var(--primary)] shrink-0" />
                    <div className="min-w-0">
                      <strong className="block text-xs font-semibold text-[var(--forest)] leading-snug">
                        {benefit.title}
                      </strong>
                      <small className="block text-[10px] text-[var(--muted-foreground)] mt-0.5 leading-snug">
                        {benefit.text}
                      </small>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Page Title Banner when in "Local Shops" tab */}
          {activeSection === 'shops' && (
            <section className="page-width pt-4 sm:pt-7 pb-3 sm:pb-5">
              <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
                <div>
                  <h1 className="font-display text-[20px] sm:text-[30px] font-bold text-[var(--forest)] tracking-tight">
                    Good shops. Great neighbours.
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
                    Explore verified local stores around {browseLocation.neighborhood}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openLocationModal}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--muted)] hover:bg-[var(--secondary)] text-xs font-semibold text-[var(--forest)] cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>{browseLocation.neighborhood.split(',')[0]} · Change</span>
                </button>
              </div>
            </section>
          )}

          {/* Pastel Category Strip (Grid in Categories tab, Horizontal Strip on Discover) */}
          <section
            className={`page-width mb-5 sm:mb-8 ${
              activeSection === 'discover' ? 'mt-5 sm:mt-0' : 'pt-4 sm:pt-7'
            }`}
          >
            <div className="flex items-center justify-between gap-3 mb-3 sm:mb-4">
              <h2 className="font-display text-[17px] sm:text-[22px] font-bold text-[var(--forest)]">
                {activeSection === 'categories'
                  ? 'Shop by Category'
                  : 'What’s on your list?'}
              </h2>
              <button
                type="button"
                onClick={() => updateSelectedCategory('All')}
                className="min-h-[36px] inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                <span>{selectedCategory === 'All' ? 'Explore all' : 'Show all'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div
              className={
                activeSection === 'categories'
                  ? 'grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-[19px]'
                  : 'flex sm:grid sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-[19px] overflow-x-auto no-scrollbar sm:overflow-visible snap-x snap-mandatory -mx-3.5 px-3.5 sm:mx-0 sm:px-0 py-0.5'
              }
            >
              {displayCategories.map((cat, idx) => {
                const active = selectedCategory === cat;
                const tintClass = CATEGORY_TINT_CLASSES[idx % 3];
                const thumb =
                  CATEGORY_IMAGE_MAP[cat] || GENERATED_ASSETS.productBasket;
                const count = isUsingLocalCatalog
                  ? cat === 'All'
                    ? LOCAL_PRODUCTS.length
                    : LOCAL_PRODUCTS.filter(
                        (p) =>
                          getShopById(p.shopId)?.category.toLowerCase() ===
                          cat.toLowerCase()
                      ).length
                  : isMasterCatalogueMode
                    ? cat === 'All'
                      ? activeCatalogueItems.length
                      : activeCatalogueItems.filter(
                          (c) => c.category.toLowerCase() === cat.toLowerCase()
                        ).length
                    : cat === 'All'
                      ? products.length
                      : products.filter(
                          (p) => p.category.toLowerCase() === cat.toLowerCase()
                        ).length;

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => updateSelectedCategory(cat)}
                    className={`group flex flex-col items-center text-center gap-1.5 sm:gap-2 min-w-0 cursor-pointer ${
                      activeSection === 'categories'
                        ? 'w-full'
                        : 'w-[76px] sm:w-auto shrink-0 snap-start'
                    }`}
                  >
                    <div
                      className={`w-full h-[74px] sm:h-[112px] rounded-xl sm:rounded-[8px] flex items-center justify-center overflow-hidden transition-all duration-200 ${tintClass} ${
                        active
                          ? 'ring-2 ring-[var(--primary)] ring-offset-1'
                          : 'border border-[var(--border)]/50'
                      }`}
                    >
                      <img
                        src={thumb}
                        alt={cat === 'All' ? 'All Items' : cat}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-[54px] h-[54px] sm:w-[88px] sm:h-[88px] rounded-lg object-cover shadow-2xs"
                      />
                    </div>
                    <div className="min-w-0 w-full">
                      <span
                        className={`block text-[11px] sm:text-xs font-semibold leading-snug line-clamp-2 ${
                          active ? 'text-[var(--primary)]' : 'text-[var(--foreground)]'
                        }`}
                      >
                        {cat === 'All' ? 'All Items' : cat}
                      </span>
                      <span
                        className={`${
                          activeSection === 'categories' ? 'block' : 'hidden sm:block'
                        } text-[10px] text-[var(--muted-foreground)] tabular-nums mt-0.5`}
                      >
                        {count} items
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2-Column Pastel Promo Strip (Tablet/Desktop only to keep mobile feed clean) */}
          {activeSection === 'discover' && !isSearching && (
            <section className="page-width hidden sm:grid grid-cols-2 gap-5 my-7">
              {(isUsingLocalCatalog
                ? [
                    {
                      eyebrow: 'Straight from the farm',
                      title: 'A little fresher. A lot better.',
                      sub: 'Seasonal fruits & veggies, from local stores.',
                      cta: 'Pick your favourites',
                      cat: 'Fruits & Vegetables',
                      bg: 'bg-[var(--mint)]',
                      img: '/src/assets/images/prod_red_tomatoes_1795800273625.jpg',
                    },
                    {
                      eyebrow: 'Your everyday, sorted',
                      title: 'Small needs. Big convenience.',
                      sub: 'Stock up on the essentials you love.',
                      cta: 'Stock up now',
                      cat: 'Kirana & Groceries',
                      bg: 'bg-[var(--accent)]',
                      img: '/src/assets/images/prod_wheat_atta_rice_1795800272214.jpg',
                    },
                  ]
                : [
                    {
                      eyebrow: 'Straight from the farm',
                      title: 'A little fresher. A lot better.',
                      sub: 'Compare local shops on daily produce & greens.',
                      cta: 'Pick your favourites',
                      cat: 'Fruits & Vegetables',
                      bg: 'bg-[var(--mint)]',
                      img: '/src/assets/images/prod_red_tomatoes_1795800273625.jpg',
                    },
                    {
                      eyebrow: 'Your everyday, sorted',
                      title: 'Small needs. Big convenience.',
                      sub: 'Compare prices on atta, rice, dals & pantry staples.',
                      cta: 'Compare & shop',
                      cat: 'Atta, Rice & Dal',
                      bg: 'bg-[var(--accent)]',
                      img: '/src/assets/images/prod_wheat_atta_rice_1795800272214.jpg',
                    },
                  ]
              ).map((promo) => (
                <button
                  key={promo.cat}
                  type="button"
                  onClick={() => {
                    updateSelectedCategory(promo.cat);
                    document
                      .getElementById('discover-products-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`group rounded-[8px] min-h-[146px] p-6 pr-[148px] relative overflow-hidden text-left border border-[var(--border)]/60 hover:border-[var(--primary)]/50 transition-all cursor-pointer ${promo.bg}`}
                >
                  <div className="relative z-10">
                    <span className="block text-[10px] font-bold uppercase tracking-[1px] text-[var(--primary)]">
                      {promo.eyebrow}
                    </span>
                    <h3 className="font-display text-[21px] font-bold text-[var(--forest)] mt-1 leading-snug">
                      {promo.title}
                    </h3>
                    <p className="text-xs text-[var(--muted-foreground)] mt-1 leading-snug">
                      {promo.sub}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--primary)] mt-2.5 group-hover:underline">
                      <span>{promo.cta}</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                  <img
                    src={promo.img}
                    alt={promo.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-[132px] h-[118px] rounded-[10px] object-cover absolute -bottom-2 right-3 shadow-sm group-hover:scale-[1.03] transition-transform"
                  />
                </button>
              ))}
            </section>
          )}

          {/* Popular Products Grid (shown on Discover & Categories) */}
          {(activeSection === 'discover' || activeSection === 'categories') && (
            <section
              id="discover-products-section"
              className="page-width mb-7 sm:mb-9 space-y-3.5 sm:space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[19px] sm:text-[22px] font-bold text-[var(--forest)] tracking-tight">
                    {isSearching
                      ? `Search results for “${activeSearchTerm}”`
                      : selectedCategory === 'All'
                        ? isMasterCatalogueMode
                          ? 'Mohalla Mart Master Catalogue'
                          : 'Popular in your neighbourhood'
                        : selectedCategory}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[var(--muted-foreground)] mt-1 tabular-nums">
                    {isSearching
                      ? `${
                          isMasterCatalogueMode
                            ? filteredCatalogueItems.length + filteredProducts.length
                            : filteredProducts.length
                        } matching ${
                          (isMasterCatalogueMode
                            ? filteredCatalogueItems.length + filteredProducts.length
                            : filteredProducts.length) === 1
                            ? 'product'
                            : 'products'
                        } found`
                      : isUsingLocalCatalog
                        ? `Everyday favourites · ${filteredLocalProducts.length} local items`
                        : isMasterCatalogueMode
                          ? `Compare shops on ${filteredCatalogueItems.length} curated catalogue essentials`
                          : `Everyday favourites · ${filteredProducts.length} live items`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isAdminUser && onOpenAdminCatalogue && (
                    <button
                      type="button"
                      onClick={onOpenAdminCatalogue}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-[8px] cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Manage Catalogue</span>
                    </button>
                  )}
                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as
                          | 'featured'
                          | 'price_asc'
                          | 'price_desc'
                          | 'stock_desc'
                      )
                    }
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] bg-white border border-[var(--border)] rounded-[8px] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                  >
                    <option value="featured">
                      {isSearching ? 'Sort: Best Match' : 'Sort: Featured'}
                    </option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="stock_desc">Available in Shops First</option>
                  </select>
                  {products.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowAiPicks((prev) => !prev);
                        if (!aiRecs && !loadingRecs) {
                          void fetchAiRecommendations();
                        }
                      }}
                      disabled={loadingRecs}
                      className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-[8px] transition-colors cursor-pointer disabled:opacity-50 ${
                        showAiPicks
                          ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                          : 'text-[var(--forest)] bg-[var(--accent)] hover:bg-[var(--sunshine)] border-[var(--border)]'
                      }`}
                    >
                      {loadingRecs ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles
                          className={`w-3.5 h-3.5 ${
                            showAiPicks ? 'text-[var(--sunshine)]' : 'text-[var(--primary)]'
                          }`}
                        />
                      )}
                      AI Picks
                    </button>
                  )}
                  {onOpenLocalMarket && !isSearching && (
                    <button
                      type="button"
                      onClick={() => onOpenLocalMarket()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline px-1 cursor-pointer"
                    >
                      <span>View all</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {isAdminUser && !isMasterCatalogueMode && onOpenAdminCatalogue && (
                <div className="rounded-[10px] border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-emerald-950">
                    Central Master Catalogue has 0 published items in Firestore right now. Sync all curated products to enable multi-vendor comparison across categories.
                  </span>
                  <button
                    type="button"
                    onClick={onOpenAdminCatalogue}
                    className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                  >
                    Open &amp; Sync Master Catalogue
                  </button>
                </div>
              )}

              {/* Subcategory Pills when viewing a specific Master Catalogue category */}
              {isMasterCatalogueMode && availableSubcategories.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {['All', ...availableSubcategories].map((sub) => {
                    const active = selectedSubcategory === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => setSelectedSubcategory(sub)}
                        className={`px-3 min-h-[34px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--primary)] text-white'
                            : 'bg-[var(--muted)] text-[var(--foreground)] border border-[var(--border)] hover:border-[var(--primary)]'
                        }`}
                      >
                        {sub === 'All' ? `All ${selectedCategory}` : sub}
                      </button>
                    );
                  })}
                </div>
              )}

              {isMasterCatalogueMode ? (
                filteredCatalogueItems.length === 0 && filteredProducts.length === 0 ? (
                  <div className="p-8 sm:p-10 rounded-[10px] border border-[var(--border)] bg-white text-center space-y-3">
                    <div className="w-11 h-11 rounded-[10px] bg-[var(--muted)] text-[var(--muted-foreground)] flex items-center justify-center mx-auto">
                      <Search className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-[var(--forest)]">
                        No products found
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
                        {isSearching
                          ? `No products matched “${activeSearchTerm}”`
                          : 'No catalogue products matched your selected filters.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleClearSearch();
                        updateSelectedCategory('All');
                        setMaxDistanceKm(50);
                      }}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {filteredCatalogueItems.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-[15px]">
                        {filteredCatalogueItems.map((catItem) => {
                          const summary = catalogueOfferSummary[catItem.id] || {
                            minPrice: null,
                            shopCount: 0,
                          };
                          return (
                            <CatalogueProductCard
                              key={catItem.id}
                              item={catItem}
                              shopCount={summary.shopCount}
                              minPrice={summary.minPrice}
                              onCompare={() => setComparingCatalogueItem(catItem)}
                            />
                          );
                        })}
                      </div>
                    )}

                    {filteredProducts.length > 0 && (
                      <div className="space-y-3 pt-2 border-t border-[var(--border)]/70">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm sm:text-base font-bold text-[var(--forest)]">
                            Direct Shop Listings
                          </h3>
                          <span className="text-xs text-[var(--muted-foreground)] tabular-nums">
                            {filteredProducts.length}{' '}
                            {filteredProducts.length === 1 ? 'listing' : 'listings'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-[15px]">
                          {filteredProducts.map((product) => (
                            <ProductCard
                              key={product.id}
                              product={product}
                              qtyInCart={cartQtyMap[product.id] || 0}
                              onAdd={() => void handleAddToCart(product)}
                              onStep={(d) => void handleStepCart(product.id, d)}
                              onClickVendor={() =>
                                onSelectVendorId(resolveVendorIdForProduct(product))
                              }
                              onInspect={() => setActiveProduct(product)}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )
              ) : isSearching ? (
                searchingDb && filteredProducts.length === 0 ? (
                  <div className="p-10 rounded-[10px] border border-[var(--border)] bg-white text-center space-y-2.5">
                    <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin mx-auto" />
                    <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                      Searching available products in Firestore...
                    </p>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-8 sm:p-10 rounded-[10px] border border-[var(--border)] bg-white text-center space-y-3">
                    <div className="w-11 h-11 rounded-[10px] bg-[var(--muted)] text-[var(--muted-foreground)] flex items-center justify-center mx-auto">
                      <Search className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-bold text-[var(--forest)]">
                        No products found
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
                        We couldn&apos;t find any available in-stock products matching &ldquo;
                        <span className="font-semibold text-[var(--forest)]">
                          {activeSearchTerm}
                        </span>
                        &rdquo;
                        {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleClearSearch}
                        className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                      >
                        Clear Search
                      </button>
                      {(selectedCategory !== 'All' || maxDistanceKm < 50) && (
                        <button
                          type="button"
                          onClick={() => {
                            setMaxDistanceKm(50);
                            updateSelectedCategory('All');
                          }}
                          className="min-h-[42px] px-4 py-2 text-xs font-semibold text-[var(--forest)] bg-[var(--muted)] hover:bg-[var(--secondary)] border border-[var(--border)] rounded-[8px] cursor-pointer"
                        >
                          Show All Categories
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-[15px]">
                    {filteredProducts.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        qtyInCart={cartQtyMap[product.id] || 0}
                        onAdd={() => void handleAddToCart(product)}
                        onStep={(d) => void handleStepCart(product.id, d)}
                        onClickVendor={() =>
                          onSelectVendorId(resolveVendorIdForProduct(product))
                        }
                        onInspect={() => setActiveProduct(product)}
                      />
                    ))}
                  </div>
                )
              ) : filteredProducts.length === 0 ? (
                !productsLoaded || !catalogueLoaded ? (
                  <div className="p-10 rounded-[10px] border border-[var(--border)] bg-white text-center space-y-2.5">
                    <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin mx-auto" />
                    <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                      Loading fresh neighbourhood products...
                    </p>
                  </div>
                ) : products.length === 0 ? (
                  <div className="space-y-4">
                    {filteredLocalProducts.length === 0 ? (
                      <div className="p-8 rounded-[8px] border border-[var(--border)] bg-white text-center space-y-3">
                        <p className="text-sm text-[var(--muted-foreground)]">
                          No items found
                          {selectedCategory !== 'All'
                            ? ` in ${selectedCategory}`
                            : ''}
                          .
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            handleClearSearch();
                            updateSelectedCategory('All');
                          }}
                          className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                        >
                          Show All Items
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-[15px]">
                        {filteredLocalProducts.map((localProd) => {
                          const shop = getShopById(localProd.shopId);
                          if (!shop) return null;
                          return (
                            <LocalProductCard
                              key={localProd.id}
                              product={localProd}
                              shop={shop}
                            />
                          );
                        })}
                      </div>
                    )}

                    {isAdminUser && (
                      <div className="rounded-[8px] border border-[var(--border)] bg-[var(--muted)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs text-[var(--muted-foreground)]">
                          Admin action: sync starter shops &amp; vendor offers into Firestore.
                        </span>
                        <button
                          type="button"
                          disabled={seedingStarter}
                          onClick={() => void handleSeedStarterMarketplace()}
                          className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[var(--primary)] bg-white border border-[var(--primary)] rounded-[8px] cursor-pointer disabled:opacity-50"
                        >
                          {seedingStarter ? 'Publishing...' : 'Sync Starter Catalog to DB'}
                        </button>
                      </div>
                    )}
                    {seedError && (
                      <div className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-xs text-red-700">
                        {seedError}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="p-8 rounded-[8px] border border-[var(--border)] bg-white text-center space-y-3">
                    <p className="text-sm text-[var(--muted-foreground)]">
                      No products match your current filters near{' '}
                      <span className="font-semibold text-[var(--forest)]">
                        {browseLocation.neighborhood}
                      </span>
                      .
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setMaxDistanceKm(50);
                        updateSelectedCategory('All');
                        handleClearSearch();
                      }}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                    >
                      Show All Areas &amp; Reset Filters
                    </button>
                  </div>
                )
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 sm:gap-[15px]">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      qtyInCart={cartQtyMap[product.id] || 0}
                      onAdd={() => void handleAddToCart(product)}
                      onStep={(d) => void handleStepCart(product.id, d)}
                      onClickVendor={() =>
                        onSelectVendorId(resolveVendorIdForProduct(product))
                      }
                      onInspect={() => setActiveProduct(product)}
                    />
                  ))}
                </div>
              )}

              {/* Personalized AI Recommendations Panel (collapsible on mobile, open on desktop or when toggled) */}
              {products.length > 0 && (
                <div
                  className={`${
                    showAiPicks ? 'block' : 'hidden md:block'
                  } p-4 sm:p-5 rounded-xl border border-[var(--border)] bg-white space-y-3 mm-card-shadow`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--forest)]">
                      <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                      <span>Personalized Picks for Your Interests</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        'Organic & Fresh',
                        'Breakfast & Dairy',
                        'Spices & Cooking',
                        'Evening Snacks',
                        'Under ₹200',
                      ].map((tag) => {
                        const active = selectedInterests.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleInterestAndFetch(tag)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-[6px] transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--primary)] text-white'
                                : 'bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--secondary)]'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void fetchAiRecommendations();
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="text"
                      maxLength={160}
                      value={customInterest}
                      onChange={(e) => setCustomInterest(e.target.value)}
                      placeholder="Describe what you're in the mood for (e.g. healthy breakfast, dinner spices)..."
                      className="flex-1 min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-[var(--muted)] border border-[var(--border)] rounded-[8px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    />
                    <button
                      type="submit"
                      disabled={loadingRecs}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {loadingRecs ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[var(--sunshine)]" />
                      )}
                      Match Interests
                    </button>
                  </form>

                  {recsError && (
                    <div className="p-2.5 rounded-[8px] bg-red-50 border border-red-200 text-xs text-red-700">
                      {recsError}
                    </div>
                  )}

                  {aiRecs && aiRecs.ids.length > 0 && (
                    <div className="p-4 rounded-[8px] border border-[var(--border)] bg-[var(--secondary)] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-[var(--forest)]">
                          Recommended for You · {aiRecs.reason}
                        </div>
                        <button
                          type="button"
                          onClick={() => setAiRecs(null)}
                          className="text-xs text-[var(--muted-foreground)] hover:text-[var(--forest)] font-medium cursor-pointer shrink-0"
                        >
                          Dismiss
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {aiRecs.ids
                          .map((id) => products.find((p) => p.id === id))
                          .filter((p): p is Product => Boolean(p))
                          .map((prod) => {
                            const qty = cartQtyMap[prod.id] || 0;
                            const outOfStock =
                              !prod.isAvailable || prod.stock <= 0;
                            return (
                              <div
                                key={prod.id}
                                className="p-3 bg-white rounded-[8px] border border-[var(--border)] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-[var(--forest)] truncate">
                                    {prod.name}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onSelectVendorId(prod.vendorId)}
                                    className="text-[11px] text-[var(--muted-foreground)] hover:text-[var(--primary)] truncate block text-left cursor-pointer"
                                  >
                                    {prod.vendorName}
                                  </button>
                                  <div className="text-xs text-[var(--muted-foreground)] tabular-nums mt-0.5">
                                    <span className="font-mono font-bold text-[var(--primary)]">
                                      {formatINR(prod.price)}
                                    </span>{' '}
                                    / {prod.unit}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={outOfStock || qty >= prod.stock}
                                  onClick={() => void handleAddToCart(prod)}
                                  className="min-h-[34px] px-3 py-1.5 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[6px] shrink-0 cursor-pointer disabled:opacity-40"
                                >
                                  {qty > 0 ? `In Bag (${qty})` : 'ADD'}
                                </button>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Good Shops. Great Neighbours. Section */}
          {activeSection !== 'categories' && (
            <section className="page-width mb-9 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-[19px] sm:text-[22px] font-bold text-[var(--forest)] tracking-tight">
                  {activeSection === 'shops'
                    ? 'Registered Local Stores'
                    : 'Good shops. Great neighbours.'}
                </h2>
                <p className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--muted-foreground)] mt-1 tabular-nums">
                  <MapPin className="w-3 h-3 text-[var(--primary)]" />
                  <span>
                    {isUsingLocalShops
                      ? selectedCategory === 'All'
                        ? `Discover local favourites around ${browseLocation.neighborhood.split(',')[0]} · ${filteredLocalShops.length} shops`
                        : `${filteredLocalShops.length} ${filteredLocalShops.length === 1 ? 'shop' : 'shops'} in ${selectedCategory}`
                      : `${filteredVendors.length} local ${
                          filteredVendors.length === 1 ? 'store' : 'stores'
                        } within ${
                          maxDistanceKm === 50 ? 'all areas' : `${maxDistanceKm} km`
                        }`}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                {activeSection === 'shops' && (
                  <div className="relative w-full sm:w-auto">
                    <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={shopSearchQuery}
                      onChange={(e) => setShopSearchQuery(e.target.value)}
                      placeholder="Search shops or areas..."
                      className="w-full sm:w-[210px] min-h-[42px] sm:min-h-[38px] pl-8 pr-3 py-1.5 text-xs sm:text-xs bg-[var(--muted)] border border-[var(--border)] rounded-[8px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                    />
                  </div>
                )}

                {vendors.length > 0 && (
                  <div className="flex items-center gap-1 p-1 bg-[var(--muted)] border border-[var(--border)] rounded-[8px]">
                    {[2, 5, 10, 50].map((km) => (
                      <button
                        key={km}
                        type="button"
                        onClick={() => setMaxDistanceKm(km)}
                        className={`px-2 py-1 rounded-[5px] text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                          maxDistanceKm === km
                            ? 'bg-white text-[var(--primary)] font-semibold shadow-2xs'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--forest)]'
                        }`}
                      >
                        {km === 50 ? 'All' : `${km} km`}
                      </button>
                    ))}
                  </div>
                )}

                {vendors.length > 0 && (
                  <div className="flex items-center gap-1 p-1 bg-[var(--muted)] border border-[var(--border)] rounded-[8px]">
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      className={`min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[5px] transition-colors cursor-pointer ${
                        viewMode === 'grid'
                          ? 'bg-white text-[var(--forest)] font-semibold shadow-2xs'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--forest)]'
                      }`}
                    >
                      <Grid className="w-3.5 h-3.5" />
                      Grid
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('map')}
                      className={`min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-[5px] transition-colors cursor-pointer ${
                        viewMode === 'map'
                          ? 'bg-white text-[var(--forest)] font-semibold shadow-2xs'
                          : 'text-[var(--muted-foreground)] hover:text-[var(--forest)]'
                      }`}
                    >
                      <MapIcon className="w-3.5 h-3.5" />
                      Map
                    </button>
                  </div>
                )}

                {activeSection !== 'shops' && onOpenLocalMarket && (
                  <button
                    type="button"
                    onClick={() => onOpenLocalMarket()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    <span>All shops</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {vendors.length === 0 ? (
              filteredLocalShops.length === 0 ? (
                <div className="p-8 rounded-[8px] border border-[var(--border)] bg-white text-center space-y-3">
                  <p className="text-sm text-[var(--muted-foreground)]">
                    No shops matched your current filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      updateSelectedCategory('All');
                      setShopSearchQuery('');
                    }}
                    className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                  >
                    Show All {LOCAL_SHOPS.length} Local Shops
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {filteredLocalShops.map((shop) => (
                    <LocalShopCard
                      key={shop.id}
                      shop={shop}
                      productCount={
                        LOCAL_PRODUCTS.filter((p) => p.shopId === shop.id).length
                      }
                      onSelect={(s) => onOpenLocalMarket?.(s.id)}
                    />
                  ))}
                </div>
              )
            ) : filteredVendors.length === 0 ? (
              <div className="p-8 rounded-[8px] border border-[var(--border)] bg-white text-center space-y-3">
                <Store className="w-8 h-8 text-[var(--muted-foreground)] mx-auto" />
                <h3 className="text-base font-bold text-[var(--forest)]">
                  No shops within {maxDistanceKm} km of {browseLocation.neighborhood}
                </h3>
                <p className="text-sm text-[var(--muted-foreground)] max-w-md mx-auto">
                  Try widening your delivery radius to browse all {vendors.length} available neighbourhood shops.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setMaxDistanceKm(50);
                    updateSelectedCategory('All');
                    setShopSearchQuery('');
                  }}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
                >
                  Show All Areas ({vendors.length} Shops)
                </button>
              </div>
            ) : viewMode === 'map' ? (
              <ShopLocatorMap
                vendors={filteredVendors.map((x) => x.vendor)}
                userCoords={activeCoords}
                onSelectVendor={(v) => onSelectVendorId(v.id)}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {filteredVendors.map(({ vendor, distance }) => {
                  const stat = vendorStats[vendor.id];
                  const itemCount = vendorProductCountMap[vendor.id] ?? 0;
                  return (
                    <div
                      key={vendor.id}
                      onClick={() => onSelectVendorId(vendor.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          onSelectVendorId(vendor.id);
                        }
                      }}
                      className="group rounded-[8px] border border-[var(--border)] bg-white overflow-hidden hover:border-[var(--primary)] mm-card-shadow hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col"
                    >
                      <div className="h-[168px] sm:h-[155px] bg-[var(--secondary)] overflow-hidden relative">
                        <img
                          src={vendor.imageUrl || GENERATED_ASSETS.shopGreens}
                          alt={`${vendor.shopName} storefront`}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            e.currentTarget.src = GENERATED_ASSETS.shopGreens;
                          }}
                          className={`w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200 ${
                            vendor.isOpen === false ? 'grayscale-[40%] opacity-90' : ''
                          }`}
                        />
                        <div className="absolute top-2.5 left-2.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-[4px] text-[10px] font-semibold tracking-wide shadow-xs ${
                              vendor.isOpen !== false
                                ? 'bg-[var(--primary)] text-white'
                                : 'bg-[var(--forest)]/90 text-white/90'
                            }`}
                          >
                            {vendor.isOpen !== false ? 'Open now' : 'Closed'}
                          </span>
                        </div>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-[15px] font-bold text-[var(--forest)] truncate group-hover:text-[var(--primary)] transition-colors">
                              {vendor.shopName}
                            </h3>
                            <ArrowUpRight className="w-4 h-4 text-[var(--primary)] shrink-0" />
                          </div>
                          <p className="text-[11px] text-[var(--muted-foreground)] mt-1 line-clamp-1">
                            {vendor.category} · {vendor.description || vendor.address}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-[var(--border)]/70 flex items-center justify-between text-[10px] sm:text-[11px] text-[var(--primary)] font-medium gap-2">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{vendor.neighborhood}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
                            {stat ? (
                              <>
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                {stat.avg} ({stat.count})
                              </>
                            ) : (
                              <span>{formatDistanceKm(distance)}</span>
                            )}
                            <span className="text-[var(--muted-foreground)]">
                              · {itemCount} {itemCount === 1 ? 'item' : 'items'}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            </section>
          )}

          {/* Reference Neighbourhood Community Banner (Desktop/Tablet) */}
          {activeSection === 'discover' && (
            <section className="page-width hidden sm:block my-7">
              <div className="rounded-[8px] bg-[var(--secondary)] border border-[var(--border)] p-6 sm:p-7 flex flex-wrap items-center gap-5 sm:gap-6">
                <HeartHandshake
                  className="hidden sm:block w-10 h-10 text-[var(--primary)] shrink-0"
                  strokeWidth={1.5}
                />
                <div className="flex-1 min-w-[220px]">
                  <h2 className="font-display text-[18px] sm:text-[22px] font-bold text-[var(--forest)]">
                    A stronger neighbourhood starts with you.
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[var(--muted-foreground)] mt-1.5">
                    Every local purchase supports a shop, a family, and the community we call home.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenLocalMarket ? onOpenLocalMarket() : onChangeSection('shops')
                    }
                    className="h-10 px-4 rounded-[8px] border border-[var(--border)] bg-white hover:bg-[var(--accent)] text-[var(--forest)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>Meet your local shops</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  {!firebaseUser && onOpenVendorPortal && (
                    <button
                      type="button"
                      onClick={onOpenVendorPortal}
                      className="h-10 px-4 rounded-[8px] border border-[var(--primary)]/30 bg-white/80 hover:bg-white text-[var(--primary)] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Become a vendor
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* Reference 3-Step Guide (Desktop/Tablet) */}
          {activeSection === 'discover' && (
            <section className="page-width hidden sm:block pt-7 mt-8 border-t border-[var(--border)]">
              <h2 className="font-display text-[19px] sm:text-[22px] font-bold text-[var(--forest)] mb-5">
                Your next shop, in three easy steps.
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {[
                  {
                    icon: MapPin,
                    title: '1. Find your neighbourhood',
                    text: 'Choose your area and discover local shops.',
                  },
                  {
                    icon: ShoppingBag,
                    title: '2. Fill your basket',
                    text: 'Pick fresh finds and everyday essentials.',
                  },
                  {
                    icon: Truck,
                    title: '3. Let us bring it to you',
                    text: 'Your favourites, delivered to your address.',
                  },
                ].map((step) => (
                  <div key={step.title} className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-[6px] bg-[var(--secondary)] text-[var(--primary)] grid place-items-center shrink-0">
                      <step.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[var(--forest)]">
                        {step.title}
                      </h3>
                      <p className="text-xs text-[var(--muted-foreground)] mt-1.5">
                        {step.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Dedicated Full-Screen Search Overlay (direct Firestore database search) */}
      <SearchOverlay
        isOpen={searchOverlayOpen}
        onClose={() => setSearchOverlayOpen(false)}
        query={searchQuery}
        onQueryChange={updateSearchValue}
        catalogueItems={activeCatalogueItems}
        vendorProducts={vendorProducts}
        vendors={vendors}
        products={products}
        productsLoaded={productsLoaded}
        cartQtyMap={cartQtyMap}
        onAddToCart={handleAddToCart}
        onStepCart={handleStepCart}
        onSelectVendor={(vid) => onSelectVendorId(vid)}
        onInspectProduct={(prod) => setActiveProduct(prod)}
        onInspectCatalogueItem={(catItem) => setComparingCatalogueItem(catItem)}
      />

      {/* Mobile-First Firestore Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={onCloseCart}
        firebaseUser={firebaseUser}
        cartItems={cartItems}
        cartGroupedByVendor={cartGroupedByVendor}
        productMap={productMap}
        vendorMap={vendorMap}
        deliveryFee={DELIVERY_FEE}
        defaultAddress={privateInfo?.savedAddress ?? browseLocation.address ?? ''}
        defaultPhone={privateInfo?.phone ?? ''}
        checkoutAddress={checkoutAddress}
        checkoutPhone={checkoutPhone}
        onCheckoutAddressChange={setCheckoutAddress}
        onCheckoutPhoneChange={setCheckoutPhone}
        checkoutError={checkoutError}
        placingVendorId={placingVendorId}
        onStepCart={handleStepCart}
        onSetCartQuantity={handleSetCartQuantity}
        onRemoveFromCart={handleRemoveFromCart}
        onClearCart={handleClearCart}
        onCheckoutVendor={handleCheckoutVendor}
        onOpenAuth={onOpenAuth}
        privateInfo={privateInfo}
      />

      {/* Location Picker Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl pb-safe">
            <div className="sm:hidden pb-1 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-slate-200" />
            </div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Set Neighbourhood Location
              </h3>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
                aria-label="Close location picker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <LocationPicker
              address={draftLocation.address}
              neighborhood={draftLocation.neighborhood}
              lat={draftLocation.lat}
              lng={draftLocation.lng}
              onChange={(next) => setDraftLocation(next)}
            />
            {locationApplyError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {locationApplyError}
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={applyingLocation}
                onClick={() => void handleApplyLocation()}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2 text-xs sm:text-sm font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-60"
              >
                {applyingLocation && <Loader2 className="w-4 h-4 animate-spin" />}
                {applyingLocation ? 'Applying...' : 'Apply Location'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Submit Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmitReview}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-md max-h-[92dvh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl pb-safe"
          >
            <div className="sm:hidden pb-1 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-slate-200" />
            </div>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Review {reviewOrder.vendorName}
              </h3>
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
                aria-label="Close review modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reviewError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {reviewError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Rating
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer rounded-xl hover:bg-amber-50"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${
                        star <= reviewRating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your Review
              </label>
              <textarea
                required
                rows={3}
                maxLength={FIELD_LIMITS.REVIEW_COMMENT_MAX}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share quality of items and delivery experience..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="min-h-[44px] px-5 py-2 text-xs font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}
      {activeProduct && (
        <ProductDetailModal
          product={activeProduct}
          qtyInCart={cartQtyMap[activeProduct.id] || 0}
          onClose={() => setActiveProduct(null)}
          onAdd={() => void handleAddToCart(activeProduct)}
          onStep={(d) => void handleStepCart(activeProduct.id, d)}
          onVisitVendor={() => {
            const vid = resolveVendorIdForProduct(activeProduct);
            setActiveProduct(null);
            onSelectVendorId(vid);
          }}
        />
      )}

      {comparingCatalogueItem && (
        <VendorComparisonModal
          item={comparingCatalogueItem}
          vendorProducts={vendorProducts}
          vendors={vendors}
          vendorRatingMap={vendorRatingMap}
          reviews={reviews}
          userCoords={activeCoords}
          maxDistanceKm={maxDistanceKm}
          cartItems={cartItems}
          onClose={() => setComparingCatalogueItem(null)}
          onChooseOffer={handleChooseVendorOffer}
          onStepCart={handleStepCart}
          onVisitVendor={(vid) => {
            setComparingCatalogueItem(null);
            onSelectVendorId(vid);
          }}
        />
      )}

      {cartConflict && (
        <CartSwitchConflictModal
          conflict={cartConflict}
          onKeepCurrent={() => setCartConflict(null)}
          onStartFresh={() => void handleConfirmSwitchShop()}
        />
      )}
    </>
  );
};

interface ProductDetailModalProps {
  product: Product;
  qtyInCart: number;
  onClose: () => void;
  onAdd: () => void;
  onStep: (delta: number) => void;
  onVisitVendor?: () => void;
}

const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  qtyInCart,
  onClose,
  onAdd,
  onStep,
  onVisitVendor,
}) => {
  const outOfStock = !product.isAvailable || product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[var(--border)] rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-y-auto shadow-2xl sm:my-auto pb-safe"
      >
        <div className="relative h-52 sm:h-64 bg-[var(--muted)]">
          <img
            src={product.imageUrl || GENERATED_ASSETS.productBasket}
            alt={product.name}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.src = GENERATED_ASSETS.productBasket;
            }}
            className={`w-full h-full object-cover ${outOfStock ? 'grayscale opacity-70' : ''}`}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 border border-[var(--border)] flex items-center justify-center text-[var(--forest)] hover:bg-white shadow-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-white/95 border border-[var(--border)] text-[11px] font-semibold text-[var(--forest)]">
            {product.category}
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {product.brand && (
                <div className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wide mb-0.5">
                  {product.brand}
                </div>
              )}
              <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--forest)] leading-snug">
                {product.name}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                {product.unit} ·{' '}
                {outOfStock ? (
                  <span className="text-red-600 font-semibold">Out of stock</span>
                ) : (
                  <span className="text-[var(--primary)] font-semibold">
                    In stock ({product.stock} left)
                  </span>
                )}
              </p>
            </div>
            <div className="font-display text-xl font-bold text-[var(--forest)] tabular-nums shrink-0">
              {formatINR(product.price)}
            </div>
          </div>

          <div className="p-3.5 rounded-[10px] bg-[var(--muted)] border border-[var(--border)]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-1">
              Product Description
            </div>
            <p className="text-xs sm:text-sm text-[var(--foreground)] leading-relaxed">
              {product.description?.trim() ||
                'Freshly stocked local neighbourhood item available for same-day delivery.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            {onVisitVendor ? (
              <button
                type="button"
                onClick={onVisitVendor}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Sold by {product.vendorName}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--muted-foreground)]">
                <Store className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>{product.vendorName}</span>
              </span>
            )}

            {qtyInCart > 0 ? (
              <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] rounded-[8px] h-[42px] overflow-hidden">
                <button
                  type="button"
                  onClick={() => onStep(-1)}
                  className="w-10 h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white cursor-pointer transition-colors"
                  aria-label="Remove one"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center text-sm font-bold tabular-nums text-[var(--forest)]">
                  {qtyInCart}
                </span>
                <button
                  type="button"
                  disabled={outOfStock || qtyInCart >= Math.min(50, product.stock)}
                  onClick={() => onStep(1)}
                  className="w-10 h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white cursor-pointer disabled:opacity-40 transition-colors"
                  aria-label="Add one"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={outOfStock}
                onClick={onAdd}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-5 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:bg-[var(--muted)] disabled:text-[var(--muted-foreground)] disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                <span>{outOfStock ? 'Sold out' : 'Add to Cart'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface ProductCardProps {
  product: Product;
  qtyInCart: number;
  onAdd: () => void;
  onStep: (delta: number) => void;
  onClickVendor?: () => void;
  onInspect?: () => void;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  qtyInCart,
  onAdd,
  onStep,
  onClickVendor,
  onInspect,
}) => {
  const outOfStock = !product.isAvailable || product.stock <= 0;

  return (
    <article className="bg-[var(--card)] rounded-xl sm:rounded-[10px] border border-[var(--border)] mm-card-shadow hover:border-[var(--primary)] transition-all duration-200 p-2.5 sm:p-3 flex flex-col h-full min-w-0 relative">
      <button
        type="button"
        onClick={onInspect}
        className="w-full aspect-square sm:aspect-[4/3] rounded-lg bg-[var(--muted)] overflow-hidden relative text-left cursor-pointer block"
        aria-label={`View details for ${product.name}`}
      >
        <img
          src={product.imageUrl || GENERATED_ASSETS.productBasket}
          alt={product.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.src = GENERATED_ASSETS.productBasket;
          }}
          className={`w-full h-full object-cover transition-transform duration-200 ${
            outOfStock ? 'grayscale opacity-65' : 'hover:scale-[1.03]'
          }`}
        />
        {outOfStock && (
          <div className="absolute inset-0 bg-[var(--forest)]/40 flex items-center justify-center p-2">
            <span className="px-2 py-1 rounded-md bg-[var(--forest)] text-white text-[10px] font-semibold">
              Out of Stock
            </span>
          </div>
        )}
      </button>

      <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--muted-foreground)] mt-2 mb-0.5 min-w-0">
        {onClickVendor ? (
          <button
            type="button"
            onClick={onClickVendor}
            className="inline-flex items-center gap-1 truncate text-[var(--muted-foreground)] hover:text-[var(--primary)] font-medium text-left cursor-pointer min-w-0"
          >
            <Store className="w-3 h-3 shrink-0 text-[var(--primary)]" />
            <span className="truncate">{product.brand || product.vendorName}</span>
          </button>
        ) : (
          <span className="truncate">{product.brand || product.category}</span>
        )}
        <span
          className={`shrink-0 tabular-nums font-medium ${
            outOfStock
              ? 'text-red-600 font-semibold'
              : product.stock <= 5
                ? 'text-amber-700'
                : 'text-[var(--primary)]'
          }`}
        >
          {outOfStock
            ? 'Out'
            : product.stock <= 5
              ? `${product.stock} left`
              : 'In stock'}
        </span>
      </div>

      <button
        type="button"
        onClick={onInspect}
        className="text-left cursor-pointer group"
      >
        <h3 className="font-display text-[13px] sm:text-xs font-semibold text-[var(--forest)] group-hover:text-[var(--primary)] line-clamp-2 min-h-[35px] leading-[1.35]">
          {product.name}
        </h3>
      </button>

      <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
        {product.unit}
      </p>

      {product.description && (
        <p
          onClick={onInspect}
          title={product.description}
          className="hidden sm:line-clamp-1 text-[11px] text-[var(--muted-foreground)]/90 mt-1 leading-snug cursor-pointer"
        >
          {product.description}
        </p>
      )}

      <div className="flex items-center justify-between gap-1.5 mt-auto pt-2.5">
        <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums min-w-0 truncate">
          {formatINR(product.price)}
        </strong>

        {qtyInCart > 0 ? (
          <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--primary)] text-white rounded-lg h-[34px] shrink-0 overflow-hidden">
            <button
              type="button"
              onClick={() => onStep(-1)}
              className="w-[26px] h-full flex items-center justify-center hover:bg-[var(--forest)] cursor-pointer transition-colors"
              aria-label="Remove one"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="w-[20px] text-center text-xs font-bold tabular-nums">
              {qtyInCart}
            </span>
            <button
              type="button"
              disabled={outOfStock || qtyInCart >= Math.min(50, product.stock)}
              onClick={() => onStep(1)}
              className="w-[26px] h-full flex items-center justify-center hover:bg-[var(--forest)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Add one"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={outOfStock}
            onClick={onAdd}
            className="min-h-[34px] inline-flex items-center justify-center px-3 rounded-lg border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:bg-[var(--muted)] disabled:border-[var(--border)] disabled:text-[var(--muted-foreground)] disabled:cursor-not-allowed"
          >
            <span>{outOfStock ? 'Sold out' : 'ADD'}</span>
          </button>
        )}
      </div>
    </article>
  );
};

interface CatalogueProductCardProps {
  item: CatalogueItem;
  shopCount: number;
  minPrice: number | null;
  onCompare: () => void;
}

const CatalogueProductCard: React.FC<CatalogueProductCardProps> = ({
  item,
  shopCount,
  minPrice,
  onCompare,
}) => {
  const unavailable = shopCount === 0;

  return (
    <article className="bg-[var(--card)] rounded-xl sm:rounded-[10px] border border-[var(--border)] mm-card-shadow hover:border-[var(--primary)] transition-all duration-200 p-2.5 sm:p-3 flex flex-col h-full min-w-0 relative">
      <button
        type="button"
        onClick={onCompare}
        className="w-full aspect-square sm:aspect-[4/3] rounded-lg bg-[var(--muted)] overflow-hidden relative text-left cursor-pointer block p-2"
        aria-label={`Compare shops for ${item.name}`}
      >
        <img
          src={item.imageUrl || GENERATED_ASSETS.productBasket}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            e.currentTarget.src = GENERATED_ASSETS.productBasket;
          }}
          className={`w-full h-full object-contain rounded-md transition-transform duration-200 ${
            unavailable ? 'grayscale opacity-65' : 'hover:scale-[1.03]'
          }`}
        />
        <span
          className={`absolute top-2 right-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold shadow-2xs tabular-nums ${
            unavailable
              ? 'bg-slate-800/80 text-white'
              : 'bg-[var(--primary)] text-white'
          }`}
        >
          {unavailable
            ? 'No nearby shop'
            : `${shopCount} ${shopCount === 1 ? 'Shop' : 'Shops'}`}
        </span>
      </button>

      <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--muted-foreground)] mt-2 mb-0.5 min-w-0">
        <span className="truncate font-semibold text-[var(--primary)]">
          {item.category}
        </span>
        <span className="shrink-0 truncate text-[10px] text-slate-500">
          {item.brand || item.subcategory}
        </span>
      </div>

      <button
        type="button"
        onClick={onCompare}
        className="text-left cursor-pointer group"
      >
        <h3 className="font-display text-[13px] sm:text-xs font-semibold text-[var(--forest)] group-hover:text-[var(--primary)] line-clamp-2 min-h-[35px] leading-[1.35]">
          {item.name}
        </h3>
      </button>

      <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
        {item.unit}
      </p>

      <div className="flex items-center justify-between gap-1.5 mt-auto pt-2.5">
        {minPrice !== null ? (
          <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums min-w-0 truncate">
            From {formatINR(minPrice)}
          </strong>
        ) : (
          <span className="text-[11px] font-medium text-slate-500">
            Not listed yet
          </span>
        )}

        <button
          type="button"
          onClick={onCompare}
          className="min-h-[34px] inline-flex items-center justify-center gap-1 px-2.5 rounded-lg border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{unavailable ? 'Details' : 'Compare'}</span>
        </button>
      </div>
    </article>
  );
};

interface CartSwitchConflictModalProps {
  conflict: {
    currentVendorName: string;
    currentCount: number;
    nextVendorName: string;
    nextItem: CartItem;
  };
  onKeepCurrent: () => void;
  onStartFresh: () => void;
}

const CartSwitchConflictModal: React.FC<CartSwitchConflictModalProps> = ({
  conflict,
  onKeepCurrent,
  onStartFresh,
}) => (
  <div
    className="fixed inset-0 z-[60] bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Replace items in basket"
  >
    <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-md p-5 sm:p-6 space-y-4 shadow-2xl pb-safe">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Switch Shop in Your Basket?
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              One shop per order is supported
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onKeepCurrent}
          aria-label="Close"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
        Your basket currently has <strong>{conflict.currentCount}</strong>{' '}
        {conflict.currentCount === 1 ? 'item' : 'items'} from{' '}
        <strong>{conflict.currentVendorName}</strong>. Start a fresh basket with{' '}
        <strong>{conflict.nextVendorName}</strong> to add{' '}
        <strong>{conflict.nextItem.name}</strong>?
      </p>

      <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
        <button
          type="button"
          onClick={onKeepCurrent}
          className="flex-1 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
        >
          Keep {conflict.currentVendorName} Basket
        </button>
        <button
          type="button"
          onClick={onStartFresh}
          className="flex-1 min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
        >
          Start Fresh with {conflict.nextVendorName}
        </button>
      </div>
    </div>
  </div>
);

