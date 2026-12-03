import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, makeId, OperationType } from './firebase';
import { DEFAULT_CENTER, GENERATED_ASSETS } from './geo';
import {
  FIELD_LIMITS,
  MARKET_CATEGORIES,
  type CatalogueItem,
} from '../types/marketplace';

interface StarterShopSeed {
  shopName: string;
  category: (typeof MARKET_CATEGORIES)[number];
  description: string;
  address: string;
  imageUrl: string;
  latOffset: number;
  lngOffset: number;
  deliveryFee: number;
  offers: Array<{
    catalogueId: string;
    price: number;
    stock: number;
  }>;
}

const STARTER_SHOPS: StarterShopSeed[] = [
  {
    shopName: 'GreenLeaf Mohalla Fresh',
    category: 'Fruits & Vegetables',
    description:
      'Farm-fresh neighbourhood vegetables, leafy greens, seasonal fruits, and everyday staples delivered fresh.',
    address: '14 Market Square, Central Block',
    imageUrl: GENERATED_ASSETS.shopGreens,
    latOffset: 0.002,
    lngOffset: 0.002,
    deliveryFee: 15,
    offers: [
      { catalogueId: 'cat_red_apples', price: 145, stock: 24 },
      { catalogueId: 'cat_bananas', price: 48, stock: 30 },
      { catalogueId: 'cat_tomatoes', price: 32, stock: 40 },
      { catalogueId: 'cat_red_onions', price: 44, stock: 35 },
      { catalogueId: 'cat_potatoes', price: 34, stock: 45 },
      { catalogueId: 'cat_spinach', price: 28, stock: 22 },
      { catalogueId: 'cat_coriander', price: 18, stock: 28 },
      { catalogueId: 'cat_ginger', price: 38, stock: 25 },
      { catalogueId: 'cat_amul_butter_100', price: 58, stock: 20 },
      { catalogueId: 'cat_aashirvaad_atta', price: 285, stock: 16 },
    ],
  },
  {
    shopName: 'Sunrise Dairy & Daily Mart',
    category: 'Dairy, Bread & Eggs',
    description:
      'Morning milk, cultured butter, paneer, freshly baked loaves, farm eggs, and breakfast pantry essentials.',
    address: '8 Bakery Lane, Main Market',
    imageUrl: GENERATED_ASSETS.shopBakery,
    latOffset: -0.0025,
    lngOffset: 0.003,
    deliveryFee: 20,
    offers: [
      { catalogueId: 'cat_amul_gold_milk', price: 68, stock: 32 },
      { catalogueId: 'cat_mother_dairy_milk', price: 56, stock: 28 },
      { catalogueId: 'cat_amul_paneer', price: 92, stock: 22 },
      { catalogueId: 'cat_amul_butter_100', price: 60, stock: 26 },
      { catalogueId: 'cat_amul_masti_dahi', price: 36, stock: 24 },
      { catalogueId: 'cat_white_bread', price: 45, stock: 18 },
      { catalogueId: 'cat_white_eggs', price: 54, stock: 30 },
      { catalogueId: 'cat_red_apples', price: 152, stock: 18 },
      { catalogueId: 'cat_maggi_noodles', price: 56, stock: 35 },
      { catalogueId: 'cat_parle_g', price: 25, stock: 40 },
    ],
  },
  {
    shopName: 'Bazaar Kirana & Staples',
    category: 'Atta, Rice & Dal',
    description:
      'Everyday wheat atta, aged basmati rice, unpolished dals, edible oils, spices, and household essentials.',
    address: '27 Spice Row, Neighbourhood Chowk',
    imageUrl: GENERATED_ASSETS.productPantry,
    latOffset: 0.0015,
    lngOffset: -0.003,
    deliveryFee: 25,
    offers: [
      { catalogueId: 'cat_aashirvaad_atta', price: 279, stock: 20 },
      { catalogueId: 'cat_india_gate_basmati', price: 165, stock: 24 },
      { catalogueId: 'cat_daawat_basmati', price: 118, stock: 25 },
      { catalogueId: 'cat_toor_dal', price: 174, stock: 22 },
      { catalogueId: 'cat_fortune_sunflower', price: 148, stock: 28 },
      { catalogueId: 'cat_amul_ghee', price: 315, stock: 15 },
      { catalogueId: 'cat_tata_salt', price: 28, stock: 45 },
      { catalogueId: 'cat_amul_butter_100', price: 59, stock: 18 },
      { catalogueId: 'cat_tata_tea_gold', price: 245, stock: 20 },
      { catalogueId: 'cat_surf_excel', price: 138, stock: 22 },
    ],
  },
];

