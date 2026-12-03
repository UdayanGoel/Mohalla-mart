import React, { useEffect, useMemo, useState } from 'react';
import {
  Store,
  Package,
  ClipboardList,
  BarChart3,
  Plus,
  Minus,
  Sparkles,
  Link2,
  Image as ImageIcon,
  Trash2,
  Edit3,
  Check,
  X,
  Truck,
  Loader2,
  IndianRupee,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldAlert,
  Search,
  Tag,
} from 'lucide-react';
import {
  deleteDoc,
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
  validateImageUrl,
} from '../lib/firebase';
import {
  DEFAULT_CENTER,
  formatDateTime,
  formatINR,
  GENERATED_ASSETS,
  ROYALTY_FREE_PRODUCT_PRESETS,
  ROYALTY_FREE_SHOP_PRESETS,
} from '../lib/geo';
import { seedVendorCatalog } from '../lib/seedMarketplace';
import { safeParseJsonResponse } from '../lib/http';
import { searchCatalogueProducts } from '../lib/productSearch';
import {
  FIELD_LIMITS,
  MARKET_CATEGORIES,
  type CatalogueItem,
  type Order,
  type Product,
  type UserProfile,
  type VendorProduct,
  type VendorShop,
} from '../types/marketplace';
import { LocationPicker } from './MapsView';

interface VendorDashboardProps {
  firebaseUser: User;
  profile: UserProfile;
  myVendor: VendorShop | null;
  catalogueItems: CatalogueItem[];
  myVendorOffers: VendorProduct[];
  myProducts: Product[];
  vendorOrders: Order[];
  availableDrivers: UserProfile[];
}

