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
  Trash2,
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
import { seedInitialMarketplaceIfEmpty } from '../lib/seedMarketplace';
import {
  FIELD_LIMITS,
  MARKET_CATEGORIES,
  type CartItem,
  type Order,
  type Product,
  type Review,
  type UserPrivateInfo,
  type UserProfile,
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

interface CustomerMarketplaceProps {
  activeSection: 'discover' | 'shops' | 'orders';
  onChangeSection: (section: 'discover' | 'shops' | 'orders') => void;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  vendors: VendorShop[];
  products: Product[];
  reviews: Review[];
  orders: Order[];
  cartItems: CartItem[];
  cartOpen: boolean;
  onCloseCart: () => void;
  onUpdateCart: (items: CartItem[]) => Promise<void>;
  onOpenAuth: () => void;
  onOpenVendorPortal?: () => void;
  onOpenAiAssistant: () => void;
  onStartPayment: (order: Order) => void;
  selectedVendorId: string | null;
  onSelectVendorId: (id: string | null) => void;
  onOpenLocalMarket?: (shopId?: string) => void;
  externalSearchQuery?: string;
  onSearchSync?: (value: string) => void;
  externalCategory?: string;
  onCategorySync?: (cat: string) => void;
  openLocationTick?: number;
  aiSearchTick?: number;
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
  'Groceries & Produce': Leaf,
  'Bakery & Dairy': Croissant,
  'Spices & Pantry': Flame,
  'Snacks & Beverages': Coffee,
  'Household & Care': Package,
  'Stationery & Print': BookOpen,
  'Kirana & Groceries': Store,
  'Fruits & Vegetables': Leaf,
  'Snacks & Drinks': Coffee,
  'Mobile & Tech': Smartphone,
  'Chemist & Hygiene': ShieldCheck,
};

const CATEGORY_IMAGE_MAP: Record<string, string> = {
  All: GENERATED_ASSETS.heroCream,
  'Stationery & Print': '/src/assets/images/prod_ruled_notebooks_1795800271205.jpg',
  'Kirana & Groceries': '/src/assets/images/prod_wheat_atta_rice_1795800272214.jpg',
  'Fruits & Vegetables': '/src/assets/images/prod_red_tomatoes_1795800273625.jpg',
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
  products,
  reviews,
  orders,
  cartItems,
  cartOpen,
  onCloseCart,
  onUpdateCart,
  onOpenAuth,
  onOpenVendorPortal,
  onOpenAiAssistant,
  onStartPayment,
  selectedVendorId,
  onSelectVendorId,
  onOpenLocalMarket,
  externalSearchQuery,
  onSearchSync,
  externalCategory,
  onCategorySync,
  openLocationTick = 0,
  aiSearchTick = 0,
  onNeighborhoodSync,
}) => {
  const [searchQuery, setSearchQuery] = useState(externalSearchQuery ?? '');
  const [shopSearchQuery, setShopSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    externalCategory || 'All'
  );
  const [sortBy, setSortBy] = useState<
    'featured' | 'price_asc' | 'price_desc' | 'stock_desc'
  >('featured');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(50);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  // Natural language AI search state
  const [aiSearchIds, setAiSearchIds] = useState<string[] | null>(null);
  const [aiSearchSummary, setAiSearchSummary] = useState<string | null>(null);
  const [aiSearchError, setAiSearchError] = useState<string | null>(null);
  const [aiSearching, setAiSearching] = useState(false);

  // AI Recommendations state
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
        setAiSearchIds(null);
        setAiSearchSummary(null);
        setAiSearchError(null);
      }
    }
  }, [externalSearchQuery]);

  useEffect(() => {
    if (externalCategory !== undefined && externalCategory !== selectedCategory) {
      setSelectedCategory(externalCategory);
    }
  }, [externalCategory]);

  const updateSearchValue = (nextVal: string) => {
    setSearchQuery(nextVal);
    onSearchSync?.(nextVal);
  };

  const updateSelectedCategory = (nextCat: string) => {
    setSelectedCategory(nextCat);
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
      setAiSearchIds(null);
      setAiSearchSummary(null);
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

  // Compute live vendor ratings from reviews
  const vendorStats = useMemo(() => {
    const map: Record<string, { avg: number; count: number }> = {};
    for (const r of reviews) {
      const entry = map[r.vendorId] || { avg: 0, count: 0 };
      entry.avg += r.rating;
      entry.count += 1;
      map[r.vendorId] = entry;
    }
    const result: Record<string, { avg: number; count: number }> = {};
    for (const key of Object.keys(map)) {
      result[key] = {
        avg: Number((map[key].avg / map[key].count).toFixed(1)),
        count: map[key].count,
      };
    }
    return result;
  }, [reviews]);

  const productMap = useMemo(() => {
    const map: Record<string, Product> = {};
    for (const p of products) {
      map[p.id] = p;
    }
    return map;
  }, [products]);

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
    return map;
  }, [products, vendors, vendorIdSet]);

  const vendorProductCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      const targetVendorId = resolveVendorIdForProduct(p);
      map[targetVendorId] = (map[targetVendorId] ?? 0) + 1;
    }
    return map;
  }, [products, vendors, vendorIdSet]);

  const vendorProductsIndexMap = useMemo(() => {
    const map: Record<string, Product[]> = {};
    for (const p of products) {
      const targetVendorId = resolveVendorIdForProduct(p);
      if (!map[targetVendorId]) map[targetVendorId] = [];
      map[targetVendorId].push(p);
    }
    return map;
  }, [products, vendors, vendorIdSet]);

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

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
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

    if (aiSearchIds && aiSearchIds.length > 0) {
      const rank: Record<string, number> = {};
      aiSearchIds.forEach((id, i) => {
        rank[id] = i;
      });
      list = list
        .filter((p) => idIn(p.id, aiSearchIds))
        .sort((a, b) => (rank[a.id] ?? 999) - (rank[b.id] ?? 999));
    } else if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.vendorName.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q)
      );
    }

    const getCreatedMillis = (ts: unknown): number =>
      ts && typeof ts === 'object' && 'toMillis' in ts
        ? (ts as { toMillis: () => number }).toMillis()
        : 0;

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
    } else if (sortBy === 'featured' && (!aiSearchIds || aiSearchIds.length === 0)) {
      list = [...list].sort(
        (a, b) =>
          getCreatedMillis(b.createdAt || b.updatedAt) -
          getCreatedMillis(a.createdAt || a.updatedAt)
      );
    }

    return list;
  }, [
    products,
    vendors.length,
    distanceMatchedVendorIds,
    maxDistanceKm,
    selectedCategory,
    aiSearchIds,
    searchQuery,
    sortBy,
  ]);

  function idIn(id: string, arr: string[]) {
    return arr.includes(id);
  }

  const isUsingLocalCatalog = products.length === 0;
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
    return products
      .filter(
        (p) =>
          p.vendorId === selectedVendor.id ||
          (!vendorIdSet.has(p.vendorId) &&
            Boolean(selectedVendor.ownerId) &&
            p.vendorOwnerId === selectedVendor.ownerId)
      )
      .sort(
        (a, b) =>
          getCreatedMillis(b.createdAt || b.updatedAt) -
          getCreatedMillis(a.createdAt || a.updatedAt)
      );
  }, [products, selectedVendor, vendorIdSet]);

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

  const handleAddToCart = async (product: Product) => {
    if (!firebaseUser) {
      onOpenAuth();
      return;
    }
    if (product.stock <= 0 || !product.isAvailable) return;
    const existing = cartItems.find((i) => i.productId === product.id);
    const nextItems = existing
      ? cartItems.map((i) =>
          i.productId === product.id
            ? {
                ...i,
                name: product.name,
                price: product.price,
                unit: product.unit,
                quantity: Math.min(50, product.stock, i.quantity + 1),
              }
            : i
        )
      : [
          ...cartItems,
          {
            productId: product.id,
            vendorId: product.vendorId,
            vendorOwnerId: product.vendorOwnerId,
            vendorName: product.vendorName,
            name: product.name,
            price: product.price,
            unit: product.unit,
            quantity: 1,
            imageUrl: product.imageUrl || GENERATED_ASSETS.productBasket,
          },
        ];
    await onUpdateCart(nextItems);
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

  const handleNaturalSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setAiSearchIds(null);
      setAiSearchSummary(null);
      setAiSearchError(null);
      return;
    }
    setAiSearching(true);
    setAiSearchError(null);
    try {
      const res = await fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, products }),
      });
      const parsed = await safeParseJsonResponse<{
        matchedProductIds?: string[];
        summary?: string;
        error?: string;
      }>(res);
      if (
        parsed.ok &&
        parsed.isJson &&
        Array.isArray(parsed.data?.matchedProductIds)
      ) {
        setAiSearchIds(parsed.data.matchedProductIds);
        setAiSearchSummary(
          parsed.data.summary || `AI matched results for "${q}"`
        );
      } else {
        setAiSearchIds(null);
        setAiSearchSummary(null);
        setAiSearchError(
          parsed.errorMessage ||
            parsed.data?.error ||
            'AI search could not complete.'
        );
      }
    } catch {
      setAiSearchIds(null);
      setAiSearchError('Network error while contacting AI search.');
    } finally {
      setAiSearching(false);
    }
  };

  useEffect(() => {
    if (aiSearchTick <= 0) return;
    const q = searchQuery.trim();
    if (!q) {
      setAiSearchIds(null);
      setAiSearchSummary(null);
      setAiSearchError(null);
      return;
    }
    if (products.length > 0) {
      setAiSearching(true);
      setAiSearchError(null);
      fetch('/api/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, products }),
      })
        .then(async (res) => {
          const parsed = await safeParseJsonResponse<{
            matchedProductIds?: string[];
            summary?: string;
            error?: string;
          }>(res);
          if (
            parsed.ok &&
            parsed.isJson &&
            Array.isArray(parsed.data?.matchedProductIds)
          ) {
            setAiSearchIds(parsed.data.matchedProductIds);
            setAiSearchSummary(
              parsed.data.summary || `AI matched results for "${q}"`
            );
          } else {
            setAiSearchIds(null);
            setAiSearchSummary(null);
            setAiSearchError(
              parsed.errorMessage ||
                parsed.data?.error ||
                'AI search could not complete.'
            );
          }
        })
        .catch(() => {
          setAiSearchIds(null);
          setAiSearchError('Network error while contacting AI search.');
        })
        .finally(() => setAiSearching(false));
    }
  }, [aiSearchTick]);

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
        const productSnaps: Array<{ item: CartItem; fresh: Product }> = [];
        for (const item of group.items) {
          const pSnap = await tx.get(doc(db, 'products', item.productId));
          if (!pSnap.exists()) {
            throw new Error(
              `"${item.name}" is no longer listed. Please remove it from your basket.`
            );
          }
          const fresh = pSnap.data() as Product;
          if (fresh.vendorId !== group.vendorId) {
            throw new Error(`"${fresh.name}" does not belong to ${group.vendorName}.`);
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
          productSnaps.push({ item, fresh });
        }

        const validatedItems = productSnaps.map(({ item, fresh }) => ({
          productId: item.productId,
          name: fresh.name,
          price: fresh.price,
          unit: fresh.unit,
          quantity: item.quantity,
        }));

        const subtotal =
          Math.round(
            validatedItems.reduce(
              (sum, entry) => sum + entry.price * entry.quantity,
              0
            ) * 100
          ) / 100;
        const totalAmount = Math.round((subtotal + DELIVERY_FEE) * 100) / 100;

        const orderDoc: Record<string, unknown> = {
          id: orderId,
          customerId: firebaseUser.uid,
          customerName: profile.displayName,
          vendorId: group.vendorId,
          vendorOwnerId: group.vendorOwnerId,
          vendorName: group.vendorName,
          items: validatedItems,
          subtotal,
          deliveryFee: DELIVERY_FEE,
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        <button
          type="button"
          onClick={() => onSelectVendorId(null)}
          className="min-h-[40px] inline-flex items-center gap-2 px-3 py-1.5 -ml-3 text-sm font-semibold text-slate-700 hover:text-emerald-700 hover:bg-white rounded-xl transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Marketplace
        </button>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[220px] sm:min-h-[260px]">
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
                {stat && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-lg tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {stat.avg} ({stat.count} reviews)
                  </span>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-slate-700 tabular-nums">
                {selectedVendorProducts.length} products listed
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-800 font-medium">
                <Clock className="w-3.5 h-3.5" />
                Flat neighbourhood delivery · {formatINR(DELIVERY_FEE)}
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

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                      {order.status === 'pending_payment' && (
                        <button
                          type="button"
                          onClick={() => onStartPayment(order)}
                          className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Complete Payment
                        </button>
                      )}
                      {(order.status === 'pending_payment' ||
                        order.status === 'placed') && (
                        <button
                          type="button"
                          disabled={cancellingOrderId === order.id}
                          onClick={() => void handleCancelOrder(order)}
                          className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl cursor-pointer disabled:opacity-50"
                        >
                          {cancellingOrderId === order.id
                            ? 'Cancelling...'
                            : 'Cancel Order'}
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
                            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-900 bg-amber-100/80 hover:bg-amber-200/80 rounded-xl cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-600" />
                            Rate &amp; Review Shop
                          </button>
                        )}
                      {order.status === 'delivered' &&
                        reviewedOrderIds.has(order.id) && (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold">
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
        <div className="pb-12">
          {/* AI Search status notice (shown only when active) */}
          {(aiSearchSummary || aiSearchError || aiSearching) && (
            <div className="page-width pt-4">
              {aiSearching && (
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--forest)] bg-[var(--secondary)] border border-[var(--border)] rounded-[8px] px-3.5 py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--primary)]" />
                  <span>Searching your neighbourhood catalogue with AI...</span>
                </div>
              )}
              {aiSearchSummary && (
                <div className="flex items-center justify-between gap-2 text-xs text-[var(--forest)] bg-[var(--secondary)] border border-[var(--border)] rounded-[8px] px-3.5 py-2">
                  <span>{aiSearchSummary}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAiSearchIds(null);
                      setAiSearchSummary(null);
                      setAiSearchError(null);
                      updateSearchValue('');
                    }}
                    className="underline font-semibold shrink-0 cursor-pointer text-[var(--primary)]"
                  >
                    Reset
                  </button>
                </div>
              )}
              {aiSearchError && (
                <div className="flex items-center justify-between gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-[8px] px-3.5 py-2">
                  <span>{aiSearchError}</span>
                  <button
                    type="button"
                    onClick={() => setAiSearchError(null)}
                    className="underline font-semibold shrink-0 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reference-Exact Hero Banner */}
          {activeSection === 'discover' && (
            <section className="page-width mt-4 sm:mt-6">
              <div className="hero-surface hero-fade-overlay min-h-[295px] sm:min-h-[330px] flex items-center">
                <img
                  src={GENERATED_ASSETS.heroCream}
                  alt="Mohalla Mart fresh groceries in a woven cotton bag"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-[64%_center] sm:object-right"
                />

                <div className="relative z-10 w-full md:max-w-[55%] p-6 sm:p-9 lg:px-10 lg:py-9">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[5px] border border-[var(--primary)]/20 bg-white/40 text-[var(--forest)] text-[10px] sm:text-[11px] font-semibold tracking-wide uppercase mb-3.5 sm:mb-4">
                    <Leaf className="w-3 h-3 text-[var(--primary)]" />
                    <span>FRESH FINDS. LOCAL LOVE.</span>
                  </div>

                  <h1 className="font-display text-[26px] sm:text-[36px] lg:text-[42px] font-extrabold text-[var(--forest)] leading-[1.15] tracking-tight">
                    Your Neighbourhood,
                    <br />
                    Your Marketplace.
                  </h1>

                  <p className="text-[var(--forest)]/90 text-xs sm:text-[13px] leading-[1.75] max-w-[345px] mt-3 sm:mt-3.5 mb-5">
                    Fresh groceries, daily essentials, and your favourite local shops. All just a few clicks away.
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById('discover-products-section')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="h-11 px-6 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                    >
                      <span>Shop your neighbourhood</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {onOpenLocalMarket && (
                      <button
                        type="button"
                        onClick={() => onOpenLocalMarket()}
                        className="h-11 px-4 rounded-[8px] bg-white/75 hover:bg-white text-[var(--forest)] border border-[var(--primary)]/20 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-4 text-[10px] font-medium text-[var(--forest)]">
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

              {/* 4-Column Benefits Strip */}
              <div className="border-b border-[var(--border)] py-5 sm:py-6 mb-7 grid grid-cols-2 lg:grid-cols-4 gap-y-4">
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
                    className={`flex items-center lg:justify-center gap-2.5 sm:gap-3 px-2 sm:px-3 ${
                      idx % 2 === 0 ? 'border-r border-[var(--border)]' : 'lg:border-r lg:border-[var(--border)]'
                    } ${idx === 3 ? 'lg:border-r-0' : ''}`}
                  >
                    <benefit.icon className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--primary)] shrink-0" />
                    <div className="min-w-0">
                      <strong className="block text-[11px] sm:text-xs font-semibold text-[var(--forest)] truncate">
                        {benefit.title}
                      </strong>
                      <small className="block text-[9px] sm:text-[10px] text-[var(--muted-foreground)] mt-0.5 truncate">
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
            <section className="page-width pt-7 pb-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-[25px] sm:text-[30px] font-bold text-[var(--forest)] tracking-tight">
                    Good shops. Great neighbours.
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1.5">
                    Explore verified local stores around {browseLocation.neighborhood}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openLocationModal}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-[var(--border)] bg-[var(--muted)] hover:bg-[var(--secondary)] text-xs font-semibold text-[var(--forest)] cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>{browseLocation.neighborhood.split(',')[0]} · Change</span>
                </button>
              </div>
            </section>
          )}

          {/* Pastel Category Picture Grid ("What's on your list?" / Shop by Category) */}
          <section className="page-width mb-7 sm:mb-8">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-[19px] sm:text-[22px] font-bold text-[var(--forest)]">
                What’s on your list?
              </h2>
              <button
                type="button"
                onClick={() => updateSelectedCategory('All')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                <span>{selectedCategory === 'All' ? 'Explore all' : 'Show all'}</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="grid grid-cols-4 lg:grid-cols-7 gap-x-3 gap-y-4 sm:gap-[19px]">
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
                    className="group flex flex-col items-center text-center gap-2 min-w-0 cursor-pointer"
                  >
                    <div
                      className={`w-full h-[84px] sm:h-[112px] rounded-[8px] flex items-center justify-center overflow-hidden transition-all duration-200 group-hover:-translate-y-0.5 ${tintClass} ${
                        active
                          ? 'ring-2 ring-[var(--primary)] ring-offset-2'
                          : 'border border-[var(--border)]/50'
                      }`}
                    >
                      <img
                        src={thumb}
                        alt={cat === 'All' ? 'All Items' : cat}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-[62px] h-[64px] sm:w-[88px] sm:h-[88px] rounded-[6px] object-cover shadow-2xs"
                      />
                    </div>
                    <div className="min-w-0 w-full">
                      <span
                        className={`block text-[10px] sm:text-xs font-semibold leading-snug line-clamp-2 ${
                          active ? 'text-[var(--primary)]' : 'text-[var(--foreground)]'
                        }`}
                      >
                        {cat === 'All' ? 'All Items' : cat}
                      </span>
                      <span className="hidden sm:block text-[10px] text-[var(--muted-foreground)] tabular-nums mt-0.5">
                        {count} items
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2-Column Pastel Promo Strip */}
          {activeSection === 'discover' && (
            <section className="page-width grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 my-7">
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
                      sub: 'Seasonal fruits & veggies, from local stores.',
                      cta: 'Pick your favourites',
                      cat: 'Groceries & Produce',
                      bg: 'bg-[var(--mint)]',
                      img: GENERATED_ASSETS.productBasket,
                    },
                    {
                      eyebrow: 'Your everyday, sorted',
                      title: 'Small needs. Big convenience.',
                      sub: 'Stock up on the essentials you love.',
                      cta: 'Stock up now',
                      cat: 'Spices & Pantry',
                      bg: 'bg-[var(--accent)]',
                      img: GENERATED_ASSETS.productPantry,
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
                  className={`group rounded-[8px] min-h-[144px] sm:min-h-[146px] p-5 sm:p-6 relative overflow-hidden text-left border border-[var(--border)]/60 hover:border-[var(--primary)]/50 transition-all cursor-pointer ${promo.bg}`}
                >
                  <div className="relative z-10 max-w-[66%] sm:max-w-[65%]">
                    <span className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-[1px] text-[var(--primary)]">
                      {promo.eyebrow}
                    </span>
                    <h3 className="font-display text-base sm:text-[21px] font-bold text-[var(--forest)] mt-1 leading-snug">
                      {promo.title}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-[var(--muted-foreground)] mt-1">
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
                    className="w-[94px] h-[88px] sm:w-[132px] sm:h-[118px] rounded-[10px] object-cover absolute -bottom-2 right-2 sm:right-3 shadow-sm group-hover:scale-[1.03] transition-transform"
                  />
                </button>
              ))}
            </section>
          )}

          {/* Popular Products Grid (2-up Mobile -> 6-up Desktop matching reference) */}
          {activeSection === 'discover' && (
            <section
              id="discover-products-section"
              className="page-width mb-9 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[19px] sm:text-[22px] font-bold text-[var(--forest)] tracking-tight">
                    {selectedCategory === 'All'
                      ? 'Popular in your neighbourhood'
                      : selectedCategory}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-[var(--muted-foreground)] mt-1 tabular-nums">
                    {isUsingLocalCatalog
                      ? `Everyday favourites · ${filteredLocalProducts.length} local items`
                      : `Everyday favourites · ${filteredProducts.length} live items`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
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
                    <option value="featured">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="stock_desc">In Stock First</option>
                  </select>
                  {products.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void fetchAiRecommendations()}
                      disabled={loadingRecs}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--forest)] bg-[var(--accent)] hover:bg-[var(--sunshine)] border border-[var(--border)] rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {loadingRecs ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
                      )}
                      AI Picks
                    </button>
                  )}
                  {onOpenLocalMarket && (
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

              {filteredProducts.length === 0 ? (
                products.length === 0 ? (
                  <div className="space-y-4">
                    {filteredLocalProducts.length === 0 ? (
                      <div className="p-8 rounded-[8px] border border-[var(--border)] bg-white text-center space-y-3">
                        <p className="text-sm text-[var(--muted-foreground)]">
                          No local items matched &ldquo;{searchQuery}&rdquo;
                          {selectedCategory !== 'All'
                            ? ` in ${selectedCategory}`
                            : ''}
                          .
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            updateSearchValue('');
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
                          Admin action: sync the starter 6 shops &amp; products into Firestore.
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
                        updateSearchValue('');
                        setAiSearchIds(null);
                        setAiSearchSummary(null);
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

              {/* Personalized AI Recommendations Panel (when Firestore products exist) */}
              {products.length > 0 && (
                <div className="p-4 sm:p-5 rounded-[8px] border border-[var(--border)] bg-white space-y-3 mm-card-shadow">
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

              <div className="flex flex-wrap items-center gap-2">
                {activeSection === 'shops' && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={shopSearchQuery}
                      onChange={(e) => setShopSearchQuery(e.target.value)}
                      placeholder="Search shops or areas..."
                      className="min-h-[38px] pl-8 pr-3 py-1.5 text-xs bg-[var(--muted)] border border-[var(--border)] rounded-[8px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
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

          {/* Reference Neighbourhood Community Banner */}
          {activeSection === 'discover' && (
            <section className="page-width my-7">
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

          {/* Reference 3-Step Guide */}
          {activeSection === 'discover' && (
            <section className="page-width pt-7 mt-8 border-t border-[var(--border)]">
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

      {/* Cart & Checkout Slide-over Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex justify-end">
          <div className="w-full sm:max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#0C831F] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Your Shopping Basket
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {cartItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearCart()}
                    className="text-xs font-semibold text-slate-500 hover:text-red-700 px-2 py-1.5 rounded-lg cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCloseCart}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer"
                  aria-label="Close cart"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#F7F9F8]">
              {cartItems.length === 0 ? (
                <div className="py-16 text-center space-y-3 text-sm text-slate-500">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-7 h-7 text-slate-300" />
                  </div>
                  <p className="font-medium text-slate-700">Your basket is empty.</p>
                  <button
                    type="button"
                    onClick={onCloseCart}
                    className="min-h-[42px] px-4 py-2 text-xs font-bold text-white bg-[#0C831F] rounded-xl cursor-pointer"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-3 p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
                    <div className="text-xs font-bold text-slate-900">
                      Delivery Address &amp; Contact
                    </div>
                    <input
                      type="text"
                      value={checkoutAddress ?? privateInfo?.savedAddress ?? browseLocation.address ?? ''}
                      onChange={(e) => setCheckoutAddress(e.target.value)}
                      placeholder="Full delivery street address, flat/house no."
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <input
                      type="tel"
                      value={checkoutPhone ?? privateInfo?.phone ?? ''}
                      onChange={(e) => setCheckoutPhone(e.target.value)}
                      placeholder="Contact phone number"
                      className="w-full min-h-[42px] px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>

                  {checkoutError && (
                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                      {checkoutError}
                    </div>
                  )}

                  {cartGroupedByVendor.map((group) => {
                    const subtotal =
                      Math.round(
                        group.items.reduce((sum, item) => {
                          const live = productMap[item.productId];
                          const unitPrice = live ? live.price : item.price;
                          return sum + unitPrice * item.quantity;
                        }, 0) * 100
                      ) / 100;
                    const total = Math.round((subtotal + DELIVERY_FEE) * 100) / 100;
                    const hasStockIssue = group.items.some((item) => {
                      const live = productMap[item.productId];
                      return (
                        !live ||
                        !live.isAvailable ||
                        live.stock <= 0 ||
                        item.quantity > live.stock
                      );
                    });

                    return (
                      <div
                        key={group.vendorId}
                        className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3.5 shadow-2xs"
                      >
                        <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                          <div className="text-sm font-bold text-slate-900">
                            {group.vendorName}
                          </div>
                          <span className="text-[11px] font-medium text-emerald-700">
                            {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                          </span>
                        </div>

                        <div className="space-y-3">
                          {group.items.map((item) => {
                            const liveProd = productMap[item.productId];
                            const livePrice = liveProd ? liveProd.price : item.price;
                            const liveName = liveProd ? liveProd.name : item.name;
                            const liveUnit = liveProd ? liveProd.unit : item.unit;
                            const priceChanged = Boolean(
                              liveProd && liveProd.price !== item.price
                            );
                            const isUnavailable =
                              !liveProd ||
                              !liveProd.isAvailable ||
                              liveProd.stock <= 0;
                            const exceedsStock = Boolean(
                              liveProd &&
                                liveProd.isAvailable &&
                                liveProd.stock > 0 &&
                                item.quantity > liveProd.stock
                            );
                            const atMaxStock = Boolean(
                              !liveProd ||
                                !liveProd.isAvailable ||
                                item.quantity >= liveProd.stock
                            );

                            return (
                              <div
                                key={item.productId}
                                className="flex items-start justify-between gap-3"
                              >
                                <div className="flex items-start gap-2.5 min-w-0">
                                  <img
                                    src={item.imageUrl || GENERATED_ASSETS.productBasket}
                                    alt={liveName}
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      e.currentTarget.src = GENERATED_ASSETS.productBasket;
                                    }}
                                    className="w-11 h-11 rounded-xl object-cover bg-slate-50 border border-slate-200 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-slate-900 truncate">
                                      {liveName}
                                    </div>
                                    <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                                      {formatINR(livePrice)} / {liveUnit} ·{' '}
                                      <span className="font-mono font-semibold text-slate-800">
                                        {formatINR(livePrice * item.quantity)}
                                      </span>
                                    </div>
                                    {priceChanged && (
                                      <div className="text-[11px] text-amber-700 mt-0.5">
                                        Live price updated (was {formatINR(item.price)})
                                      </div>
                                    )}
                                    {isUnavailable && (
                                      <div className="text-[11px] text-red-700 mt-0.5">
                                        Out of stock — remove to continue
                                      </div>
                                    )}
                                    {exceedsStock && liveProd && (
                                      <div className="flex items-center gap-2 text-[11px] text-amber-700 mt-0.5">
                                        <span>Only {liveProd.stock} left in stock</span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleSetCartQuantity(
                                              item.productId,
                                              liveProd.stock
                                            )
                                          }
                                          className="underline font-semibold cursor-pointer"
                                        >
                                          Adjust to {liveProd.stock}
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <div className="inline-flex items-center bg-[#0C831F] text-white rounded-lg">
                                    <button
                                      type="button"
                                      onClick={() => void handleStepCart(item.productId, -1)}
                                      className="w-7 h-7 flex items-center justify-center hover:bg-emerald-800 rounded-l-lg cursor-pointer"
                                      aria-label="Decrease quantity"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="text-xs font-mono font-bold w-6 text-center tabular-nums">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={atMaxStock}
                                      onClick={() => void handleStepCart(item.productId, 1)}
                                      className="w-7 h-7 flex items-center justify-center hover:bg-emerald-800 rounded-r-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                      aria-label="Increase quantity"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void handleRemoveFromCart(item.productId)}
                                    className="w-7 h-7 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                                    aria-label={`Remove ${liveName}`}
                                    title="Remove item"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5 tabular-nums">
                          <div className="flex justify-between text-slate-600">
                            <span>Item Total</span>
                            <span className="font-mono">{formatINR(subtotal)}</span>
                          </div>
                          <div className="flex justify-between text-slate-600">
                            <span>Neighbourhood Delivery</span>
                            <span className="font-mono">{formatINR(DELIVERY_FEE)}</span>
                          </div>
                          <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-100">
                            <span>Grand Total</span>
                            <span className="font-mono">{formatINR(total)}</span>
                          </div>
                        </div>

                        {hasStockIssue && (
                          <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                            Adjust or remove unavailable items above before placing this order.
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={placingVendorId === group.vendorId || hasStockIssue}
                          onClick={() => void handleCheckoutVendor(group)}
                          className="w-full min-h-[46px] py-2.5 px-4 text-xs sm:text-sm font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {placingVendorId === group.vendorId
                            ? 'Verifying Stock & Creating Order...'
                            : `Proceed to Pay ${formatINR(total)}`}
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Location Picker Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 shadow-2xl pb-safe">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Set Neighbourhood Location
              </h3>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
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
            <div className="flex items-center justify-end gap-2 pt-2">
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
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-md p-5 sm:p-6 space-y-4 shadow-2xl pb-safe"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Review {reviewOrder.vendorName}
              </h3>
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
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
                    className="p-2 cursor-pointer"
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

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="min-h-[42px] px-5 py-2 text-xs font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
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
        className="bg-white border border-[var(--border)] rounded-t-3xl sm:rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl my-auto pb-safe"
      >
        <div className="relative h-56 sm:h-64 bg-[var(--muted)]">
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
              <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--forest)] leading-snug">
                {product.name}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)] mt-1">
                {product.unit} ·{' '}
                {outOfStock ? (
                  <span className="text-red-600 font-semibold">Out of stock</span>
                ) : (
                  <span className="text-[var(--primary)] font-semibold">
                    {product.stock} in stock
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
    <article className="bg-[var(--card)] rounded-[8px] border border-[var(--border)] mm-card-shadow hover:border-[var(--primary)] hover:-translate-y-0.5 transition-all duration-200 p-2.5 sm:p-3 flex flex-col h-full min-w-0 relative">
      <button
        type="button"
        onClick={onInspect}
        className="w-full h-[128px] sm:h-[135px] rounded-[6px] bg-[var(--muted)] overflow-hidden relative text-left cursor-pointer block"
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
          className={`w-full h-full object-cover ${outOfStock ? 'grayscale opacity-65' : ''}`}
        />
      </button>

      <div className="flex items-center justify-between gap-1.5 text-[10px] text-[var(--muted-foreground)] mt-2 mb-1 min-w-0">
        {onClickVendor ? (
          <button
            type="button"
            onClick={onClickVendor}
            className="inline-flex items-center gap-1 truncate text-[var(--muted-foreground)] hover:text-[var(--primary)] font-medium text-left cursor-pointer"
          >
            <Store className="w-3 h-3 shrink-0 text-[var(--primary)]" />
            <span className="truncate">{product.vendorName}</span>
          </button>
        ) : (
          <span className="truncate">{product.category}</span>
        )}
        <span
          className={`shrink-0 tabular-nums ${
            outOfStock
              ? 'text-red-600 font-semibold'
              : product.stock <= 5
                ? 'text-amber-700 font-medium'
                : ''
          }`}
        >
          {outOfStock ? 'Out' : `${product.stock} left`}
        </span>
      </div>

      <button
        type="button"
        onClick={onInspect}
        className="text-left cursor-pointer group"
      >
        <h3 className="font-display text-xs font-semibold text-[var(--foreground)] group-hover:text-[var(--primary)] line-clamp-2 min-h-[34px] leading-[1.45]">
          {product.name}
        </h3>
      </button>

      <p className="text-[10px] sm:text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
        {product.unit}
      </p>

      {product.description && (
        <p
          onClick={onInspect}
          title={product.description}
          className="text-[10px] sm:text-[11px] text-[var(--muted-foreground)]/90 mt-1 line-clamp-2 leading-snug cursor-pointer"
        >
          {product.description}
        </p>
      )}

      <div className="flex items-center justify-between gap-1.5 mt-auto pt-3">
        <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums min-w-0">
          {formatINR(product.price)}
        </strong>

        {qtyInCart > 0 ? (
          <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] rounded-[5px] h-[36px] sm:h-[32px] shrink-0 overflow-hidden">
            <button
              type="button"
              onClick={() => onStep(-1)}
              className="w-[28px] h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white cursor-pointer transition-colors"
              aria-label="Remove one"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-[22px] text-center text-xs font-bold tabular-nums text-[var(--forest)]">
              {qtyInCart}
            </span>
            <button
              type="button"
              disabled={outOfStock || qtyInCart >= Math.min(50, product.stock)}
              onClick={() => onStep(1)}
              className="w-[28px] h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Add one"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={outOfStock}
            onClick={onAdd}
            className="min-h-[36px] sm:min-h-[32px] inline-flex items-center justify-center gap-1 px-3 rounded-[5px] border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:bg-[var(--muted)] disabled:border-[var(--border)] disabled:text-[var(--muted-foreground)] disabled:cursor-not-allowed"
          >
            <span>{outOfStock ? 'Sold out' : 'ADD'}</span>
            {!outOfStock && <Plus className="w-3 h-3" />}
          </button>
        )}
      </div>
    </article>
  );
};