let inFlightInitialSeed: Promise<{
  seeded: boolean;
  shopCount: number;
  productCount: number;
  categories: string[];
}> | null = null;

function clampCoords(lat?: number, lng?: number) {
  const rawLat = Number.isFinite(lat) ? Number(lat) : DEFAULT_CENTER.lat;
  const rawLng = Number.isFinite(lng) ? Number(lng) : DEFAULT_CENTER.lng;
  return {
    baseLat: Math.max(-89, Math.min(89, rawLat)),
    baseLng: Math.max(-179, Math.min(179, rawLng)),
  };
}

/**
 * Seeds starter local shops and multi-vendor offers linked to active master
 * `catalogue` items ONLY if `vendors` is currently empty. Never fabricates ratings.
 */
export async function seedInitialMarketplaceIfEmpty(params: {
  ownerUid: string;
  lat?: number;
  lng?: number;
  neighborhood?: string;
}): Promise<{
  seeded: boolean;
  shopCount: number;
  productCount: number;
  categories: string[];
}> {
  if (inFlightInitialSeed) {
    return inFlightInitialSeed;
  }

  inFlightInitialSeed = (async () => {
    const [vendorsSnap, activeCatSnap] = await Promise.all([
      getDocs(query(collection(db, 'vendors'), where('lat', '>=', -90), limit(1))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'vendors')
      ),
      getDocs(query(collection(db, 'catalogue'), where('isActive', '==', true))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'catalogue')
      ),
    ]);

    if (!vendorsSnap.empty || activeCatSnap.empty) {
      return {
        seeded: false,
        shopCount: 0,
        productCount: 0,
        categories: [...MARKET_CATEGORIES],
      };
    }

    const activeCatIds = new Set(
      activeCatSnap.docs.map((d) => (d.data() as CatalogueItem).id || d.id)
    );
    const result = await seedStarterShopsAndOffers(params, activeCatIds);
    return {
      seeded: result.shopCount > 0,
      shopCount: result.shopCount,
      productCount: result.offerCount,
      categories: [...MARKET_CATEGORIES],
    };
  })().finally(() => {
    inFlightInitialSeed = null;
  });

  return inFlightInitialSeed;
}

