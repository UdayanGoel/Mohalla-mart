import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  LogOut,
  ShoppingBag,
  UserCheck,
  X,
  ShieldAlert,
  Sparkles,
  MapPin,
  Search,
  ChevronDown,
  LayoutGrid,
  Heart,
  Package,
  User as UserIcon,
  Loader2,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  logoutUser,
  OperationType,
  testConnection,
} from './lib/firebase';
import { DEFAULT_CENTER, formatINR } from './lib/geo';
import { MASTER_CATALOGUE_SEED } from './data/masterCatalogue';
import { seedMasterCatalogueIfEmpty } from './lib/seedCatalogue';
import { seedInitialMarketplaceIfEmpty } from './lib/seedMarketplace';
import {
  MARKET_CATEGORIES,
  type AppNotification,
  type CartItem,
  type CatalogueItem,
  type Delivery,
  type Order,
  type Product,
  type Review,
  type UserPrivateInfo,
  type UserProfile,
  type UserRole,
  type VendorProduct,
  type VendorShop,
} from './types/marketplace';
import { LOCAL_CATEGORIES } from './data/shops';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MapsProvider } from './components/MapsView';
import { MohallaMartLogo } from './components/MohallaMartLogo';
import { AuthOnboardingModal } from './components/AuthOnboardingModal';
import { AdminCatalogueModal } from './components/AdminCatalogueModal';
import { CustomerMarketplace } from './components/CustomerMarketplace';
import { VendorDashboard } from './components/VendorDashboard';
import { DeliveryDashboard } from './components/DeliveryDashboard';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { PaymentGatewayModal } from './components/PaymentGatewayModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { SetupGuideModal } from './components/SetupGuideModal';
import { CartProvider, useCart } from './context/CartContext';
import { LocalMarketplaceSection } from './components/marketplace/LocalMarketplaceSection';
import { CartBar } from './components/marketplace/CartBar';
import { CartSheet } from './components/marketplace/CartSheet';
import {
  MobileBottomNav,
  type CustomerMobileTab,
} from './components/marketplace/MobileBottomNav';
import { AccountSheet } from './components/marketplace/AccountSheet';

import {
  clearPendingPortalRole,
  getPendingPortalRole,
  normalizeUserRole,
  parseHashRole,
  resolveDashboardAccess,
  roleLabel,
  roleToHash,
  savePendingPortalRole,
} from './lib/roleAccess';

export default function App() {
  return (
    <ErrorBoundary>
      <MapsProvider>
        <CartProvider>
          <AppShell />
        </CartProvider>
      </MapsProvider>
    </ErrorBoundary>
  );
}