export const VendorDashboard: React.FC<VendorDashboardProps> = ({
  firebaseUser,
  profile,
  myVendor,
  catalogueItems,
  myVendorOffers,
  myProducts,
  vendorOrders,
  availableDrivers,
}) => {
  const totalSkuCount = myVendorOffers.length + myProducts.length;
  const [tab, setTab] = useState<'orders' | 'catalog' | 'shop' | 'analytics'>(
    myVendor
      ? totalSkuCount === 0 && vendorOrders.length === 0
        ? 'catalog'
        : 'orders'
      : 'shop'
  );
  const [userPickedTab, setUserPickedTab] = useState(false);
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'all' | 'action' | 'active' | 'closed'
  >('all');

  useEffect(() => {
    if (myVendor && !userPickedTab) {
      setTab(
        totalSkuCount === 0 && vendorOrders.length === 0
          ? 'catalog'
          : 'orders'
      );
    }
  }, [myVendor, totalSkuCount, vendorOrders.length, userPickedTab]);

  // Shop form state
  const [shopName, setShopName] = useState(myVendor?.shopName || '');
  const [shopCategory, setShopCategory] = useState(
    myVendor?.category || MARKET_CATEGORIES[0]
  );
  const [shopDescription, setShopDescription] = useState(
    myVendor?.description || ''
  );
  const [shopAddress, setShopAddress] = useState(
    myVendor?.address || 'Shop 12, Main Market Lane'
  );
  const [shopNeighborhood, setShopNeighborhood] = useState(
    myVendor?.neighborhood || profile.neighborhood || DEFAULT_CENTER.neighborhood
  );
  const [shopLat, setShopLat] = useState(
    myVendor?.lat ?? profile.lat ?? DEFAULT_CENTER.lat
  );
  const [shopLng, setShopLng] = useState(
    myVendor?.lng ?? profile.lng ?? DEFAULT_CENTER.lng
  );
  const [shopImageUrl, setShopImageUrl] = useState(
    myVendor?.imageUrl || GENERATED_ASSETS.shopGreens
  );
  const [shopIsOpen, setShopIsOpen] = useState(myVendor?.isOpen ?? true);
  const [shopDeliveryFee, setShopDeliveryFee] = useState(
    myVendor?.deliveryFee !== undefined ? String(myVendor.deliveryFee) : '20'
  );
  const [shopEstimatedMins, setShopEstimatedMins] = useState(
    myVendor?.estimatedDeliveryMins !== undefined
      ? String(myVendor.estimatedDeliveryMins)
      : ''
  );
  const [savingShop, setSavingShop] = useState(false);
  const [shopError, setShopError] = useState<string | null>(null);

  useEffect(() => {
    if (!myVendor) return;
    setShopName(myVendor.shopName);
    setShopCategory(myVendor.category);
    setShopDescription(myVendor.description || '');
    setShopAddress(myVendor.address);
    setShopNeighborhood(myVendor.neighborhood);
    setShopLat(myVendor.lat);
    setShopLng(myVendor.lng);
    setShopImageUrl(myVendor.imageUrl || GENERATED_ASSETS.shopGreens);
    setShopIsOpen(myVendor.isOpen);
    setShopDeliveryFee(
      myVendor.deliveryFee !== undefined ? String(myVendor.deliveryFee) : '20'
    );
    setShopEstimatedMins(
      myVendor.estimatedDeliveryMins !== undefined
        ? String(myVendor.estimatedDeliveryMins)
        : ''
    );
  }, [myVendor]);

  // Master Catalogue Picker + Vendor Offer Modal state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState<string>('All');
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [selectedCatalogueItem, setSelectedCatalogueItem] =
    useState<CatalogueItem | null>(null);
  const [editingOffer, setEditingOffer] = useState<VendorProduct | null>(null);
  const [offerPrice, setOfferPrice] = useState('60');
  const [offerStock, setOfferStock] = useState('25');
  const [offerAvailable, setOfferAvailable] = useState(true);
  const [savingOffer, setSavingOffer] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [offerSearchFilter, setOfferSearchFilter] = useState('');
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);

  // Legacy Product modal state (preserved solely for editing/deleting legacy /products)
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pName, setPName] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pKeywords, setPKeywords] = useState('');
  const [pCategory, setPCategory] = useState<string>(MARKET_CATEGORIES[0]);
  const [pPrice, setPPrice] = useState('120');
  const [pUnit, setPUnit] = useState('500g');
  const [pStock, setPStock] = useState('25');
  const [pFeatures, setPFeatures] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pImageUrl, setPImageUrl] = useState<string>(
    GENERATED_ASSETS.productBasket
  );
  const [pAvailable, setPAvailable] = useState(true);
  const [generatingDesc, setGeneratingDesc] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productError, setProductError] = useState<string | null>(null);

  // Delivery assignment selection per order
  const [selectedDriverMap, setSelectedDriverMap] = useState<
    Record<string, string>
  >({});
  const [seedingSample, setSeedingSample] = useState(false);
  const [shopImagePreviewError, setShopImagePreviewError] = useState(false);
  const [productImagePreviewError, setProductImagePreviewError] = useState(false);
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState<string>('All');
  const [updatingProductId, setUpdatingProductId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogSuccess, setCatalogSuccess] = useState<string | null>(null);
  const [shopSuccess, setShopSuccess] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  const driverOptions = useMemo(() => [...availableDrivers], [availableDrivers]);

  const activeCatalogueItems = useMemo(
    () => catalogueItems.filter((c) => c.isActive !== false),
    [catalogueItems]
  );

  const catalogueById = useMemo(() => {
    const map = new Map<string, CatalogueItem>();
    for (const item of catalogueItems) {
      map.set(item.id, item);
    }
    return map;
  }, [catalogueItems]);

  const offerByCatalogueId = useMemo(() => {
    const map = new Map<string, VendorProduct>();
    for (const offer of myVendorOffers) {
      map.set(offer.catalogueId, offer);
    }
    return map;
  }, [myVendorOffers]);

  const pickerFilteredItems = useMemo(() => {
    const term = pickerSearch.trim();
    if (term) {
      return searchCatalogueProducts(activeCatalogueItems, term, {
        category: pickerCategory,
      });
    }
    return activeCatalogueItems.filter(
      (c) => pickerCategory === 'All' || c.category === pickerCategory
    );
  }, [activeCatalogueItems, pickerSearch, pickerCategory]);

  const joinedOffers = useMemo(() => {
    const getMillis = (ts: unknown): number => {
      if (ts && typeof ts === 'object' && 'toMillis' in ts) {
        return (ts as { toMillis: () => number }).toMillis();
      }
      return 0;
    };
    const rows = myVendorOffers
      .map((offer) => ({
        offer,
        catalogue: catalogueById.get(offer.catalogueId) || null,
      }))
      .sort(
        (a, b) =>
          getMillis(b.offer.updatedAt || b.offer.createdAt) -
          getMillis(a.offer.updatedAt || a.offer.createdAt)
      );

    const q = offerSearchFilter.trim().toLowerCase();
    return rows.filter(({ offer, catalogue }) => {
      if (
        catalogCategoryFilter !== 'All' &&
        catalogue?.category !== catalogCategoryFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = `${catalogue?.name || offer.catalogueId} ${catalogue?.brand || ''} ${catalogue?.category || ''} ${catalogue?.subcategory || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [myVendorOffers, catalogueById, catalogCategoryFilter, offerSearchFilter]);

  const sortedMyProducts = useMemo(() => {
    const getMillis = (ts: unknown): number => {
      if (ts && typeof ts === 'object' && 'toMillis' in ts) {
        return (ts as { toMillis: () => number }).toMillis();
      }
      return 0;
    };
    return [...myProducts].sort(
      (a, b) =>
        getMillis(b.updatedAt || b.createdAt) -
        getMillis(a.updatedAt || a.createdAt)
    );
  }, [myProducts]);

  const filteredMyProducts = useMemo(
    () =>
      catalogCategoryFilter === 'All'
        ? sortedMyProducts
        : sortedMyProducts.filter((p) => p.category === catalogCategoryFilter),
    [sortedMyProducts, catalogCategoryFilter]
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return vendorOrders;
    if (orderStatusFilter === 'action') {
      return vendorOrders.filter(
        (o) => o.status === 'placed' || o.status === 'accepted'
      );
    }
    if (orderStatusFilter === 'active') {
      return vendorOrders.filter((o) =>
        ['preparing', 'ready_for_pickup', 'out_for_delivery'].includes(o.status)
      );
    }
    return vendorOrders.filter((o) =>
      ['delivered', 'rejected', 'cancelled'].includes(o.status)
    );
  }, [vendorOrders, orderStatusFilter]);

  const analytics = useMemo(() => {
    const paidOrders = vendorOrders.filter(
      (o) =>
        o.paymentStatus === 'paid' &&
        o.status !== 'rejected' &&
        o.status !== 'cancelled'
    );
    const totalRevenue = paidOrders.reduce((s, o) => s + o.subtotal, 0);
    const deliveredCount = vendorOrders.filter(
      (o) => o.status === 'delivered'
    ).length;
    const activeCount = vendorOrders.filter((o) =>
      [
        'placed',
        'accepted',
        'preparing',
        'ready_for_pickup',
        'out_for_delivery',
      ].includes(o.status)
    ).length;
    const actionNeededCount = vendorOrders.filter(
      (o) => o.status === 'placed' || o.status === 'accepted'
    ).length;
    const lowStockOffers = myVendorOffers
      .filter((o) => o.stock <= 5)
      .map((o) => {
        const cat = catalogueById.get(o.catalogueId);
        return {
          id: o.id,
          name: cat?.name || o.catalogueId,
          stock: o.stock,
          unit: cat?.unit || '',
          kind: 'offer' as const,
          offer: o,
          catalogue: cat || null,
        };
      });
    const lowStockLegacy = myProducts
      .filter((p) => p.stock <= 5)
      .map((p) => ({
        id: p.id,
        name: p.name,
        stock: p.stock,
        unit: p.unit,
        kind: 'legacy' as const,
        product: p,
      }));
    const lowStockProducts = [...lowStockOffers, ...lowStockLegacy];

    const productSales: Record<
      string,
      { name: string; qty: number; rev: number }
    > = {};
    for (const o of paidOrders) {
      for (const item of o.items) {
        const cur = productSales[item.productId] || {
          name: item.name,
          qty: 0,
          rev: 0,
        };
        cur.qty += item.quantity;
        cur.rev += item.price * item.quantity;
        productSales[item.productId] = cur;
      }
    }
    const topProducts = Object.values(productSales)
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 5);

    const stageCounts = [
      {
        label: 'New / Accepted',
        count: vendorOrders.filter((o) =>
          ['placed', 'accepted'].includes(o.status)
        ).length,
        tone: 'bg-amber-500',
      },
      {
        label: 'Preparing & Ready',
        count: vendorOrders.filter((o) =>
          ['preparing', 'ready_for_pickup'].includes(o.status)
        ).length,
        tone: 'bg-emerald-500',
      },
      {
        label: 'Out for Delivery',
        count: vendorOrders.filter((o) => o.status === 'out_for_delivery')
          .length,
        tone: 'bg-slate-800',
      },
      {
        label: 'Delivered',
        count: deliveredCount,
        tone: 'bg-[#0C831F]',
      },
    ];

    const categoryInventory = MARKET_CATEGORIES.map((cat) => {
      const legacyItems = myProducts.filter((p) => p.category === cat);
      const catOffers = myVendorOffers.filter(
        (o) => catalogueById.get(o.catalogueId)?.category === cat
      );
      return {
        category: cat,
        count: catOffers.length + legacyItems.length,
        totalStock:
          catOffers.reduce((sum, o) => sum + o.stock, 0) +
          legacyItems.reduce((sum, p) => sum + p.stock, 0),
      };
    }).filter((c) => c.count > 0);

    return {
      totalRevenue,
      totalOrders: vendorOrders.length,
      deliveredCount,
      activeCount,
      actionNeededCount,
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
      avgOrderValue: paidOrders.length > 0 ? totalRevenue / paidOrders.length : 0,
      topProducts,
      stageCounts,
      categoryInventory,
    };
  }, [vendorOrders, myProducts, myVendorOffers, catalogueById]);

  const handleSeedSampleCatalog = async () => {
    setSeedingSample(true);
    setShopError(null);
    setCatalogError(null);
    try {
      await seedVendorCatalog({
        ownerUid: firebaseUser.uid,
        existingVendorId: myVendor?.id,
        existingVendorName: myVendor?.shopName,
        lat: myVendor?.lat ?? profile.lat ?? DEFAULT_CENTER.lat,
        lng: myVendor?.lng ?? profile.lng ?? DEFAULT_CENTER.lng,
        neighborhood:
          myVendor?.neighborhood ?? profile.neighborhood ?? DEFAULT_CENTER.neighborhood,
      });
      setUserPickedTab(true);
      setTab('catalog');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to seed sample catalog.';
      setShopError(msg);
      setCatalogError(msg);
    } finally {
      setSeedingSample(false);
    }
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = shopName.trim().slice(0, FIELD_LIMITS.SHOP_NAME_MAX);
    const cleanAddr = shopAddress.trim().slice(0, FIELD_LIMITS.ADDRESS_MAX);
    const cleanNeigh = shopNeighborhood
      .trim()
      .slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX);

    if (cleanName.length < 2 || cleanAddr.length < 3 || cleanNeigh.length < 2) {
      setShopError('Please fill in shop name, address, and neighbourhood.');
      return;
    }

    const feeNum = shopDeliveryFee.trim() === '' ? 20 : Number(shopDeliveryFee);
    if (!Number.isFinite(feeNum) || feeNum < 0 || feeNum > 500) {
      setShopError('Delivery fee must be between ₹0 and ₹500.');
      return;
    }

    const etaRaw = shopEstimatedMins.trim();
    let etaNum: number | undefined;
    if (etaRaw !== '') {
      const parsedEta = Number(etaRaw);
      if (!Number.isInteger(parsedEta) || parsedEta < 5 || parsedEta > 240) {
        setShopError('Estimated delivery time must be a whole number between 5 and 240 minutes.');
        return;
      }
      etaNum = parsedEta;
    }

    setSavingShop(true);
    setShopError(null);
    setShopSuccess(null);
    try {
      const cleanShopImageUrl = validateImageUrl(
        shopImageUrl,
        GENERATED_ASSETS.shopGreens
      );
      const vendorId = myVendor?.id || makeId('shop');
      if (myVendor) {
        await updateDoc(doc(db, 'vendors', vendorId), {
          shopName: cleanName,
          category: shopCategory,
          description: shopDescription.trim().slice(0, FIELD_LIMITS.SHOP_DESC_MAX),
          address: cleanAddr,
          neighborhood: cleanNeigh,
          lat: shopLat,
          lng: shopLng,
          imageUrl: cleanShopImageUrl,
          isOpen: shopIsOpen,
          isActive: true,
          deliveryRadiusKm: 10,
          deliveryFee: Math.round(feeNum * 100) / 100,
          ...(etaNum !== undefined ? { estimatedDeliveryMins: etaNum } : {}),
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `vendors/${vendorId}`)
        );
      } else {
        await setDoc(doc(db, 'vendors', vendorId), {
          id: vendorId,
          ownerId: firebaseUser.uid,
          shopName: cleanName,
          category: shopCategory,
          description: shopDescription.trim().slice(0, FIELD_LIMITS.SHOP_DESC_MAX),
          address: cleanAddr,
          neighborhood: cleanNeigh,
          lat: shopLat,
          lng: shopLng,
          imageUrl: cleanShopImageUrl,
          isOpen: shopIsOpen,
          isActive: true,
          deliveryRadiusKm: 10,
          deliveryFee: Math.round(feeNum * 100) / 100,
          ...(etaNum !== undefined ? { estimatedDeliveryMins: etaNum } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, `vendors/${vendorId}`)
        );
      }
      setShopImageUrl(cleanShopImageUrl);
      setShopSuccess('Storefront profile saved to Firestore.');
      setUserPickedTab(true);
      setTab('catalog');
    } catch (err) {
      setShopError(err instanceof Error ? err.message : 'Failed to save shop.');
    } finally {
      setSavingShop(false);
    }
  };

  const openOfferEditor = (
    catalogueItem: CatalogueItem,
    existing?: VendorProduct | null
  ) => {
    setOfferError(null);
    setSelectedCatalogueItem(catalogueItem);
    setEditingOffer(existing || null);
    setOfferPrice(existing ? String(existing.price) : '60');
    setOfferStock(existing ? String(existing.stock) : '25');
    setOfferAvailable(existing ? existing.isAvailable : true);
    setOfferModalOpen(true);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatalogueItem) return;

    const priceNum = Number(offerPrice);
    const stockRaw = Number(offerStock);
    const stockNum = Math.floor(stockRaw);

    if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 1000000) {
      setOfferError('Please enter a valid selling price between ₹0.01 and ₹10,00,000.');
      return;
    }
    if (
      !Number.isFinite(stockRaw) ||
      !Number.isInteger(stockRaw) ||
      stockNum < 0 ||
      stockNum > 100000
    ) {
      setOfferError('Please enter a whole-number stock quantity between 0 and 1,00,000.');
      return;
    }
    if (editingOffer && editingOffer.vendorOwnerId !== firebaseUser.uid) {
      setOfferError('You can only edit offers belonging to your own shop.');
      return;
    }

    setSavingOffer(true);
    setOfferError(null);
    setCatalogError(null);
    setCatalogSuccess(null);

    try {
      const resolvedVendorId = myVendor?.id || makeId('shop');
      const resolvedVendorName = (
        myVendor?.shopName ||
        (profile.displayName
          ? `${profile.displayName}'s Store`
          : 'My Neighbourhood Store')
      ).slice(0, FIELD_LIMITS.SHOP_NAME_MAX);

      const cleanPrice = Math.round(priceNum * 100) / 100;

      if (editingOffer) {
        await updateDoc(doc(db, 'vendorProducts', editingOffer.id), {
          vendorName: resolvedVendorName,
          price: cleanPrice,
          stock: stockNum,
          isAvailable: offerAvailable,
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(
            err,
            OperationType.UPDATE,
            `vendorProducts/${editingOffer.id}`
          )
        );
        setCatalogSuccess(
          `Updated "${selectedCatalogueItem.name}" offer (₹${cleanPrice}, stock: ${stockNum}).`
        );
      } else {
        const offerId = `vp_${resolvedVendorId}__${selectedCatalogueItem.id}`.slice(
          0,
          128
        );
        const batch = writeBatch(db);
        if (!myVendor) {
          batch.set(doc(db, 'vendors', resolvedVendorId), {
            id: resolvedVendorId,
            ownerId: firebaseUser.uid,
            shopName: resolvedVendorName,
            category: selectedCatalogueItem.category,
            description:
              'Local neighbourhood storefront on Mohalla Mart offering fresh everyday essentials.',
            address: (shopAddress.trim() || 'Shop 12, Main Market Lane').slice(0, 250),
            neighborhood: (
              profile.neighborhood || DEFAULT_CENTER.neighborhood
            ).slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX),
            lat: profile.lat ?? DEFAULT_CENTER.lat,
            lng: profile.lng ?? DEFAULT_CENTER.lng,
            imageUrl: GENERATED_ASSETS.shopGreens,
            isOpen: true,
            isActive: true,
            deliveryRadiusKm: 10,
            deliveryFee: 20,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'vendorProducts', offerId), {
          id: offerId,
          catalogueId: selectedCatalogueItem.id,
          vendorId: resolvedVendorId,
          vendorOwnerId: firebaseUser.uid,
          vendorName: resolvedVendorName,
          price: cleanPrice,
          stock: stockNum,
          isAvailable: offerAvailable,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await batch
          .commit()
          .catch((err) =>
            handleFirestoreError(err, OperationType.CREATE, `vendorProducts/${offerId}`)
          );
        setCatalogSuccess(
          `Added "${selectedCatalogueItem.name}" to your shop at ₹${cleanPrice}. Customers can now compare and order from your store.`
        );
      }

      setOfferModalOpen(false);
      setUserPickedTab(true);
      setTab('catalog');
    } catch (err) {
      setOfferError(
        err instanceof Error ? err.message : 'Unable to save product offer.'
      );
    } finally {
      setSavingOffer(false);
    }
  };

  const handleAdjustOfferStock = async (offer: VendorProduct, delta: number) => {
    if (offer.vendorOwnerId !== firebaseUser.uid) {
      setCatalogError('You can only update your own shop offers.');
      return;
    }
    const nextStock = Math.max(0, Math.min(100000, offer.stock + delta));
    if (nextStock === offer.stock) return;
    setUpdatingProductId(offer.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      await updateDoc(doc(db, 'vendorProducts', offer.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `vendorProducts/${offer.id}`)
      );
    } catch {
      setCatalogError('Unable to update offer stock right now.');
    } finally {
      setUpdatingProductId(null);
    }
  };

  const handleToggleOfferAvailability = async (offer: VendorProduct, label: string) => {
    if (offer.vendorOwnerId !== firebaseUser.uid) {
      setCatalogError('You can only update your own shop offers.');
      return;
    }
    setUpdatingProductId(offer.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      const nextAvail = !offer.isAvailable;
      await updateDoc(doc(db, 'vendorProducts', offer.id), {
        isAvailable: nextAvail,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `vendorProducts/${offer.id}`)
      );
      setCatalogSuccess(
        `"${label}" is now ${nextAvail ? 'Listed' : 'Paused'} in your storefront.`
      );
    } catch {
      setCatalogError('Unable to update availability.');
    } finally {
      setUpdatingProductId(null);
    }
  };

  const handleDeleteOffer = async (offer: VendorProduct, label: string) => {
    if (offer.vendorOwnerId !== firebaseUser.uid) {
      setCatalogError('You can only remove offers belonging to your shop.');
      setConfirmDeleteOfferId(null);
      return;
    }
    setUpdatingProductId(offer.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      await deleteDoc(doc(db, 'vendorProducts', offer.id)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `vendorProducts/${offer.id}`)
      );
      setConfirmDeleteOfferId(null);
      setCatalogSuccess(`Removed "${label}" from your shop inventory.`);
    } catch {
      setCatalogError('Unable to remove product from your shop.');
    } finally {
      setUpdatingProductId(null);
    }
  };

  const getDefaultProductImageForCategory = (category: string): string => {
    if (category === 'Bakery & Dairy') return GENERATED_ASSETS.shopBakery;
    if (category === 'Spices & Pantry') return GENERATED_ASSETS.productPantry;
    if (category === 'Snacks & Beverages') {
      return '/src/assets/images/prod_tea_biscuits_bhujia_1795800273536.jpg';
    }
    if (category === 'Household & Care') {
      return '/src/assets/images/prod_hand_sanitizer_soap_1795800399845.jpg';
    }
    return GENERATED_ASSETS.productBasket;
  };

  const openProductModal = (prod?: Product) => {
    setProductError(null);
    setCatalogError(null);
    setProductImagePreviewError(false);
    setPFeatures('');
    if (prod) {
      if (prod.vendorOwnerId !== firebaseUser.uid) {
        setCatalogError('You can only edit products owned by your vendor account.');
        return;
      }
      setEditingProduct(prod);
      setPName(prod.name);
      setPBrand(prod.brand || '');
      setPKeywords(
        Array.isArray(prod.keywords) ? prod.keywords.join(', ') : ''
      );
      setPCategory(prod.category);
      setPPrice(String(prod.price));
      setPUnit(prod.unit);
      setPStock(String(prod.stock));
      setPDesc(prod.description || '');
      setPImageUrl(
        prod.imageUrl || getDefaultProductImageForCategory(prod.category)
      );
      setPAvailable(prod.isAvailable);
    } else {
      const initialCat = myVendor?.category || MARKET_CATEGORIES[0];
      setEditingProduct(null);
      setPName('');
      setPBrand('');
      setPKeywords('');
      setPCategory(initialCat);
      setPPrice('120');
      setPUnit('500g');
      setPStock('25');
      setPDesc('');
      setPImageUrl(getDefaultProductImageForCategory(initialCat));
      setPAvailable(true);
    }
    setProductModalOpen(true);
  };

  const handleGenerateAiDescription = async () => {
    if (!pName.trim()) {
      setProductError('Enter a product name first so AI can write a description.');
      return;
    }
    setGeneratingDesc(true);
    setProductError(null);
    try {
      const res = await fetch('/api/ai/describe-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: pName,
          category: pCategory,
          features: pFeatures,
          unit: pUnit,
          price: Number(pPrice) || 0,
          shopName: myVendor?.shopName,
        }),
      });
      const parsed = await safeParseJsonResponse<{
        description?: string;
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.isJson || !parsed.data?.description) {
        setProductError(
          parsed.errorMessage ||
            parsed.data?.error ||
            'Could not generate description.'
        );
        return;
      }
      setPDesc(parsed.data.description);
    } catch {
      setProductError('Failed to connect to Gemini AI service.');
    } finally {
      setGeneratingDesc(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanName = pName.trim().slice(0, FIELD_LIMITS.PRODUCT_NAME_MAX);
    const cleanBrand = pBrand.trim().slice(0, FIELD_LIMITS.PRODUCT_BRAND_MAX);
    const cleanKeywords = pKeywords
      .split(',')
      .map((kw) => kw.trim().toLowerCase().slice(0, FIELD_LIMITS.PRODUCT_KEYWORD_LEN_MAX))
      .filter(Boolean)
      .slice(0, FIELD_LIMITS.PRODUCT_KEYWORDS_MAX);
    const cleanCategory = pCategory.trim().slice(0, FIELD_LIMITS.CATEGORY_MAX);
    const cleanDesc = pDesc.trim().slice(0, FIELD_LIMITS.PRODUCT_DESC_MAX);
    const cleanUnit = pUnit.trim().slice(0, FIELD_LIMITS.UNIT_MAX);
    const priceNum = Number(pPrice);
    const stockRaw = Number(pStock);
    const stockNum = Math.floor(stockRaw);

    if (cleanName.length < 2) {
      setProductError('Please enter a product name (at least 2 characters).');
      return;
    }
    if (cleanCategory.length < 2) {
      setProductError('Please select a valid product category.');
      return;
    }
    if (!cleanUnit) {
      setProductError('Please enter a product unit (e.g. 500g, 1L, 1 pack).');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 1000000) {
      setProductError('Please enter a valid price between ₹0.01 and ₹10,00,000.');
      return;
    }
    if (
      !Number.isFinite(stockRaw) ||
      !Number.isInteger(stockRaw) ||
      stockNum < 0 ||
      stockNum > 100000
    ) {
      setProductError('Please enter a whole-number stock quantity between 0 and 1,00,000.');
      return;
    }
    if (editingProduct && editingProduct.vendorOwnerId !== firebaseUser.uid) {
      setProductError('You can only edit products owned by your vendor account.');
      return;
    }

    setSavingProduct(true);
    setProductError(null);
    setCatalogError(null);
    setCatalogSuccess(null);

    try {
      const cleanProductImageUrl = validateImageUrl(
        pImageUrl,
        getDefaultProductImageForCategory(cleanCategory)
      );
      const productId = editingProduct?.id || makeId('prod');

      if (editingProduct) {
        await updateDoc(doc(db, 'products', productId), {
          name: cleanName,
          brand: cleanBrand,
          keywords: cleanKeywords,
          description: cleanDesc,
          category: cleanCategory,
          price: Math.round(priceNum * 100) / 100,
          unit: cleanUnit,
          stock: stockNum,
          imageUrl: cleanProductImageUrl,
          isAvailable: pAvailable,
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`)
        );
        setCatalogSuccess(
          `"${cleanName}" updated in Firestore and synced to the customer marketplace.`
        );
      } else {
        const batch = writeBatch(db);
        const resolvedVendorId = myVendor?.id || makeId('shop');
        const resolvedVendorName =
          myVendor?.shopName ||
          (profile.displayName
            ? `${profile.displayName}'s Store`.slice(0, FIELD_LIMITS.SHOP_NAME_MAX)
            : 'My Neighbourhood Store');

        // Ensure vendor storefront exists before product create rule evaluates existsAfter/getAfter
        if (!myVendor) {
          batch.set(doc(db, 'vendors', resolvedVendorId), {
            id: resolvedVendorId,
            ownerId: firebaseUser.uid,
            shopName: resolvedVendorName,
            category: cleanCategory,
            description:
              'Local neighbourhood storefront on Mohalla Mart offering fresh everyday essentials.',
            address: (shopAddress.trim() || 'Shop 12, Main Market Lane').slice(
              0,
              250
            ),
            neighborhood: (
              profile.neighborhood || DEFAULT_CENTER.neighborhood
            ).slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX),
            lat: profile.lat ?? DEFAULT_CENTER.lat,
            lng: profile.lng ?? DEFAULT_CENTER.lng,
            imageUrl: GENERATED_ASSETS.shopGreens,
            isOpen: true,
            deliveryRadiusKm: 10,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(doc(db, 'products', productId), {
          id: productId,
          vendorId: resolvedVendorId,
          vendorOwnerId: firebaseUser.uid,
          vendorName: resolvedVendorName,
          name: cleanName,
          ...(cleanBrand ? { brand: cleanBrand } : {}),
          ...(cleanKeywords.length > 0 ? { keywords: cleanKeywords } : {}),
          description: cleanDesc,
          category: cleanCategory,
          price: Math.round(priceNum * 100) / 100,
          unit: cleanUnit,
          stock: stockNum,
          imageUrl: cleanProductImageUrl,
          isAvailable: pAvailable,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await batch.commit().catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, `products/${productId}`)
        );
        setCatalogSuccess(
          `"${cleanName}" added to Firestore! Customers can now view and buy it live.`
        );
      }
      setUserPickedTab(true);
      setTab('catalog');
      setProductModalOpen(false);
    } catch (err) {
      setProductError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    if (prod.vendorOwnerId !== firebaseUser.uid) {
      setCatalogError('You can only delete products owned by your vendor account.');
      setConfirmDeleteId(null);
      return;
    }
    setUpdatingProductId(prod.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      await deleteDoc(doc(db, 'products', prod.id)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `products/${prod.id}`)
      );
      setConfirmDeleteId(null);
      setCatalogSuccess(`"${prod.name}" deleted from Firestore.`);
    } catch (err) {
      console.error('Delete product failed:', err);
      setCatalogError(
        err instanceof Error ? err.message : 'Unable to delete product.'
      );
    } finally {
      setUpdatingProductId(null);
    }
  };

  const handleQuickAdjustStock = async (prod: Product, delta: number) => {
    if (prod.vendorOwnerId !== firebaseUser.uid) {
      setCatalogError('You can only update your own products.');
      return;
    }
    const nextStock = Math.max(0, Math.min(100000, prod.stock + delta));
    if (nextStock === prod.stock) return;
    setUpdatingProductId(prod.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      await updateDoc(doc(db, 'products', prod.id), {
        stock: nextStock,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `products/${prod.id}`)
      );
    } catch (err) {
      console.error('Quick stock update failed:', err);
      setCatalogError('Unable to update stock right now.');
    } finally {
      setUpdatingProductId(null);
    }
  };

  const handleToggleProductAvailability = async (prod: Product) => {
    if (prod.vendorOwnerId !== firebaseUser.uid) {
      setCatalogError('You can only update your own products.');
      return;
    }
    setUpdatingProductId(prod.id);
    setCatalogError(null);
    setCatalogSuccess(null);
    try {
      const nextAvailable = !prod.isAvailable;
      await updateDoc(doc(db, 'products', prod.id), {
        isAvailable: nextAvailable,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `products/${prod.id}`)
      );
      setCatalogSuccess(
        `"${prod.name}" is now ${nextAvailable ? 'Listed' : 'Paused'} for customers.`
      );
    } catch (err) {
      console.error('Toggle product availability failed:', err);
      setCatalogError('Unable to update product availability.');
    } finally {
      setUpdatingProductId(null);
    }
  };

  const handleUpdateOrderStatus = async (
    order: Order,
    nextStatus: 'accepted' | 'preparing' | 'rejected'
  ) => {
    if (busyOrderId === order.id) return;
    setBusyOrderId(order.id);
    setOrderError(null);
    try {
      if (nextStatus === 'rejected' && order.paymentStatus === 'paid') {
        await runTransaction(db, async (tx) => {
          const restockRefs: Array<{
            ref: ReturnType<typeof doc>;
            stock: number;
            qty: number;
          }> = [];
          for (const item of order.items) {
            const targetCol =
              item.offerSource === 'vendorProducts' || item.vendorProductId
                ? 'vendorProducts'
                : 'products';
            const targetId = item.vendorProductId || item.productId;
            const pRef = doc(db, targetCol, targetId);
            const pSnap = await tx.get(pRef);
            if (pSnap.exists()) {
              const pData = pSnap.data() as { stock?: number };
              restockRefs.push({
                ref: pRef,
                stock: typeof pData.stock === 'number' ? pData.stock : 0,
                qty: item.quantity,
              });
            }
          }
          for (const r of restockRefs) {
            tx.update(r.ref, {
              stock: Math.min(100000, r.stock + r.qty),
              updatedAt: serverTimestamp(),
            });
          }
          tx.update(doc(db, 'orders', order.id), {
            status: 'rejected',
            updatedAt: serverTimestamp(),
          });
          const notifId = makeId('notif');
          tx.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: order.customerId,
            title: 'Order Rejected',
            message: `${order.vendorName} marked your order ${order.id} as rejected and restored stock.`,
            type: 'order',
            relatedId: order.id,
            isRead: false,
            createdAt: serverTimestamp(),
          });
        });
        return;
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'orders', order.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const notifId = makeId('notif');
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: order.customerId,
        title: `Order ${nextStatus === 'rejected' ? 'Rejected' : 'Updated'}`,
        message: `${order.vendorName} marked your order ${order.id} as ${nextStatus.replace(/_/g, ' ')}.`,
        type: 'order',
        relatedId: order.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (err) {
      console.error('Update order status failed:', err);
      setOrderError(
        err instanceof Error ? err.message : 'Unable to update order status.'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleDispatchDelivery = async (order: Order) => {
    if (!myVendor || driverOptions.length === 0 || busyOrderId === order.id) return;
    if (order.deliveryPartnerId) return;
    const driverUid = selectedDriverMap[order.id] || driverOptions[0].uid;
    const driver = driverOptions.find((d) => d.uid === driverUid);
    if (!driver) return;
    const driverName = driver.displayName || 'Local Delivery Partner';

    setBusyOrderId(order.id);
    setOrderError(null);
    try {
      const deliveryId = makeId('del');
      const batch = writeBatch(db);

      batch.update(doc(db, 'orders', order.id), {
        status: 'ready_for_pickup',
        deliveryPartnerId: driverUid,
        deliveryPartnerName: driverName,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'deliveries', deliveryId), {
        id: deliveryId,
        orderId: order.id,
        vendorId: myVendor.id,
        vendorOwnerId: firebaseUser.uid,
        vendorName: myVendor.shopName,
        vendorAddress: myVendor.address,
        vendorLat: myVendor.lat,
        vendorLng: myVendor.lng,
        customerId: order.customerId,
        customerName: order.customerName,
        customerAddress: order.deliveryAddress,
        customerLat: order.deliveryLat ?? myVendor.lat,
        customerLng: order.deliveryLng ?? myVendor.lng,
        customerPhone: order.customerPhone || '',
        deliveryPartnerId: driverUid,
        deliveryPartnerName: driverName,
        status: 'assigned',
        payoutAmount: order.deliveryFee || 25,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const nCust = makeId('notif');
      batch.set(doc(db, 'notifications', nCust), {
        id: nCust,
        userId: order.customerId,
        title: 'Order Ready & Rider Assigned',
        message: `${driverName} has been assigned to deliver your order from ${myVendor.shopName}.`,
        type: 'delivery',
        relatedId: order.id,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      const nDriver = makeId('notif');
      batch.set(doc(db, 'notifications', nDriver), {
        id: nDriver,
        userId: driverUid,
        title: 'New Delivery Assignment',
        message: `Pickup from ${myVendor.shopName} (${myVendor.address}) to ${order.deliveryAddress}.`,
        type: 'delivery',
        relatedId: deliveryId,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
    } catch (err) {
      console.error('Dispatch delivery failed:', err);
      setOrderError(
        err instanceof Error ? err.message : 'Unable to dispatch delivery.'
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  // Defense-in-depth authorization guard
  if (profile.role !== 'vendor') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-red-600 mx-auto" />
        <h1 className="font-display text-xl font-bold text-slate-900">
          Authorized Vendors Only
        </h1>
        <p className="text-sm text-slate-600">
          Your account is registered as a {profile.role}. Only authorized vendor accounts can access the Vendor Dashboard.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-6">
      {/* Storefront Command Header & Workspace Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-xl overflow-hidden border border-slate-200 bg-emerald-50 shrink-0 flex items-center justify-center">
              {myVendor?.imageUrl ? (
                <img
                  src={myVendor.imageUrl}
                  alt={myVendor.shopName}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.src = GENERATED_ASSETS.shopGreens;
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Store className="w-5 h-5 text-[#0C831F]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#0C831F]">
                  Vendor Workspace
                </span>
                {myVendor && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        myVendor.isOpen ? 'text-[#0C831F]' : 'text-slate-500'
                      }`}
                    >
                      {myVendor.isOpen ? 'Store Open' : 'Store Closed'}
                    </span>
                    <span className="text-slate-300 hidden sm:inline" aria-hidden="true">·</span>
                    <span className="text-slate-500 hidden sm:inline truncate">
                      {myVendor.neighborhood}
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display text-lg sm:text-2xl font-bold text-slate-900 mt-0.5 truncate">
                {myVendor ? myVendor.shopName : 'Launch Your Neighbourhood Shop'}
              </h1>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="flex items-center gap-1 p-1 bg-[#F7F9F8] border border-slate-200 rounded-xl overflow-x-auto no-scrollbar w-full sm:w-auto">
              {[
                { id: 'orders' as const, label: `Orders (${vendorOrders.length})`, mobileLabel: `Orders (${vendorOrders.length})`, icon: ClipboardList },
                { id: 'catalog' as const, label: `My Products (${totalSkuCount})`, mobileLabel: `Products (${totalSkuCount})`, icon: Package },
                { id: 'shop' as const, label: 'Shop Profile', mobileLabel: 'Shop', icon: Store },
                { id: 'analytics' as const, label: 'Analytics', mobileLabel: 'Stats', icon: BarChart3 },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setUserPickedTab(true);
                      setTab(item.id);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[40px] sm:min-h-[38px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0C831F] text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="sm:hidden">{item.mobileLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setPickerSearch('');
                setPickerCategory('All');
                setPickerOpen(true);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer shadow-2xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add from Master Catalogue
            </button>
          </div>
        </div>
      </div>

      {/* Persistent Business KPI Summary Strip */}
      {myVendor && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">Verified Sales</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-[#0C831F] flex items-center justify-center shrink-0">
                <IndianRupee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <div className="font-mono text-lg sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 tabular-nums truncate">
              {formatINR(analytics.totalRevenue)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Avg basket {formatINR(Math.round(analytics.avgOrderValue))}
            </div>
          </div>

          <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">Active Orders</span>
              <span
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  analytics.actionNeededCount > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <div className="font-mono text-lg sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 tabular-nums">
              {analytics.activeCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {analytics.actionNeededCount} waiting vendor action
            </div>
          </div>

          <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">Completed</span>
              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-[#0C831F] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <div className="font-mono text-lg sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 tabular-nums">
              {analytics.deliveredCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              Out of {analytics.totalOrders} total orders
            </div>
          </div>

          <div className="p-3.5 sm:p-5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] sm:text-xs font-medium text-slate-500">Low Stock Items</span>
              <span
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  analytics.lowStockCount > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-emerald-50 text-[#0C831F]'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
            </div>
            <div className="font-mono text-lg sm:text-2xl font-bold text-slate-900 mt-1.5 sm:mt-2 tabular-nums">
              {analytics.lowStockCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
              {totalSkuCount} total SKUs listed
            </div>
          </div>
        </div>
      )}

      {!myVendor && tab !== 'shop' && (
        <div className="space-y-3">
          {shopError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {shopError}
            </div>
          )}
          <div className="p-6 sm:p-8 rounded-2xl border border-emerald-200 bg-emerald-50/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Create your storefront to start selling
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Set up your shop profile manually or seed a ready-made sample storefront &amp; products in Firestore.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setUserPickedTab(true);
                  setTab('shop');
                }}
                className="flex-1 sm:flex-initial px-4 min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                Setup Shop Form
              </button>
              <button
                type="button"
                disabled={seedingSample}
                onClick={() => void handleSeedSampleCatalog()}
                className="flex-1 sm:flex-initial px-4 min-h-[42px] text-xs font-semibold text-amber-950 bg-[#F8CB46] hover:bg-amber-300 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {seedingSample ? 'Publishing...' : 'Seed Sample Shop & Products'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: ORDERS */}
      {tab === 'orders' && myVendor && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { key: 'all' as const, label: `All (${vendorOrders.length})` },
                {
                  key: 'action' as const,
                  label: `Action Needed (${analytics.actionNeededCount})`,
                },
                {
                  key: 'active' as const,
                  label: `In Progress (${
                    vendorOrders.filter((o) =>
                      ['preparing', 'ready_for_pickup', 'out_for_delivery'].includes(
                        o.status
                      )
                    ).length
                  })`,
                },
                {
                  key: 'closed' as const,
                  label: `Completed / Closed (${
                    vendorOrders.filter((o) =>
                      ['delivered', 'rejected', 'cancelled'].includes(o.status)
                    ).length
                  })`,
                },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setOrderStatusFilter(f.key)}
                  className={`px-3.5 min-h-[38px] text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    orderStatusFilter === f.key
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {orderError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-red-700">
              <span>{orderError}</span>
              <button
                type="button"
                onClick={() => setOrderError(null)}
                className="underline font-medium cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {filteredOrders.length === 0 ? (
            <div className="p-10 rounded-2xl border border-slate-200 bg-white text-center space-y-2">
              <ClipboardList className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                {vendorOrders.length === 0
                  ? 'No incoming orders yet. Orders placed by customers appear here immediately.'
                  : 'No orders match this status filter.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-mono text-slate-700">{order.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateTime(order.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            order.paymentStatus === 'paid'
                              ? 'text-[#0C831F] font-semibold'
                              : 'text-amber-700 font-semibold'
                          }
                        >
                          {order.paymentStatus === 'paid'
                            ? 'Paid · Verified'
                            : 'Awaiting Payment'}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 mt-1">
                        {order.customerName}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>
                          {order.deliveryAddress}
                          {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                        </span>
                      </p>
                    </div>

                    <div className="text-left sm:text-right shrink-0">
                      <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatINR(order.totalAmount)}
                      </div>
                      <div className="text-xs font-semibold capitalize text-[#0C831F]">
                        {order.status.replace(/_/g, ' ')}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F7F9F8] border border-slate-200/70 p-3 text-xs text-slate-700 space-y-1.5">
                    {order.items.map((it, i) => (
                      <div key={i} className="flex justify-between gap-3 tabular-nums">
                        <span className="font-medium text-slate-800">
                          {it.quantity} × {it.name}{' '}
                          <span className="text-slate-500 font-normal">({it.unit})</span>
                        </span>
                        <span className="font-mono font-semibold text-slate-900 shrink-0">
                          {formatINR(it.price * it.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {order.status === 'placed' && (
                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => void handleUpdateOrderStatus(order, 'accepted')}
                          className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {busyOrderId === order.id ? 'Updating...' : 'Accept Order'}
                        </button>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() => void handleUpdateOrderStatus(order, 'rejected')}
                          className="px-4 min-h-[42px] text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl cursor-pointer disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    )}

                    {order.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={() => void handleUpdateOrderStatus(order, 'preparing')}
                        className="w-full sm:w-auto px-4 min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
                      >
                        {busyOrderId === order.id ? 'Updating...' : 'Start Preparing Order'}
                      </button>
                    )}

                    {(order.status === 'preparing' ||
                      (order.status === 'ready_for_pickup' &&
                        !order.deliveryPartnerId)) && (
                      driverOptions.length === 0 ? (
                        <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 w-full">
                          No registered Delivery Partners are currently online. Ask a Delivery Partner to sign in and toggle Online to dispatch.
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                          <select
                            value={
                              selectedDriverMap[order.id] || driverOptions[0]?.uid || ''
                            }
                            onChange={(e) =>
                              setSelectedDriverMap((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="px-3 min-h-[42px] text-xs border border-slate-300 rounded-xl bg-white"
                          >
                            {driverOptions.map((drv) => (
                              <option key={drv.uid} value={drv.uid}>
                                {drv.displayName}
                                {drv.vehicleType ? ` · ${drv.vehicleType}` : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={busyOrderId === order.id}
                            onClick={() => void handleDispatchDelivery(order)}
                            className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer disabled:opacity-50"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            {busyOrderId === order.id
                              ? 'Dispatching...'
                              : 'Ready & Dispatch Delivery'}
                          </button>
                        </div>
                      )
                    )}

                    {order.deliveryPartnerName && (
                      <span className="text-xs text-[#0C831F] font-semibold">
                        Assigned Rider: {order.deliveryPartnerName}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANAGE MY PRODUCTS (MASTER CATALOGUE OFFERS + LEGACY LISTINGS) */}
      {tab === 'catalog' && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Manage My Products ({joinedOffers.length})
              </h2>
              <div className="flex items-center gap-2 px-3 h-[38px] rounded-xl border border-slate-200 bg-white">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={offerSearchFilter}
                  onChange={(e) => setOfferSearchFilter(e.target.value)}
                  placeholder="Filter my products..."
                  className="text-xs outline-none w-36 sm:w-44"
                />
              </div>
              <select
                value={catalogCategoryFilter}
                onChange={(e) => setCatalogCategoryFilter(e.target.value)}
                className="px-3 min-h-[38px] text-xs border border-slate-200 rounded-xl bg-white text-slate-700"
                aria-label="Filter inventory by category"
              >
                <option value="All">All Categories</option>
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              {totalSkuCount === 0 && (
                <button
                  type="button"
                  disabled={seedingSample}
                  onClick={() => void handleSeedSampleCatalog()}
                  className="px-3.5 min-h-[42px] text-xs font-semibold text-amber-950 bg-[#F8CB46] hover:bg-amber-300 rounded-xl cursor-pointer"
                >
                  {seedingSample ? 'Adding...' : 'Quick Add 8 Starter Items'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setPickerSearch('');
                  setPickerCategory('All');
                  setPickerOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer shadow-2xs"
              >
                <Plus className="w-4 h-4" />
                Add from Master Catalogue ({activeCatalogueItems.length})
              </button>
            </div>
          </div>

          <div className="px-4 py-3 rounded-xl bg-[#F7F9F8] border border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Mohalla Mart manages the central product catalogue (images, brands &amp; units). Select items from the Master Catalogue to set your shop&apos;s selling price, stock, and availability.
            </span>
          </div>

          {catalogSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs text-emerald-900">
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-[#0C831F] shrink-0" />
                {catalogSuccess}
              </span>
              <button
                type="button"
                onClick={() => setCatalogSuccess(null)}
                className="underline font-medium cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {catalogError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-2 text-xs text-red-700">
              <span>{catalogError}</span>
              <button
                type="button"
                onClick={() => setCatalogError(null)}
                className="underline font-medium cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {joinedOffers.length === 0 ? (
            <div className="p-10 rounded-2xl border border-slate-200 bg-white text-center text-sm text-slate-500 space-y-3">
              <p>
                {myVendorOffers.length === 0
                  ? 'You have not added any Master Catalogue products to your shop yet.'
                  : 'No shop offers match this filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPickerSearch('');
                  setPickerCategory('All');
                  setPickerOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Browse Master Catalogue
              </button>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9F8] border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">Master Product</th>
                      <th className="py-3.5 px-4 font-semibold">Category</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Your Price</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Stock</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {joinedOffers.map(({ offer, catalogue }) => {
                      const label = catalogue?.name || offer.catalogueId;
                      return (
                        <tr key={offer.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 max-w-[320px]">
                            <div className="flex items-center gap-3">
                              {catalogue?.imageUrl && (
                                <img
                                  src={catalogue.imageUrl}
                                  alt={label}
                                  referrerPolicy="no-referrer"
                                  className="w-11 h-11 rounded-lg object-contain bg-[#F7F9F8] p-1 border border-slate-200 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">{label}</div>
                                <div className="text-xs text-slate-500 truncate">
                                  {catalogue?.brand ? `${catalogue.brand} · ` : ''}
                                  {catalogue?.unit || 'Standard'}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {catalogue?.category || 'General'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatINR(offer.price)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5 font-mono tabular-nums">
                              <button
                                type="button"
                                disabled={updatingProductId === offer.id || offer.stock <= 0}
                                onClick={() => void handleAdjustOfferStock(offer, -1)}
                                className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                                aria-label="Decrease stock"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span
                                className={`w-8 text-center text-xs font-semibold ${
                                  offer.stock <= 5 ? 'text-amber-700' : 'text-slate-900'
                                }`}
                              >
                                {offer.stock}
                              </span>
                              <button
                                type="button"
                                disabled={updatingProductId === offer.id}
                                onClick={() => void handleAdjustOfferStock(offer, 1)}
                                className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                                aria-label="Increase stock"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            <button
                              type="button"
                              disabled={updatingProductId === offer.id}
                              onClick={() => void handleToggleOfferAvailability(offer, label)}
                              className={`underline font-semibold cursor-pointer disabled:opacity-50 ${
                                offer.isAvailable && offer.stock > 0
                                  ? 'text-[#0C831F]'
                                  : 'text-slate-500'
                              }`}
                            >
                              {offer.isAvailable
                                ? offer.stock > 0
                                  ? 'Listed'
                                  : 'Out of Stock'
                                : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {catalogue && (
                                <button
                                  type="button"
                                  onClick={() => openOfferEditor(catalogue, offer)}
                                  className="p-2 text-slate-500 hover:text-[#0C831F] hover:bg-emerald-50 rounded-lg cursor-pointer"
                                  title="Edit price & stock"
                                  aria-label={`Edit ${label}`}
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}
                              {confirmDeleteOfferId === offer.id ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={updatingProductId === offer.id}
                                    onClick={() => void handleDeleteOffer(offer, label)}
                                    className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-50"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteOfferId(null)}
                                    className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteOfferId(offer.id)}
                                  className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                  title="Remove from shop"
                                  aria-label={`Remove ${label}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="md:hidden space-y-3">
                {joinedOffers.map(({ offer, catalogue }) => {
                  const label = catalogue?.name || offer.catalogueId;
                  return (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
                    >
                      <div className="flex items-start gap-3">
                        {catalogue?.imageUrl && (
                          <img
                            src={catalogue.imageUrl}
                            alt={label}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-xl object-contain bg-[#F7F9F8] p-1 border border-slate-200 shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-semibold text-sm text-slate-900 line-clamp-2">
                              {label}
                            </h3>
                            <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                              {formatINR(offer.price)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {catalogue?.brand ? `${catalogue.brand} · ` : ''}
                            {catalogue?.unit || 'Unit'} · {catalogue?.category || 'Catalogue'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                        <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <span className="text-xs font-sans text-slate-500 mr-0.5">
                            Stock:
                          </span>
                          <button
                            type="button"
                            disabled={updatingProductId === offer.id || offer.stock <= 0}
                            onClick={() => void handleAdjustOfferStock(offer, -1)}
                            className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                            aria-label="Decrease stock"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-slate-900">
                            {offer.stock}
                          </span>
                          <button
                            type="button"
                            disabled={updatingProductId === offer.id}
                            onClick={() => void handleAdjustOfferStock(offer, 1)}
                            className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                            aria-label="Increase stock"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={updatingProductId === offer.id}
                          onClick={() => void handleToggleOfferAvailability(offer, label)}
                          className={`px-3 min-h-[40px] text-xs font-semibold rounded-xl border cursor-pointer disabled:opacity-50 ${
                            offer.isAvailable && offer.stock > 0
                              ? 'border-emerald-200 bg-emerald-50 text-[#0C831F]'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {offer.isAvailable
                            ? offer.stock > 0
                              ? 'Listed'
                              : 'Out of Stock'
                            : 'Paused'}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        {catalogue && (
                          <button
                            type="button"
                            onClick={() => openOfferEditor(catalogue, offer)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit Price &amp; Stock
                          </button>
                        )}
                        {confirmDeleteOfferId === offer.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={updatingProductId === offer.id}
                              onClick={() => void handleDeleteOffer(offer, label)}
                              className="px-3 min-h-[44px] text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOfferId(null)}
                              className="px-3 min-h-[44px] text-xs font-medium text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOfferId(offer.id)}
                            className="px-3.5 min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {filteredMyProducts.length > 0 && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-700">
                  Legacy Custom Shop Listings ({filteredMyProducts.length})
                </h3>
                <span className="text-[11px] text-slate-500">
                  Earlier direct listings preserved for existing customers
                </span>
              </div>
              <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F9F8] border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">Product</th>
                      <th className="py-3.5 px-4 font-semibold">Category</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Price</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Stock</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMyProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 max-w-[320px]">
                          <div className="flex items-center gap-3">
                            <img
                              src={p.imageUrl || GENERATED_ASSETS.productBasket}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.src = GENERATED_ASSETS.productBasket;
                              }}
                              className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{p.name}</div>
                              <div className="text-xs text-slate-500">
                                {p.brand ? `${p.brand} · ` : ''}
                                {p.unit} · Added {formatDateTime(p.createdAt)}
                              </div>
                              {p.description && (
                                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {p.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {p.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatINR(p.price)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 font-mono tabular-nums">
                            <button
                              type="button"
                              disabled={updatingProductId === p.id || p.stock <= 0}
                              onClick={() => void handleQuickAdjustStock(p, -1)}
                              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                              title="Decrease stock by 1"
                              aria-label="Decrease stock"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span
                              className={`w-8 text-center text-xs font-semibold ${
                                p.stock <= 5 ? 'text-amber-700' : 'text-slate-900'
                              }`}
                            >
                              {p.stock}
                            </span>
                            <button
                              type="button"
                              disabled={updatingProductId === p.id}
                              onClick={() => void handleQuickAdjustStock(p, 1)}
                              className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                              title="Increase stock by 1"
                              aria-label="Increase stock"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs whitespace-nowrap">
                          <button
                            type="button"
                            disabled={updatingProductId === p.id}
                            onClick={() => void handleToggleProductAvailability(p)}
                            className={`underline font-semibold cursor-pointer disabled:opacity-50 ${
                              p.isAvailable && p.stock > 0
                                ? 'text-[#0C831F]'
                                : 'text-slate-500'
                            }`}
                          >
                            {p.isAvailable
                              ? p.stock > 0
                                ? 'Listed'
                                : 'Out of Stock'
                              : 'Paused'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openProductModal(p)}
                              className="p-2 text-slate-500 hover:text-[#0C831F] hover:bg-emerald-50 rounded-lg cursor-pointer"
                              title="Edit product"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {confirmDeleteId === p.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={updatingProductId === p.id}
                                  onClick={() => void handleDeleteProduct(p)}
                                  className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-50"
                                >
                                  {updatingProductId === p.id ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(p.id)}
                                className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                title="Delete product"
                                aria-label={`Delete ${p.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Touch-Friendly Inventory Cards */}
              <div className="md:hidden space-y-3">
                {filteredMyProducts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={p.imageUrl || GENERATED_ASSETS.productBasket}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.src = GENERATED_ASSETS.productBasket;
                        }}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-sm text-slate-900 line-clamp-2">
                            {p.name}
                          </h3>
                          <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                            {formatINR(p.price)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {p.brand ? `${p.brand} · ` : ''}
                          {p.unit} · {p.category} · {formatDateTime(p.createdAt)}
                        </p>
                        {p.description && (
                          <p className="text-xs text-slate-600 line-clamp-2 mt-1">
                            {p.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                      <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <span className="text-xs font-sans text-slate-500 mr-0.5">
                          Stock:
                        </span>
                        <button
                          type="button"
                          disabled={updatingProductId === p.id || p.stock <= 0}
                          onClick={() => void handleQuickAdjustStock(p, -1)}
                          className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                          aria-label="Decrease stock"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          className={`w-8 text-center text-xs font-bold ${
                            p.stock <= 5 ? 'text-amber-700' : 'text-slate-900'
                          }`}
                        >
                          {p.stock}
                        </span>
                        <button
                          type="button"
                          disabled={updatingProductId === p.id}
                          onClick={() => void handleQuickAdjustStock(p, 1)}
                          className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40"
                          aria-label="Increase stock"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={updatingProductId === p.id}
                        onClick={() => void handleToggleProductAvailability(p)}
                        className={`px-3 min-h-[40px] text-xs font-semibold rounded-xl border cursor-pointer disabled:opacity-50 ${
                          p.isAvailable && p.stock > 0
                            ? 'border-emerald-200 bg-emerald-50 text-[#0C831F]'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {p.isAvailable
                          ? p.stock > 0
                            ? 'Listed'
                            : 'Out of Stock'
                          : 'Paused'}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openProductModal(p)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit Details
                      </button>
                      {confirmDeleteId === p.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={updatingProductId === p.id}
                            onClick={() => void handleDeleteProduct(p)}
                            className="px-3 min-h-[44px] text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl cursor-pointer disabled:opacity-50"
                          >
                            {updatingProductId === p.id ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 min-h-[44px] text-xs font-medium text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="px-3.5 min-h-[44px] inline-flex items-center justify-center gap-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl cursor-pointer"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SHOP PROFILE */}
      {tab === 'shop' && (
        <form
          onSubmit={handleSaveShop}
          className="max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {myVendor ? 'Edit Storefront Profile' : 'Register Neighbourhood Storefront'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customers discover your shop by category, photo, and pin coordinates.
              </p>
            </div>
            {!myVendor && (
              <button
                type="button"
                disabled={seedingSample}
                onClick={() => void handleSeedSampleCatalog()}
                className="px-4 min-h-[40px] text-xs font-semibold text-amber-950 bg-[#F8CB46] hover:bg-amber-300 rounded-xl cursor-pointer"
              >
                {seedingSample ? 'Publishing...' : 'Quick Seed Sample Shop'}
              </button>
            )}
          </div>

          {shopSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
              {shopSuccess}
            </div>
          )}

          {shopError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {shopError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Shop Name *
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.SHOP_NAME_MAX}
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="e.g. Sharma Fresh Grocers"
                className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Primary Category *
              </label>
              <select
                value={shopCategory}
                onChange={(e) => setShopCategory(e.target.value)}
                className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              >
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              About Your Shop
            </label>
            <textarea
              rows={3}
              maxLength={FIELD_LIMITS.SHOP_DESC_MAX}
              value={shopDescription}
              onChange={(e) => setShopDescription(e.target.value)}
              placeholder="Tell neighbours what makes your shop special..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
            />
          </div>

          <div className="space-y-3">
            <label
              htmlFor="vendor-shop-image-url"
              className="block text-xs font-semibold text-slate-700"
            >
              Shop Photo URL (Stored directly in Firestore — no Firebase Storage needed)
            </label>
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="w-32 h-22 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shrink-0 flex items-center justify-center">
                {!shopImagePreviewError && shopImageUrl.trim() ? (
                  <img
                    src={shopImageUrl}
                    alt="Shop preview"
                    referrerPolicy="no-referrer"
                    onError={() => setShopImagePreviewError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center px-2 text-[11px] text-slate-500 flex flex-col items-center gap-1">
                    <ImageIcon className="w-4 h-4 text-slate-400" />
                    <span>No preview</span>
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2.5">
                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="vendor-shop-image-url"
                    type="text"
                    inputMode="url"
                    maxLength={2000}
                    value={shopImageUrl}
                    onChange={(e) => {
                      setShopImageUrl(e.target.value);
                      setShopImagePreviewError(false);
                    }}
                    placeholder="https://example.com/my-shop-photo.jpg"
                    className="w-full pl-9 pr-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                  />
                </div>
                {shopImagePreviewError && (
                  <p className="text-[11px] text-amber-700 font-medium">
                    Preview could not load this URL. Double-check the link or pick a preset image below.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {ROYALTY_FREE_SHOP_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setShopImageUrl(preset.url);
                        setShopImagePreviewError(false);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
                        shopImageUrl === preset.url
                          ? 'border-[#0C831F] bg-emerald-50 text-[#0C831F] font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Shop Location &amp; Map Coordinates
            </label>
            <LocationPicker
              address={shopAddress}
              neighborhood={shopNeighborhood}
              lat={shopLat}
              lng={shopLng}
              onChange={(next) => {
                setShopAddress(next.address);
                setShopNeighborhood(next.neighborhood);
                setShopLat(next.lat);
                setShopLng(next.lng);
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Standard Delivery Charge (₹)
              </label>
              <input
                type="number"
                min="0"
                max="500"
                step="1"
                value={shopDeliveryFee}
                onChange={(e) => setShopDeliveryFee(e.target.value)}
                placeholder="e.g. 20"
                className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Estimated Delivery Time (Minutes · Optional)
              </label>
              <input
                type="number"
                min="5"
                max="240"
                step="1"
                value={shopEstimatedMins}
                onChange={(e) => setShopEstimatedMins(e.target.value)}
                placeholder="Leave blank if variable"
                className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer min-h-[40px]">
            <input
              type="checkbox"
              checked={shopIsOpen}
              onChange={(e) => setShopIsOpen(e.target.checked)}
              className="w-4 h-4 accent-[#0C831F] rounded"
            />
            <span>Storefront is currently open for orders</span>
          </label>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              disabled={savingShop}
              className="w-full sm:w-auto px-6 min-h-[44px] text-sm font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
            >
              {savingShop ? 'Saving Storefront...' : 'Save Shop Profile'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 4: ANALYTICS */}
      {tab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Selling Products */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Top Selling Products
                </h3>
                <span className="text-xs text-slate-500">By verified revenue</span>
              </div>
              {analytics.topProducts.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Sales breakdown will appear here once customers complete paid orders.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {analytics.topProducts.map((tp) => {
                    const pct =
                      analytics.totalRevenue > 0
                        ? Math.round((tp.rev / analytics.totalRevenue) * 100)
                        : 0;
                    return (
                      <div key={tp.name} className="space-y-1.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-xs">
                          <span className="font-semibold text-slate-900 truncate">
                            {tp.name}
                          </span>
                          <span className="font-mono text-slate-600 tabular-nums shrink-0 text-[11px] sm:text-xs">
                            {tp.qty} sold · {formatINR(tp.rev)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-[#0C831F] rounded-full transition-all"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Order Pipeline & Inventory Split */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 shadow-2xs">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Order Fulfillment Pipeline
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live distribution across all {analytics.totalOrders} orders
                </p>
              </div>

              <div className="space-y-3">
                {analytics.stageCounts.map((st) => {
                  const pct =
                    analytics.totalOrders > 0
                      ? Math.round((st.count / analytics.totalOrders) * 100)
                      : 0;
                  return (
                    <div key={st.label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700">{st.label}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {st.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${st.tone}`}
                          style={{ width: `${st.count > 0 ? Math.max(5, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {analytics.categoryInventory.length > 0 && (
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-900">
                    Catalog Stock by Category
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {analytics.categoryInventory.map((ci) => (
                      <div
                        key={ci.category}
                        className="p-2.5 rounded-xl bg-[#F7F9F8] border border-slate-200/70 flex items-center justify-between text-xs tabular-nums"
                      >
                        <span className="font-medium text-slate-700 truncate pr-2">
                          {ci.category}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 shrink-0">
                          {ci.count} SKU · {ci.totalStock}u
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {analytics.lowStockProducts.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                Low Stock Watchlist ({analytics.lowStockProducts.length} items with ≤ 5 units)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {analytics.lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-white border border-amber-200/80 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {p.name}
                      </div>
                      <div className="text-[11px] font-mono text-amber-800 tabular-nums">
                        {p.stock} left · {p.unit}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (p.kind === 'offer' && p.catalogue) {
                          openOfferEditor(p.catalogue, p.offer);
                        } else if (p.kind === 'legacy') {
                          openProductModal(p.product);
                        }
                      }}
                      className="px-2.5 min-h-[34px] text-xs font-semibold text-[#0C831F] bg-emerald-50 hover:bg-emerald-100 rounded-lg cursor-pointer shrink-0"
                    >
                      Restock
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Master Catalogue Picker Modal (Vendors select from Mohalla Mart's Master Catalogue) */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-4xl shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden pb-safe">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F7F9F8]">
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  Mohalla Mart Master Catalogue
                </h3>
                <p className="text-xs text-slate-500">
                  Select verified products to stock in your shop and set your own selling price.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
                aria-label="Close catalogue browser"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center gap-2.5 bg-white">
              <div className="flex-1 min-w-[180px] flex items-center gap-2 px-3 h-10 rounded-xl bg-[#F7F9F8] border border-slate-200">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search Amul butter, atta, rice, apples, soap..."
                  className="w-full text-xs sm:text-sm bg-transparent outline-none"
                />
              </div>
              <select
                value={pickerCategory}
                onChange={(e) => setPickerCategory(e.target.value)}
                className="h-10 px-3 text-xs rounded-xl border border-slate-200 bg-white font-medium"
              >
                <option value="All">All Categories ({activeCatalogueItems.length})</option>
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#F8FAF9]">
              {pickerFilteredItems.length === 0 ? (
                <div className="py-12 px-4 text-center bg-white rounded-2xl border border-slate-200 text-xs text-slate-500 space-y-1.5">
                  <p className="font-semibold text-slate-700">
                    {activeCatalogueItems.length === 0
                      ? 'The central Master Catalogue has not been synced to Firestore yet.'
                      : 'No Master Catalogue items match your search.'}
                  </p>
                  {activeCatalogueItems.length === 0 && (
                    <p>
                      The Mohalla Mart Administrator (goeludayan@gmail.com) must sign in once to publish the curated central catalogue.
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pickerFilteredItems.map((catItem) => {
                    const existingOffer = offerByCatalogueId.get(catItem.id);
                    return (
                      <div
                        key={catItem.id}
                        className="p-3 rounded-xl bg-white border border-slate-200 flex items-center gap-3"
                      >
                        <img
                          src={catItem.imageUrl}
                          alt={catItem.name}
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-lg object-contain bg-[#F7F9F8] p-1 border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-semibold text-slate-500 truncate">
                            {catItem.brand ? `${catItem.brand} · ` : ''}
                            {catItem.subcategory}
                          </div>
                          <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {catItem.name}
                          </h4>
                          <div className="text-[11px] text-slate-500">{catItem.unit}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openOfferEditor(catItem, existingOffer)}
                          className={`px-3 min-h-[38px] rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                            existingOffer
                              ? 'bg-emerald-50 text-[#0C831F] border border-emerald-200'
                              : 'bg-[#0C831F] hover:bg-emerald-800 text-white'
                          }`}
                        >
                          {existingOffer
                            ? `In Shop · ${formatINR(existingOffer.price)}`
                            : '+ Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vendor Offer Price & Stock Modal */}
      {offerModalOpen && selectedCatalogueItem && (
        <div className="fixed inset-0 z-[60] bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveOffer}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-md shadow-2xl overflow-hidden pb-safe"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#0C831F]" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  {editingOffer ? 'Update Shop Offer' : 'Set Your Shop Price & Stock'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOfferModalOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 rounded-xl bg-[#F7F9F8] border border-slate-200 flex items-center gap-3">
                <img
                  src={selectedCatalogueItem.imageUrl}
                  alt={selectedCatalogueItem.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-lg object-contain bg-white p-1 border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {selectedCatalogueItem.brand
                      ? `${selectedCatalogueItem.brand} · `
                      : ''}
                    {selectedCatalogueItem.category}
                  </div>
                  <div className="text-sm font-bold text-slate-900">
                    {selectedCatalogueItem.name}
                  </div>
                  <div className="text-xs text-slate-600">{selectedCatalogueItem.unit}</div>
                </div>
              </div>

              {offerError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {offerError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={offerPrice}
                    onChange={(e) => setOfferPrice(e.target.value)}
                    className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={offerStock}
                    onChange={(e) => setOfferStock(e.target.value)}
                    className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={offerAvailable}
                  onChange={(e) => setOfferAvailable(e.target.checked)}
                  className="w-4 h-4 accent-[#0C831F] rounded"
                />
                <span>Available for customers to order from my shop</span>
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2 bg-[#F7F9F8]">
              <button
                type="button"
                onClick={() => setOfferModalOpen(false)}
                className="px-4 min-h-[42px] text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingOffer}
                className="px-5 min-h-[42px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {savingOffer && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingOffer ? 'Save Offer' : 'Publish to My Shop'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-lg shadow-2xl max-h-[92dvh] flex flex-col overflow-hidden pb-safe"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-slate-200" />
            </div>
            <div className="flex items-center justify-between px-5 sm:px-6 py-3 border-b border-slate-100 shrink-0">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer"
                aria-label="Close product modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
            {productError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                {productError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.PRODUCT_NAME_MAX}
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="e.g. Farm Fresh Spinach"
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  value={pCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setPCategory(nextCat);
                    if (!editingProduct) {
                      const prevDefault = getDefaultProductImageForCategory(pCategory);
                      if (!pImageUrl.trim() || pImageUrl === prevDefault) {
                        setPImageUrl(getDefaultProductImageForCategory(nextCat));
                        setProductImagePreviewError(false);
                      }
                    }
                  }}
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl bg-white"
                >
                  {MARKET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Brand Name (Optional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.PRODUCT_BRAND_MAX}
                  value={pBrand}
                  onChange={(e) => setPBrand(e.target.value)}
                  placeholder="e.g. Amul, Aashirvaad, Local Farm"
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Search Keywords (Comma-separated)
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={pKeywords}
                  onChange={(e) => setPKeywords(e.target.value)}
                  placeholder="e.g. atta, wheat flour, chakki"
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Price (₹) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.UNIT_MAX}
                  value={pUnit}
                  onChange={(e) => setPUnit(e.target.value)}
                  placeholder="500g / 1L"
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Stock *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Key Features &amp; Highlights (used by AI Generator)
              </label>
              <input
                type="text"
                maxLength={300}
                value={pFeatures}
                onChange={(e) => setPFeatures(e.target.value)}
                placeholder="e.g. Farm-fresh, pesticide-free, locally harvested, rich aroma"
                className="w-full px-3.5 min-h-[42px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Product Description
                </label>
                <button
                  type="button"
                  disabled={generatingDesc}
                  onClick={() => void handleGenerateAiDescription()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {generatingDesc ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-[#0C831F]" />
                  )}
                  Generate with Gemini AI
                </button>
              </div>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.PRODUCT_DESC_MAX}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Describe freshness, origin, or usage..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
              />
            </div>

            <div className="space-y-2.5">
              <label
                htmlFor="vendor-product-image-url"
                className="block text-xs font-semibold text-slate-700"
              >
                Product Image URL (Saved directly in Firestore)
              </label>
              <div className="flex items-start gap-3">
                <div className="w-20 h-16 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shrink-0 flex items-center justify-center">
                  {!productImagePreviewError && pImageUrl.trim() ? (
                    <img
                      src={pImageUrl}
                      alt="Product preview"
                      referrerPolicy="no-referrer"
                      onError={() => setProductImagePreviewError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="relative">
                    <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="vendor-product-image-url"
                      type="text"
                      inputMode="url"
                      maxLength={2000}
                      value={pImageUrl}
                      onChange={(e) => {
                        setPImageUrl(e.target.value);
                        setProductImagePreviewError(false);
                      }}
                      placeholder="https://example.com/product-image.jpg"
                      className="w-full pl-9 pr-3 min-h-[42px] text-xs sm:text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                    />
                  </div>
                  {productImagePreviewError ? (
                    <p className="text-[11px] text-amber-700 font-medium">
                      Could not load preview for that URL. Verify the link or choose a preset image below.
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      Paste any https:// image URL or pick a preset image below.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ROYALTY_FREE_PRODUCT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setPImageUrl(preset.url);
                      setProductImagePreviewError(false);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
                      pImageUrl === preset.url
                        ? 'border-[#0C831F] bg-emerald-50 text-[#0C831F] font-semibold'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={pAvailable}
                onChange={(e) => setPAvailable(e.target.checked)}
                className="w-4 h-4 accent-[#0C831F] rounded"
              />
              <span>Available for customers to purchase</span>
            </label>
            </div>

            <div className="px-5 sm:px-6 py-3.5 bg-white border-t border-slate-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 min-h-[44px] text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-5 min-h-[44px] text-xs font-semibold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {savingProduct ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