export async function seedStarterShopsAndOffers(
  params: {
    ownerUid: string;
    lat?: number;
    lng?: number;
    neighborhood?: string;
  },
  activeCatalogueIds?: Set<string>
): Promise<{ shopCount: number; offerCount: number }> {
  const { baseLat, baseLng } = clampCoords(params.lat, params.lng);
  const rawNeighborhood =
    params.neighborhood?.trim() || DEFAULT_CENTER.neighborhood;
  const cleanNeighborhood = (
    rawNeighborhood.length >= 2 ? rawNeighborhood : DEFAULT_CENTER.neighborhood
  ).slice(0, 100);

  const batch = writeBatch(db);
  let offerCount = 0;

  for (const shop of STARTER_SHOPS) {
    const vendorId = makeId('shop');
    const shopLat = Math.max(
      -89,
      Math.min(89, Number((baseLat + shop.latOffset).toFixed(6)))
    );
    const shopLng = Math.max(
      -179,
      Math.min(179, Number((baseLng + shop.lngOffset).toFixed(6)))
    );
    const shopName = shop.shopName.slice(0, FIELD_LIMITS.SHOP_NAME_MAX);

    batch.set(doc(db, 'vendors', vendorId), {
      id: vendorId,
      ownerId: params.ownerUid,
      shopName,
      category: shop.category,
      description: shop.description.slice(0, FIELD_LIMITS.SHOP_DESC_MAX),
      address: `${shop.address}, ${cleanNeighborhood}`.slice(0, 250),
      neighborhood: cleanNeighborhood,
      lat: shopLat,
      lng: shopLng,
      imageUrl: shop.imageUrl,
      isOpen: true,
      isActive: true,
      deliveryRadiusKm: 10,
      deliveryFee: shop.deliveryFee,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const offer of shop.offers) {
      if (activeCatalogueIds && !activeCatalogueIds.has(offer.catalogueId)) {
        continue;
      }
      const offerId = `vp_${vendorId}__${offer.catalogueId}`.slice(0, 128);
      offerCount += 1;
      batch.set(doc(db, 'vendorProducts', offerId), {
        id: offerId,
        catalogueId: offer.catalogueId,
        vendorId,
        vendorOwnerId: params.ownerUid,
        vendorName: shopName,
        price: offer.price,
        stock: offer.stock,
        isAvailable: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  await batch
    .commit()
    .catch((err) =>
      handleFirestoreError(err, OperationType.WRITE, 'vendors/starter_seed')
    );

  return { shopCount: STARTER_SHOPS.length, offerCount };
}

/**
 * Adds a starter bundle of offers from active master `catalogue` items for
 * a vendor's own shop (used optionally from Vendor Dashboard).
 */
export async function seedVendorCatalog(params: {
  ownerUid: string;
  existingVendorId?: string;
  existingVendorName?: string;
  lat?: number;
  lng?: number;
  neighborhood?: string;
}): Promise<{ vendorId: string; productCount: number }> {
  const vendorId = params.existingVendorId || makeId('shop');
  const vName = (
    params.existingVendorName || 'Neighbourhood Kirana Store'
  ).slice(0, FIELD_LIMITS.SHOP_NAME_MAX);
  const { baseLat, baseLng } = clampCoords(params.lat, params.lng);
  const rawNeighborhood =
    params.neighborhood?.trim() || DEFAULT_CENTER.neighborhood;
  const cleanNeighborhood = (
    rawNeighborhood.length >= 2 ? rawNeighborhood : DEFAULT_CENTER.neighborhood
  ).slice(0, 100);

  const activeCatSnap = await getDocs(
    query(collection(db, 'catalogue'), where('isActive', '==', true), limit(10))
  ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'catalogue'));

  const batch = writeBatch(db);

  if (!params.existingVendorId) {
    batch.set(doc(db, 'vendors', vendorId), {
      id: vendorId,
      ownerId: params.ownerUid,
      shopName: vName,
      category: MARKET_CATEGORIES[0],
      description:
        'Local neighbourhood kirana and grocery store supplying verified master catalogue essentials.',
      address: `14 Market Square, ${cleanNeighborhood}`.slice(0, 250),
      neighborhood: cleanNeighborhood,
      lat: baseLat,
      lng: baseLng,
      imageUrl: GENERATED_ASSETS.shopGreens,
      isOpen: true,
      isActive: true,
      deliveryRadiusKm: 10,
      deliveryFee: 20,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const docs = activeCatSnap.docs;
  if (docs.length === 0) {
    if (!params.existingVendorId) {
      await batch
        .commit()
        .catch((err) => handleFirestoreError(err, OperationType.WRITE, `vendors/${vendorId}`));
    }
    return { vendorId, productCount: 0 };
  }

  const idsToUse = docs.map((d) => (d.data() as CatalogueItem).id || d.id);

  const samplePrices = [48, 58, 92, 145, 285, 165, 36, 120, 68, 44];
  let count = 0;

  idsToUse.slice(0, 8).forEach((catalogueId, idx) => {
    const offerId = `vp_${vendorId}__${catalogueId}`.slice(0, 128);
    count += 1;
    batch.set(doc(db, 'vendorProducts', offerId), {
      id: offerId,
      catalogueId,
      vendorId,
      vendorOwnerId: params.ownerUid,
      vendorName: vName,
      price: samplePrices[idx % samplePrices.length],
      stock: 20,
      isAvailable: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  await batch
    .commit()
    .catch((err) => handleFirestoreError(err, OperationType.WRITE, `vendors/${vendorId}`));

  return { vendorId, productCount: count };
}