function AppShell() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);

  // Role-based auth & redirection state
  const [intendedRole, setIntendedRole] = useState<UserRole | null>(() =>
    getPendingPortalRole()
  );
  const intendedRoleRef = useRef<UserRole | null>(getPendingPortalRole());
  const registrationPendingRef = useRef<boolean>(false);
  const [authModalRole, setAuthModalRole] = useState<UserRole | null>(() =>
    getPendingPortalRole()
  );
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [roleAccessBanner, setRoleAccessBanner] = useState<string | null>(null);
  const [roleSwitchTarget, setRoleSwitchTarget] = useState<UserRole | null>(null);

  // Public marketplace catalog
  const [vendors, setVendors] = useState<VendorShop[]>([]);
  const [catalogueItems, setCatalogueItems] = useState<CatalogueItem[]>([]);
  const [adminCatalogueItems, setAdminCatalogueItems] = useState<CatalogueItem[]>([]);
  const [vendorProducts, setVendorProducts] = useState<VendorProduct[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [vendorsLoaded, setVendorsLoaded] = useState(false);
  const [catalogueLoaded, setCatalogueLoaded] = useState(false);
  const [productsLoaded, setProductsLoaded] = useState(false);
  const autoCatalogueSeedRef = useRef(false);
  const autoSeedAttemptedRef = useRef(false);

  // User-scoped operational state
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [vendorOrders, setVendorOrders] = useState<Order[]>([]);
  const [deliveryOrders, setDeliveryOrders] = useState<Order[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [availableDrivers, setAvailableDrivers] = useState<UserProfile[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // UI navigation & drawer states
  const [customerSection, setCustomerSection] = useState<
    'discover' | 'categories' | 'local_market' | 'shops' | 'orders'
  >('discover');
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [selectedLocalShopId, setSelectedLocalShopId] = useState<string | null>(null);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [adminCatalogueOpen, setAdminCatalogueOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);

  // Reference header -> CustomerMarketplace sync states
  const [headerSearchQuery, setHeaderSearchQuery] = useState('');
  const [headerCategory, setHeaderCategory] = useState<string>('All');
  const [headerNeighborhood, setHeaderNeighborhood] = useState<string>(
    DEFAULT_CENTER.neighborhood
  );
  const [openLocationTick, setOpenLocationTick] = useState(0);
  const [searchSubmitTick, setSearchSubmitTick] = useState(0);

  const {
    totalItems: localCartCount,
    subtotal: localCartSubtotal,
    openCart: openLocalCart,
  } = useCart();

  const openRoleAuth = useCallback(
    (role: UserRole, mode: 'login' | 'register' = 'login') => {
      setAuthModalRole(role);
      setAuthModalMode(mode);
      if (!profile) {
        intendedRoleRef.current = role;
        setIntendedRole(role);
        savePendingPortalRole(role);
      }
      setAuthModalOpen(true);
    },
    [profile]
  );

  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    void testConnection();
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      setProfile(null);
      setProfileLoaded(false);
      setPrivateInfo(null);
      setCartOpen(false);
      setAiDrawerOpen(false);
      setPaymentOrder(null);
      setSelectedVendorId(null);
      setCustomerSection('discover');
      if (!user) {
        setCartItems([]);
        setCustomerOrders([]);
        setVendorOrders([]);
        setDeliveryOrders([]);
        setDeliveries([]);
        setAvailableDrivers([]);
        setNotifications([]);
      }
    });
    return () => unsub();
  }, []);

  const isAdminUser = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser?.email?.toLowerCase() === 'goeludayan@gmail.com'
  );

  // Public catalog listeners (query constraints match Firestore list rules)
  useEffect(() => {
    const unsubVendors = onSnapshot(
      query(collection(db, 'vendors'), where('lat', '>=', -90)),
      (snap) => {
        setVendors(
          snap.docs.map((d) => {
            const data = d.data() as VendorShop;
            return { ...data, id: data.id || d.id };
          })
        );
        setVendorsLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'vendors')
    );

    const unsubCatalogue = onSnapshot(
      query(collection(db, 'catalogue'), where('isActive', '==', true)),
      (snap) => {
        setCatalogueItems(
          snap.docs.map((d) => {
            const data = d.data() as CatalogueItem;
            return { ...data, id: data.id || d.id };
          })
        );
        setCatalogueLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'catalogue')
    );

    const unsubVendorProducts = onSnapshot(
      query(collection(db, 'vendorProducts'), where('price', '>', 0)),
      (snap) => {
        setVendorProducts(
          snap.docs.map((d) => {
            const data = d.data() as VendorProduct;
            return { ...data, id: data.id || d.id };
          })
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'vendorProducts')
    );

    const unsubProducts = onSnapshot(
      query(collection(db, 'products'), where('price', '>', 0)),
      (snap) => {
        setProducts(
          snap.docs.map((d) => {
            const data = d.data() as Product;
            return { ...data, id: data.id || d.id };
          })
        );
        setProductsLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), where('rating', '>=', 1)),
      (snap) => {
        setReviews(snap.docs.map((d) => d.data() as Review));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    );

    return () => {
      unsubVendors();
      unsubCatalogue();
      unsubVendorProducts();
      unsubProducts();
      unsubReviews();
    };
  }, []);

  // Admin listener for full catalogue (including inactive items) + auto-seed Master Catalogue if empty
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdminUser) {
      setAdminCatalogueItems([]);
      return;
    }

    const unsubAdminCatalogue = onSnapshot(
      collection(db, 'catalogue'),
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data() as CatalogueItem;
          return { ...data, id: data.id || d.id };
        });
        setAdminCatalogueItems(list);
        if (list.length < MASTER_CATALOGUE_SEED.length && !autoCatalogueSeedRef.current) {
          autoCatalogueSeedRef.current = true;
          void seedMasterCatalogueIfEmpty(firebaseUser.uid)
            .then((res) => {
              if (res.addedCount > 0) {
                setRoleAccessBanner(
                  `Synced ${res.addedCount} curated products into the central Mohalla Mart Master Catalogue (${res.totalCatalogueCount} total).`
                );
              }
            })
            .catch((err) => {
              console.error('Auto-seeding master catalogue failed:', err);
              setRoleAccessBanner(
                `Unable to auto-sync Master Catalogue: ${err instanceof Error ? err.message : 'Check admin permissions.'}`
              );
            });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'catalogue')
    );

    return () => unsubAdminCatalogue();
  }, [authReady, firebaseUser, isAdminUser]);

  // Automatically populate starter shops and multi-vendor offers once Master Catalogue is ready and vendors are empty
  useEffect(() => {
    if (
      autoSeedAttemptedRef.current ||
      !authReady ||
      !firebaseUser ||
      !isAdminUser ||
      !catalogueLoaded ||
      catalogueItems.length === 0 ||
      !vendorsLoaded ||
      !productsLoaded ||
      vendors.length > 0 ||
      products.length > 0
    ) {
      return;
    }

    autoSeedAttemptedRef.current = true;
    let seedLat = profile?.lat;
    let seedLng = profile?.lng;
    let seedNeighborhood = profile?.neighborhood;
    try {
      const stored = localStorage.getItem('mohalla_mart_browse_location');
      if (stored) {
        const parsed = JSON.parse(stored) as {
          lat?: number;
          lng?: number;
          neighborhood?: string;
        };
        if (
          typeof parsed.lat === 'number' &&
          Number.isFinite(parsed.lat) &&
          typeof parsed.lng === 'number' &&
          Number.isFinite(parsed.lng)
        ) {
          seedLat = parsed.lat;
          seedLng = parsed.lng;
        }
        if (typeof parsed.neighborhood === 'string' && parsed.neighborhood.trim()) {
          seedNeighborhood = parsed.neighborhood.trim();
        }
      }
    } catch {
      // Ignore storage read issues
    }

    void seedInitialMarketplaceIfEmpty({
      ownerUid: firebaseUser.uid,
      lat: seedLat,
      lng: seedLng,
      neighborhood: seedNeighborhood,
    })
      .then(({ seeded, shopCount, productCount }) => {
        if (seeded) {
          setRoleAccessBanner(
            `Added ${shopCount} starter neighbourhood shops and ${productCount} products to your marketplace.`
          );
        }
      })
      .catch((err) => {
        console.error('Auto-seeding starter shops failed:', err);
      });
  }, [
    authReady,
    firebaseUser,
    isAdminUser,
    catalogueLoaded,
    catalogueItems.length,
    profile?.lat,
    profile?.lng,
    profile?.neighborhood,
    vendorsLoaded,
    productsLoaded,
    vendors.length,
    products.length,
  ]);

  // User profile, private PII, and notifications listeners
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    let active = true;

    const applyResolvedUserDoc = (rawData: UserProfile | null) => {
      if (!active) return;
      const normalizedRole = rawData ? normalizeUserRole(rawData.role) : null;
      if (rawData && normalizedRole) {
        const loaded: UserProfile = { ...rawData, role: normalizedRole };
        setProfile(loaded);

        const currentIntended = intendedRoleRef.current;
        if (currentIntended && currentIntended !== loaded.role) {
          setRoleAccessBanner(
            `This account is registered as a ${roleLabel(loaded.role)} in Firestore, so it opened your ${roleLabel(loaded.role)} Dashboard. Existing ${roleLabel(loaded.role)} accounts are never automatically converted to ${roleLabel(currentIntended)}.`
          );
          setRoleSwitchTarget(currentIntended);
        } else if (currentIntended && currentIntended === loaded.role) {
          setRoleAccessBanner(null);
          setRoleSwitchTarget(null);
        }
        intendedRoleRef.current = null;
        setIntendedRole(null);
        clearPendingPortalRole();

        if (loaded.role !== 'customer') {
          setCartOpen(false);
          setAiDrawerOpen(false);
          setPaymentOrder(null);
          setSelectedVendorId(null);
        }

        if (!registrationPendingRef.current) {
          setAuthModalOpen(false);
        }
      } else {
        const pendingRole = intendedRoleRef.current || getPendingPortalRole();
        setAuthModalRole((prev) => pendingRole || prev);
        setProfile(null);
        setAuthModalMode('register');
        setAuthModalOpen(true);
      }
      setProfileLoaded(true);
    };

    // Retrieve fresh user role from Firestore server on login/auth before falling back to live listener
    void getDocFromServer(doc(db, 'users', uid))
      .then((serverSnap) => {
        if (!active) return;
        if (serverSnap.exists()) {
          applyResolvedUserDoc(serverSnap.data() as UserProfile);
        }
      })
      .catch(() => {
        // Offline or transient network error — live onSnapshot below handles cache/retry
      });

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        applyResolvedUserDoc(snap.exists() ? (snap.data() as UserProfile) : null);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'contact'),
      (snap) => {
        setPrivateInfo(snap.exists() ? (snap.data() as UserPrivateInfo) : null);
      },
      (err) =>
        handleFirestoreError(
          err,
          OperationType.GET,
          `users/${uid}/private/contact`
        )
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as AppNotification)
          .sort((a, b) => {
            const ta =
              (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            const tb =
              (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
            return tb - ta;
          });
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    return () => {
      active = false;
      unsubUser();
      unsubPrivate();
      unsubNotifs();
    };
  }, [authReady, firebaseUser]);

  // Strict Role-Based Dashboard Redirection & Hash Guard
  useEffect(() => {
    const enforceRoute = () => {
      const requestedRole = parseHashRole(window.location.hash);
      const resolution = resolveDashboardAccess({
        authReady,
        hasFirebaseUser: Boolean(firebaseUser),
        profileLoaded,
        registeredRole: profile ? normalizeUserRole(profile.role) : null,
        intendedRole: null,
        requestedHashRole: requestedRole,
      });

      if (resolution.view === 'loading') return;

      if (resolution.promptAuthRole) {
        openRoleAuth(resolution.promptAuthRole, 'login');
      }

      if (resolution.view === 'register') {
        setAuthModalOpen(true);
        return;
      }

      if (resolution.bannerMessage) {
        setRoleAccessBanner(resolution.bannerMessage);
        setRoleSwitchTarget(resolution.switchTargetRole);
      }

      if (
        resolution.redirectHash &&
        window.location.hash !== resolution.redirectHash
      ) {
        window.history.replaceState(null, '', resolution.redirectHash);
      }
    };

    enforceRoute();
    window.addEventListener('hashchange', enforceRoute);
    return () => window.removeEventListener('hashchange', enforceRoute);
  }, [authReady, firebaseUser, profile, profileLoaded, openRoleAuth]);

  // Role-specific operational listeners (strictly scoped to registered role)
  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    const uid = firebaseUser.uid;
    const unsubs: Array<() => void> = [];

    if (profile.role === 'customer') {
      unsubs.push(
        onSnapshot(
          doc(db, 'carts', uid),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data() as { items?: CartItem[] };
              setCartItems(Array.isArray(data.items) ? data.items : []);
            } else {
              setCartItems([]);
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `carts/${uid}`)
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('customerId', '==', uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Order)
              .sort((a, b) => {
                const ta =
                  (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                const tb =
                  (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                return tb - ta;
              });
            setCustomerOrders(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
        )
      );
    }

    if (profile.role === 'vendor') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('vendorOwnerId', '==', uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Order)
              .sort((a, b) => {
                const ta =
                  (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                const tb =
                  (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                return tb - ta;
              });
            setVendorOrders(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
        )
      );

      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'users'),
            where('role', '==', 'delivery'),
            where('isAvailableForDelivery', '==', true)
          ),
          (snap) => {
            setAvailableDrivers(snap.docs.map((d) => d.data() as UserProfile));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
    }

    if (profile.role === 'delivery') {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'deliveries'), where('deliveryPartnerId', '==', uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Delivery)
              .sort((a, b) => {
                const ta =
                  (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                const tb =
                  (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                return tb - ta;
              });
            setDeliveries(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'deliveries')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), where('deliveryPartnerId', '==', uid)),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Order)
              .sort((a, b) => {
                const ta =
                  (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                const tb =
                  (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
                return tb - ta;
              });
            setDeliveryOrders(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
        )
      );
    }

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [authReady, firebaseUser, profile]);

  const myVendor = useMemo(
    () =>
      firebaseUser
        ? vendors.find((v) => v.ownerId === firebaseUser.uid) || null
        : null,
    [vendors, firebaseUser]
  );

  const myVendorOffers = useMemo(
    () =>
      firebaseUser
        ? vendorProducts.filter(
            (vp) =>
              vp.vendorOwnerId === firebaseUser.uid ||
              (myVendor !== null && vp.vendorId === myVendor.id)
          )
        : [],
    [vendorProducts, firebaseUser, myVendor]
  );

  const myProducts = useMemo(
    () =>
      firebaseUser
        ? products.filter(
            (p) =>
              p.vendorOwnerId === firebaseUser.uid ||
              p.vendorId === firebaseUser.uid
          )
        : [],
    [products, firebaseUser]
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(() => {
    const priceById: Record<string, number> = {};
    for (const p of products) priceById[p.id] = p.price;
    for (const vp of vendorProducts) priceById[vp.id] = vp.price;
    return (
      Math.round(
        cartItems.reduce(
          (sum, i) =>
            sum +
            (priceById[i.vendorProductId || i.productId] ?? i.price) *
              i.quantity,
          0
        ) * 100
      ) / 100
    );
  }, [cartItems, products, vendorProducts]);

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleUpdateCart = async (nextItems: CartItem[]) => {
    if (!firebaseUser || profile?.role !== 'customer') {
      openRoleAuth('customer', 'register');
      return;
    }
    setCartItems(nextItems);
    try {
      await setDoc(doc(db, 'carts', firebaseUser.uid), {
        userId: firebaseUser.uid,
        items: nextItems,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `carts/${firebaseUser.uid}`);
    }
  };

  // Strict role-based dashboard resolution
  const activeDashboardRole: UserRole = useMemo(() => {
    if (firebaseUser && profile) {
      return profile.role;
    }
    return 'customer';
  }, [firebaseUser, profile]);

  const handleLogout = async () => {
    setRoleAccessBanner(null);
    setRoleSwitchTarget(null);
    intendedRoleRef.current = null;
    setIntendedRole(null);
    clearPendingPortalRole();
    setAccountSheetOpen(false);
    setCartOpen(false);
    setAiDrawerOpen(false);
    setPaymentOrder(null);
    await logoutUser();
    window.history.replaceState(null, '', '#/discover');
  };

  const handleSwitchAccountToRole = async (targetRole: UserRole) => {
    await handleLogout();
    intendedRoleRef.current = targetRole;
    setIntendedRole(targetRole);
    savePendingPortalRole(targetRole);
    setAuthModalRole(targetRole);
    setAuthModalMode('register');
    setAuthModalOpen(true);
  };

  const combinedCartCount =
    cartCount > 0 ? cartCount : localCartCount;
  const combinedCartTotal =
    cartCount > 0 ? cartSubtotal : localCartSubtotal;

  const handleOpenUnifiedCart = () => {
    if (
      customerSection === 'local_market' ||
      (products.length === 0 && cartCount === 0) ||
      (localCartCount > 0 && cartCount === 0)
    ) {
      openLocalCart();
      return;
    }
    if (!firebaseUser) {
      openRoleAuth('customer', 'login');
      return;
    }
    setCartOpen(true);
  };

  const navCategories =
    catalogueItems.length === 0 && products.length === 0
      ? LOCAL_CATEGORIES
      : MARKET_CATEGORIES;

  return (
    <div
      className={`min-h-screen flex flex-col bg-white text-[var(--foreground)] ${
        activeDashboardRole === 'customer' && combinedCartCount > 0
          ? 'pb-[128px]'
          : 'pb-[70px]'
      } md:pb-0`}
    >
      {gmpQuotaExceeded && (
        <div className="bg-[var(--accent)] border-b border-[var(--border)] text-[var(--forest)] px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold hover:text-[var(--primary)]"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Sticky Header (Single-row 54px on mobile, two-tier on desktop) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[var(--border)]">
        <div className="page-width h-[54px] md:h-[72px] lg:h-[84px] flex items-center gap-2 sm:gap-4 lg:gap-7">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => {
              setSelectedVendorId(null);
              setSelectedLocalShopId(null);
              setAccountSheetOpen(false);
              if (activeDashboardRole === 'customer') {
                setCustomerSection('discover');
                setHeaderCategory('All');
              }
            }}
            className="cursor-pointer whitespace-nowrap shrink-0 min-h-[44px] inline-flex items-center"
          >
            <span className="sm:hidden">
              <MohallaMartLogo size="sm" />
            </span>
            <span className="hidden sm:inline-flex">
              <MohallaMartLogo />
            </span>
          </button>

          {activeDashboardRole === 'customer' ? (
            <>
              {/* Location Selector */}
              <div className="lg:border-l lg:border-[var(--border)] lg:pl-6 min-w-0 lg:min-w-[185px]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVendorId(null);
                    setCustomerSection('discover');
                    setOpenLocationTick((n) => n + 1);
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1.5 sm:gap-2 text-left cursor-pointer group max-w-[132px] sm:max-w-[230px] px-1"
                >
                  <MapPin className="w-4 h-4 text-[var(--primary)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[9px] sm:text-[10px] font-normal text-[var(--muted-foreground)] leading-none mb-0.5 sm:mb-1">
                      Delivering to
                    </div>
                    <div className="text-[11px] sm:text-xs font-semibold text-[var(--forest)] truncate flex items-center gap-0.5 sm:gap-1 group-hover:text-[var(--primary)]">
                      <span className="truncate">
                        {headerNeighborhood.split(',')[0]}
                      </span>
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    </div>
                  </div>
                </button>
              </div>

              {/* Integrated Desktop Product Search Bar (Mobile uses full-screen SearchOverlay trigger) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSelectedVendorId(null);
                  setSelectedLocalShopId(null);
                  if (customerSection !== 'discover') {
                    setCustomerSection('discover');
                  }
                  setSearchSubmitTick((n) => n + 1);
                  setTimeout(() => {
                    document
                      .getElementById('discover-products-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 40);
                }}
                className="hidden md:flex flex-1 min-w-0 h-[44px] lg:h-[46px] bg-[var(--muted)] border border-[var(--border)] focus-within:border-[var(--primary)] focus-within:bg-white rounded-[8px] px-3.5 items-center gap-2 transition-colors"
              >
                <Search className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                <input
                  type="text"
                  aria-label="Search products"
                  value={headerSearchQuery}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setHeaderSearchQuery(nextVal);
                    if (nextVal.trim()) {
                      if (selectedVendorId) setSelectedVendorId(null);
                      if (selectedLocalShopId) setSelectedLocalShopId(null);
                      if (customerSection !== 'discover') {
                        setCustomerSection('discover');
                      }
                    }
                  }}
                  placeholder='Search “apple”, “milk”, “amul butter”, “rice”, “atta”...'
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none text-sm lg:text-[13px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)]"
                />
                {headerSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setHeaderSearchQuery('')}
                    aria-label="Clear search"
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--forest)] cursor-pointer shrink-0 rounded-[6px]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                {headerSearchQuery.trim() && (
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-2.5 sm:px-3 min-h-[32px] rounded-[7px] bg-[var(--primary)] text-white hover:bg-[var(--forest)] text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <Search className="w-3 h-3" />
                    <span>Search</span>
                  </button>
                )}
              </form>

              {/* Desktop Header Actions */}
              <div className="hidden md:flex items-center gap-3 shrink-0">
                {!firebaseUser ? (
                  <button
                    type="button"
                    onClick={() => openRoleAuth('customer', 'login')}
                    className="h-11 px-3 rounded-[8px] inline-flex items-center gap-2 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--accent)] hover:text-[var(--forest)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <UserIcon className="w-4 h-4" />
                    <span>Login / Sign up</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="h-11 px-3 rounded-[8px] inline-flex items-center gap-2 text-xs font-medium text-[var(--forest)] hover:bg-[var(--accent)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4 text-[var(--primary)]" />
                    <span className="max-w-[110px] truncate">
                      {profile?.displayName ||
                        firebaseUser.displayName ||
                        firebaseUser.phoneNumber ||
                        'Account'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenUnifiedCart}
                  className="h-11 px-4 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>My Cart</span>
                  {combinedCartCount > 0 && (
                    <span>· {formatINR(combinedCartTotal)}</span>
                  )}
                </button>
              </div>
            </>
          ) : (
            /* Vendor & Delivery Partner Workspace Navigation */
            <>
              <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-[var(--muted-foreground)] ml-4 flex-1">
                <span className="text-[var(--primary)] font-semibold whitespace-nowrap">
                  {profile?.role === 'vendor'
                    ? 'Vendor Workspace'
                    : 'Delivery Partner Workspace'}
                </span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  className="hover:text-[var(--forest)] transition-colors cursor-pointer tabular-nums"
                >
                  Alerts ({unreadNotifCount})
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="hover:text-[var(--forest)] transition-colors cursor-pointer"
                >
                  Account
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="hover:text-[var(--forest)] transition-colors cursor-pointer"
                >
                  Testing Guide
                </button>
                {isAdminUser && (
                  <button
                    type="button"
                    onClick={() => setAdminCatalogueOpen(true)}
                    className="inline-flex items-center gap-1.5 text-[var(--primary)] hover:text-[var(--forest)] font-semibold transition-colors cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Master Catalogue ({adminCatalogueItems.length})</span>
                  </button>
                )}
              </nav>

              <div className="hidden md:flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="h-10 inline-flex items-center gap-1.5 px-4 rounded-[8px] bg-[var(--forest)] hover:bg-[var(--primary)] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}

          {/* Mobile Compact Actions (Cart + Account, 44px touch targets) */}
          <div className="md:hidden flex items-center gap-0.5 ml-auto shrink-0">
            {activeDashboardRole === 'customer' ? (
              <button
                type="button"
                onClick={handleOpenUnifiedCart}
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--forest)] hover:bg-[var(--muted)] rounded-xl cursor-pointer tabular-nums"
                aria-label="Open cart"
              >
                <ShoppingBag className="w-5 h-5" />
                {combinedCartCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--primary)] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                    {combinedCartCount}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--forest)] hover:bg-[var(--muted)] rounded-xl cursor-pointer tabular-nums"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--primary)] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setAccountSheetOpen(true)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--forest)] hover:bg-[var(--muted)] rounded-xl cursor-pointer"
              aria-label={firebaseUser ? 'Open account sheet' : 'Sign in or menu'}
            >
              {firebaseUser ? (
                <UserCheck className="w-5 h-5 text-[var(--primary)]" />
              ) : (
                <UserIcon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Category & Portal Sub-Navigation Strip (hidden on mobile to maximize viewport, preserved on tablet/desktop) */}
        {activeDashboardRole === 'customer' && (
          <nav
            aria-label="Categories"
            className="hidden md:flex page-width h-[46px] sm:h-[48px] items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar border-t border-[var(--border)]/60"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedVendorId(null);
                setSelectedLocalShopId(null);
                setCustomerSection('discover');
                setHeaderCategory('All');
              }}
              className={`border-r border-[var(--border)] pr-4 sm:pr-6 flex items-center gap-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                customerSection === 'discover' && headerCategory === 'All'
                  ? 'text-[var(--primary)]'
                  : 'text-[var(--forest)] hover:text-[var(--primary)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>All Categories</span>
            </button>

            {navCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedVendorId(null);
                  setSelectedLocalShopId(null);
                  setCustomerSection('discover');
                  setHeaderCategory(cat);
                  setTimeout(() => {
                    document
                      .getElementById('discover-products-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 50);
                }}
                className={`text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  customerSection === 'discover' && headerCategory === cat
                    ? 'text-[var(--primary)] font-semibold'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--primary)]'
                }`}
              >
                {cat}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setSelectedVendorId(null);
                setSelectedLocalShopId(null);
                setHeaderCategory('All');
                setCustomerSection('shops');
              }}
              className={`text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                customerSection === 'shops' || customerSection === 'local_market'
                  ? 'text-[var(--primary)] font-semibold'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--primary)]'
              }`}
            >
              Local Shops
            </button>

            <button
              type="button"
              onClick={() => {
                if (!firebaseUser) {
                  openRoleAuth('customer', 'login');
                  return;
                }
                setSelectedVendorId(null);
                setCustomerSection('orders');
              }}
              className={`text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                customerSection === 'orders'
                  ? 'text-[var(--primary)] font-semibold'
                  : 'text-[var(--muted-foreground)] hover:text-[var(--primary)]'
              }`}
            >
              My Orders
            </button>

            {!firebaseUser && (
              <div className="hidden md:flex items-center gap-4 ml-auto shrink-0">
                <button
                  type="button"
                  onClick={() => openRoleAuth('vendor', 'register')}
                  className="text-xs font-semibold text-[var(--primary)] hover:text-[var(--forest)] whitespace-nowrap cursor-pointer"
                >
                  Vendor Sign Up
                </button>
                <button
                  type="button"
                  onClick={() => openRoleAuth('vendor', 'login')}
                  className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)] whitespace-nowrap cursor-pointer"
                >
                  Vendor Portal
                </button>
                <button
                  type="button"
                  onClick={() => openRoleAuth('delivery', 'login')}
                  className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)] whitespace-nowrap cursor-pointer"
                >
                  Rider Portal
                </button>
              </div>
            )}

            {firebaseUser && (
              <div className="hidden lg:flex items-center gap-4 ml-auto shrink-0 text-xs">
                {isAdminUser && (
                  <button
                    type="button"
                    onClick={() => setAdminCatalogueOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 font-semibold text-[var(--primary)] hover:bg-emerald-100 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Master Catalogue</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  className="inline-flex items-center gap-1 text-[var(--muted-foreground)] hover:text-[var(--primary)] cursor-pointer tabular-nums"
                >
                  <Bell className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>Alerts ({unreadNotifCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="text-[var(--muted-foreground)] hover:text-[var(--primary)] cursor-pointer"
                >
                  Guide
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="text-[var(--muted-foreground)] hover:text-red-700 cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            )}
          </nav>
        )}
      </header>

      {/* Role-Based Redirection / Access Notice Banner */}
      {roleAccessBanner && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
          <div className="page-width flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <span className="leading-relaxed">{roleAccessBanner}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {firebaseUser && roleSwitchTarget && roleSwitchTarget !== profile?.role && (
                <button
                  type="button"
                  onClick={() => void handleSwitchAccountToRole(roleSwitchTarget)}
                  className="px-3 py-1.5 rounded-[7px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Use {roleLabel(roleSwitchTarget)} Account
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRoleAccessBanner(null);
                  setRoleSwitchTarget(null);
                }}
                className="text-amber-900 hover:underline font-semibold shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Strictly Role-Routed Viewport */}
      <main className="flex-1">
        {firebaseUser && !profileLoaded ? (
          <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-3">
            <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin mx-auto" />
            <h1 className="font-display text-lg font-bold text-[var(--forest)]">
              Verifying your registered account role…
            </h1>
            <p className="text-xs text-[var(--muted-foreground)]">
              Retrieving your profile from Firestore and opening your dedicated dashboard.
            </p>
          </div>
        ) : firebaseUser && profileLoaded && !profile ? (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-[var(--forest)]">
              Complete Your Role Registration
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              Select whether you are registering as a Customer, Vendor, or Delivery Partner to access your dedicated dashboard.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => openRoleAuth('vendor', 'register')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] cursor-pointer"
              >
                Register as Vendor
              </button>
              <button
                type="button"
                onClick={() => openRoleAuth('customer', 'register')}
                className="px-5 py-2.5 text-sm font-semibold text-[var(--forest)] bg-[var(--secondary)] hover:bg-[var(--accent)] border border-[var(--border)] rounded-[8px] cursor-pointer"
              >
                Register as Customer
              </button>
              <button
                type="button"
                onClick={() => openRoleAuth('delivery', 'register')}
                className="px-5 py-2.5 text-sm font-semibold text-[var(--forest)] bg-white hover:bg-[var(--muted)] border border-[var(--border)] rounded-[8px] cursor-pointer"
              >
                Register as Delivery Partner
              </button>
            </div>
          </div>
        ) : activeDashboardRole === 'vendor' && firebaseUser && profile ? (
          <VendorDashboard
            firebaseUser={firebaseUser}
            profile={profile}
            myVendor={myVendor}
            catalogueItems={catalogueItems}
            myVendorOffers={myVendorOffers}
            myProducts={myProducts}
            vendorOrders={vendorOrders}
            availableDrivers={availableDrivers}
          />
        ) : activeDashboardRole === 'delivery' && firebaseUser && profile ? (
          <DeliveryDashboard
            firebaseUser={firebaseUser}
            profile={profile}
            deliveries={deliveries}
            assignedOrders={deliveryOrders}
          />
        ) : (customerSection === 'local_market' || customerSection === 'shops') &&
          !vendorsLoaded &&
          !selectedVendorId ? (
          <div className="page-width py-16 text-center space-y-3">
            <Loader2 className="w-7 h-7 text-[var(--primary)] animate-spin mx-auto" />
            <p className="text-xs text-[var(--muted-foreground)]">
              Loading neighbourhood shops from Firestore...
            </p>
          </div>
        ) : (customerSection === 'local_market' || customerSection === 'shops') &&
          vendorsLoaded &&
          vendors.length === 0 &&
          !selectedVendorId ? (
          <LocalMarketplaceSection
            initialShopId={selectedLocalShopId}
            onShopChange={setSelectedLocalShopId}
          />
        ) : (
          <CustomerMarketplace
            activeSection={
              customerSection === 'local_market' ? 'shops' : customerSection
            }
            onChangeSection={(sec) => {
              if (sec === 'orders' && !firebaseUser) {
                openRoleAuth('customer', 'login');
                return;
              }
              setSelectedLocalShopId(null);
              setCustomerSection(sec);
            }}
            onOpenLocalMarket={(shopId) => {
              if (shopId && vendors.some((v) => v.id === shopId)) {
                setSelectedLocalShopId(null);
                setSelectedVendorId(shopId);
                return;
              }
              setSelectedVendorId(null);
              setSelectedLocalShopId(shopId ?? null);
              setHeaderCategory('All');
              setCustomerSection('shops');
            }}
            firebaseUser={firebaseUser}
            profile={profile}
            privateInfo={privateInfo}
            vendors={vendors}
            catalogueItems={catalogueItems}
            catalogueLoaded={catalogueLoaded}
            vendorProducts={vendorProducts}
            products={products}
            productsLoaded={productsLoaded}
            reviews={reviews}
            orders={customerOrders}
            cartItems={cartItems}
            cartOpen={cartOpen}
            onCloseCart={() => setCartOpen(false)}
            onUpdateCart={handleUpdateCart}
            onOpenAuth={() => openRoleAuth('customer', 'register')}
            onOpenVendorPortal={() => openRoleAuth('vendor', 'register')}
            onOpenAiAssistant={() => setAiDrawerOpen(true)}
            onOpenAdminCatalogue={
              isAdminUser ? () => setAdminCatalogueOpen(true) : undefined
            }
            onStartPayment={(ord) => setPaymentOrder(ord)}
            selectedVendorId={selectedVendorId}
            onSelectVendorId={setSelectedVendorId}
            externalSearchQuery={headerSearchQuery}
            onSearchSync={setHeaderSearchQuery}
            externalCategory={headerCategory}
            onCategorySync={setHeaderCategory}
            openLocationTick={openLocationTick}
            searchSubmitTick={searchSubmitTick}
            onNeighborhoodSync={setHeaderNeighborhood}
          />
        )}
      </main>

      {/* Site Footer */}
      <footer className="bg-[var(--muted)] border-t border-[var(--border)] mt-8 py-8">
        <div className="page-width flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-6 text-[11px] text-[var(--muted-foreground)]">
          <div>
            <MohallaMartLogo size="sm" />
            <p className="mt-2.5">Your Neighbourhood, Your Marketplace.</p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-6 gap-y-2 font-medium text-[var(--foreground)] w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedVendorId(null);
                setSelectedLocalShopId(null);
                setHeaderCategory('All');
                setCustomerSection('shops');
              }}
              className="text-left min-h-[36px] hover:text-[var(--primary)] cursor-pointer"
            >
              Local shops
            </button>
            <button
              type="button"
              onClick={() => openRoleAuth('vendor', 'register')}
              className="text-left min-h-[36px] hover:text-[var(--primary)] cursor-pointer"
            >
              Become a vendor
            </button>
            <button
              type="button"
              onClick={() => openRoleAuth('delivery', 'register')}
              className="text-left min-h-[36px] hover:text-[var(--primary)] cursor-pointer"
            >
              Deliver with us
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-left min-h-[36px] hover:text-[var(--primary)] cursor-pointer"
            >
              Setup &amp; Role Testing Guide
            </button>
          </div>

          <div>
            <p className="flex items-center gap-1">
              Made for your neighbourhood <Heart className="w-3 h-3 text-[var(--primary)] inline" />
            </p>
            <p className="mt-1.5">© 2026 Mohalla Mart · Google Maps Platform Enabled</p>
          </div>
        </div>
      </footer>

      {/* Desktop Floating AI Shopping Assistant Button (Mobile opens cleanly via AccountSheet & AI Picks) */}
      {activeDashboardRole === 'customer' && (
        <button
          type="button"
          onClick={() => setAiDrawerOpen(true)}
          aria-label="Open shopping assistant"
          title="Mohalla Shopping Assistant"
          className="hidden md:grid fixed bottom-6 right-6 w-[54px] h-[54px] rounded-full bg-[var(--primary)] hover:bg-[var(--forest)] text-white mm-float-shadow place-items-center z-35 transition-all cursor-pointer"
        >
          <Sparkles className="w-6 h-6" />
        </button>
      )}

      {/* Blinkit/Zepto-style Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        role={activeDashboardRole}
        isSignedIn={Boolean(firebaseUser)}
        activeTab={
          accountSheetOpen
            ? 'account'
            : ((customerSection === 'categories'
                ? 'categories'
                : customerSection === 'orders'
                  ? 'orders'
                  : 'discover') as CustomerMobileTab)
        }
        unreadNotifCount={unreadNotifCount}
        onSelectCustomerTab={(tab) => {
          if (tab === 'account') {
            setAccountSheetOpen(true);
            return;
          }
          setAccountSheetOpen(false);
          if (tab === 'orders') {
            if (!firebaseUser) {
              openRoleAuth('customer', 'login');
              return;
            }
            setSelectedVendorId(null);
            setCustomerSection('orders');
            return;
          }
          setSelectedVendorId(null);
          setSelectedLocalShopId(null);
          setCustomerSection(tab);
        }}
        onOpenAlerts={() => setNotifOpen(true)}
        onOpenAccount={() => setAccountSheetOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
      />

      {/* Modals & Drawers */}
      <AuthOnboardingModal
        key={firebaseUser?.uid || 'anon'}
        isOpen={authModalOpen}
        onClose={() => {
          setAuthModalOpen(false);
          if (!firebaseUser) {
            clearPendingPortalRole();
            intendedRoleRef.current = null;
            setIntendedRole(null);
            setAuthModalRole(null);
          }
        }}
        firebaseUser={firebaseUser}
        profile={profile}
        privateInfo={privateInfo}
        initialRole={authModalRole}
        initialMode={authModalMode}
        onSelectIntendedRole={(r) => {
          savePendingPortalRole(r);
          if (!profile) {
            intendedRoleRef.current = r;
            setIntendedRole(r);
          }
          setAuthModalRole(r);
        }}
        onRegistrationPending={(pending) => {
          registrationPendingRef.current = pending;
        }}
        onLogout={handleLogout}
        onSaved={(savedProfile) => {
          clearPendingPortalRole();
          intendedRoleRef.current = null;
          setIntendedRole(null);
          setRoleAccessBanner(null);
          setRoleSwitchTarget(null);
          setProfile(savedProfile);
          setProfileLoaded(true);
          window.history.replaceState(null, '', roleToHash(savedProfile.role));
        }}
      />

      <AiAssistantDrawer
        isOpen={aiDrawerOpen}
        onClose={() => setAiDrawerOpen(false)}
        products={products}
        vendors={vendors}
        cartItems={cartItems}
        neighborhood={profile?.neighborhood || headerNeighborhood || 'Local Neighbourhood'}
        onAddToCart={(prod) => {
          if (!firebaseUser || profile?.role !== 'customer') {
            setAiDrawerOpen(false);
            openRoleAuth('customer', 'register');
            return;
          }
          if (
            cartItems.length > 0 &&
            cartItems.some((i) => i.vendorId !== prod.vendorId)
          ) {
            setAiDrawerOpen(false);
            setSelectedVendorId(prod.vendorId);
            return;
          }
          const existing = cartItems.find((i) => i.productId === prod.id);
          const next = existing
            ? cartItems.map((i) =>
                i.productId === prod.id
                  ? { ...i, quantity: Math.min(50, prod.stock, i.quantity + 1) }
                  : i
              )
            : [
                ...cartItems,
                {
                  productId: prod.id,
                  offerSource: 'products' as const,
                  vendorId: prod.vendorId,
                  vendorOwnerId: prod.vendorOwnerId,
                  vendorName: prod.vendorName,
                  name: prod.name,
                  price: prod.price,
                  unit: prod.unit,
                  quantity: 1,
                  imageUrl: prod.imageUrl,
                },
              ];
          void handleUpdateCart(next);
        }}
        onSelectVendor={(vendorId) => {
          setAiDrawerOpen(false);
          setSelectedVendorId(vendorId);
        }}
      />

      <PaymentGatewayModal
        order={paymentOrder}
        onClose={() => setPaymentOrder(null)}
        onPaid={() => {
          setPaymentOrder(null);
          setCustomerSection('orders');
        }}
      />

      <NotificationsDrawer
        isOpen={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
      />

      <SetupGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
      />

      <AccountSheet
        isOpen={accountSheetOpen}
        onClose={() => setAccountSheetOpen(false)}
        firebaseUser={firebaseUser}
        profile={profile}
        privateInfo={privateInfo}
        unreadNotifCount={unreadNotifCount}
        isAdminUser={isAdminUser}
        onEditProfile={() => setAuthModalOpen(true)}
        onOpenRoleAuth={openRoleAuth}
        onOpenAlerts={() => setNotifOpen(true)}
        onOpenAiAssistant={() => setAiDrawerOpen(true)}
        onOpenGuide={() => setGuideOpen(true)}
        onOpenAdminCatalogue={() => setAdminCatalogueOpen(true)}
        onLogout={handleLogout}
      />

      {isAdminUser && firebaseUser && (
        <AdminCatalogueModal
          open={adminCatalogueOpen}
          onClose={() => setAdminCatalogueOpen(false)}
          adminUid={firebaseUser.uid}
          adminEmail={firebaseUser.email || ''}
          catalogueItems={
            adminCatalogueItems.length > 0 ? adminCatalogueItems : catalogueItems
          }
        />
      )}

      {activeDashboardRole === 'customer' && (
        <>
          <CartBar
            firestoreCount={cartCount}
            firestoreTotal={cartSubtotal}
            onOpenFirestoreCart={() => setCartOpen(true)}
          />
          <CartSheet
            onBrowseShops={() => {
              setSelectedVendorId(null);
              setSelectedLocalShopId(null);
              setHeaderCategory('All');
              setCustomerSection('shops');
            }}
          />
        </>
      )}
    </div>
  );
}
