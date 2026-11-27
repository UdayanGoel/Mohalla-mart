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
import { FIELD_LIMITS, MARKET_CATEGORIES } from '../types/marketplace';

interface StarterShopSeed {
  shopName: string;
  category: (typeof MARKET_CATEGORIES)[number];
  description: string;
  address: string;
  imageUrl: string;
  latOffset: number;
  lngOffset: number;
  ratingAvg: number;
  reviewCount: number;
  products: Array<{
    name: string;
    category: (typeof MARKET_CATEGORIES)[number];
    price: number;
    unit: string;
    stock: number;
    imageUrl: string;
    description: string;
    ratingAvg: number;
    reviewCount: number;
  }>;
}

const STARTER_SHOPS: StarterShopSeed[] = [
  {
    shopName: 'GreenLeaf Mohalla Organics',
    category: 'Groceries & Produce',
    description:
      'Farm-fresh neighbourhood vegetables, leafy greens, seasonal fruits, and daily organic staples delivered fresh.',
    address: '14 Market Square, Central Block',
    imageUrl: GENERATED_ASSETS.shopGreens,
    latOffset: 0.002,
    lngOffset: 0.002,
    ratingAvg: 4.8,
    reviewCount: 42,
    products: [
      {
        name: 'Organic Neighbourhood Produce Basket',
        category: 'Groceries & Produce',
        price: 240,
        unit: '1.5 kg pack',
        stock: 22,
        imageUrl: GENERATED_ASSETS.productBasket,
        description:
          'Handpicked seasonal spinach, ripe vine tomatoes, Hass avocados, and fresh lemons harvested for same-day local delivery.',
        ratingAvg: 4.9,
        reviewCount: 19,
      },
      {
        name: 'Crisp Baby Spinach & Fresh Coriander Pack',
        category: 'Groceries & Produce',
        price: 65,
        unit: '350g bundle',
        stock: 34,
        imageUrl: GENERATED_ASSETS.shopGreens,
        description:
          'Triple-washed tender palak leaves paired with aromatic farm coriander bunched fresh every morning.',
        ratingAvg: 4.7,
        reviewCount: 14,
      },
      {
        name: 'Desi Heirloom Tomatoes & Red Onions Combo',
        category: 'Groceries & Produce',
        price: 110,
        unit: '2 kg combo',
        stock: 28,
        imageUrl: GENERATED_ASSETS.productBasket,
        description:
          'Kitchen everyday combo of 1 kg juicy vine tomatoes and 1 kg crisp Nashik red onions.',
        ratingAvg: 4.8,
        reviewCount: 16,
      },
    ],
  },
  {
    shopName: 'Sunrise Artisan Bakery & Dairy',
    category: 'Bakery & Dairy',
    description:
      'Small-batch sourdough loaves, fresh A2 dairy milk, cultured butter, and homestyle paneer crafted every dawn.',
    address: '8 Bakery Lane, Main Market',
    imageUrl: GENERATED_ASSETS.shopBakery,
    latOffset: -0.0025,
    lngOffset: 0.003,
    ratingAvg: 4.9,
    reviewCount: 56,
    products: [
      {
        name: 'Artisan Morning Sourdough & Farm Milk Bundle',
        category: 'Bakery & Dairy',
        price: 195,
        unit: '1 loaf + 500ml',
        stock: 16,
        imageUrl: GENERATED_ASSETS.shopBakery,
        description:
          'Slow-fermented crusty country sourdough baked at dawn alongside chilled glass-bottled local dairy milk.',
        ratingAvg: 4.9,
        reviewCount: 24,
      },
      {
        name: 'Fresh Malai Paneer & Creamy Curd Tub',
        category: 'Bakery & Dairy',
        price: 155,
        unit: '200g + 400g',
        stock: 24,
        imageUrl: GENERATED_ASSETS.shopBakery,
        description:
          'Soft non-preservative cottage cheese paired with thick, naturally set homestyle dahi.',
        ratingAvg: 4.8,
        reviewCount: 21,
      },
      {
        name: 'A2 Bilona Cultured Cow Ghee',
        category: 'Bakery & Dairy',
        price: 490,
        unit: '300 ml jar',
        stock: 15,
        imageUrl: GENERATED_ASSETS.productPantry,
        description:
          'Traditional slow-churned golden ghee made from cultured curd for rich everyday aroma.',
        ratingAvg: 4.9,
        reviewCount: 18,
      },
    ],
  },
  {
    shopName: 'Bazaar Spice & Daily Pantry',
    category: 'Spices & Pantry',
    description:
      'Stone-ground whole spices, aged basmati grains, cold-pressed cooking oils, and everyday kitchen pantry staples.',
    address: '27 Spice Row, Neighbourhood Chowk',
    imageUrl: GENERATED_ASSETS.productPantry,
    latOffset: 0.0015,
    lngOffset: -0.003,
    ratingAvg: 4.7,
    reviewCount: 38,
    products: [
      {
        name: 'Single-Origin Golden Turmeric & Whole Spices',
        category: 'Spices & Pantry',
        price: 185,
        unit: '250g jar',
        stock: 30,
        imageUrl: GENERATED_ASSETS.productPantry,
        description:
          'Aromatic stone-ground Lakadong turmeric and whole green cardamom packed in reusable glass jars.',
        ratingAvg: 4.8,
        reviewCount: 15,
      },
      {
        name: 'Aged Himalayan Basmati & Cold-Pressed Oil Combo',
        category: 'Spices & Pantry',
        price: 460,
        unit: 'Combo pack',
        stock: 14,
        imageUrl: GENERATED_ASSETS.productPantry,
        description:
          'Long-grain aged basmati rice paired with cold-pressed virgin cooking oil for wholesome home meals.',
        ratingAvg: 4.7,
        reviewCount: 12,
      },
      {
        name: 'Roasted Chana Dal & Garam Masala Tin',
        category: 'Spices & Pantry',
        price: 140,
        unit: '400g pack',
        stock: 25,
        imageUrl: GENERATED_ASSETS.productPantry,
        description:
          'Small-batch spice blend roasted over low heat with cumin, black pepper, cloves, and bay leaf.',
        ratingAvg: 4.6,
        reviewCount: 11,
      },
    ],
  },
  {
    shopName: 'Chai & Crunch Neighbourhood Cafe',
    category: 'Snacks & Beverages',
    description:
      'Freshly blended masala chai, cold-brew filter coffee, roasted millet snacks, and evening tea-time treats.',
    address: '4 Corner Arcade, Park Road',
    imageUrl: GENERATED_ASSETS.heroMarket,
    latOffset: -0.0018,
    lngOffset: -0.0022,
    ratingAvg: 4.8,
    reviewCount: 31,
    products: [
      {
        name: 'Assam Cardamom Masala Chai Blend',
        category: 'Snacks & Beverages',
        price: 160,
        unit: '250g pouch',
        stock: 26,
        imageUrl: GENERATED_ASSETS.productPantry,
        description:
          'Brisk single-estate Assam CTC tea blended with crushed green cardamom, ginger, and cinnamon.',
        ratingAvg: 4.9,
        reviewCount: 17,
      },
      {
        name: 'Roasted Almond & Millet Breakfast Biscotti',
        category: 'Snacks & Beverages',
        price: 145,
        unit: '200g tin',
        stock: 20,
        imageUrl: GENERATED_ASSETS.shopBakery,
        description:
          'Crisp twice-baked ragi and almond cookies lightly sweetened with organic jaggery.',
        ratingAvg: 4.7,
        reviewCount: 14,
      },
      {
        name: 'Cold-Pressed Valencia Orange & Mint Juice',
        category: 'Snacks & Beverages',
        price: 95,
        unit: '300 ml bottle',
        stock: 30,
        imageUrl: GENERATED_ASSETS.productBasket,
        description:
          'Chilled 100% pure pressed citrus juice with crushed garden mint leaves and zero added sugar.',
        ratingAvg: 4.8,
        reviewCount: 13,
      },
    ],
  },
  {
    shopName: 'PureHome Essentials & Care',
    category: 'Household & Care',
    description:
      'Eco-friendly home cleaners, herbal handwashes, biodegradable kitchen wipes, and daily personal care essentials.',
    address: '19 Residency Lane, Block C',
    imageUrl: GENERATED_ASSETS.shopGreens,
    latOffset: 0.0032,
    lngOffset: -0.0012,
    ratingAvg: 4.6,
    reviewCount: 27,
    products: [
      {
        name: 'Plant-Based Citrus Dish & Surface Wash',
        category: 'Household & Care',
        price: 175,
        unit: '500 ml bottle',
        stock: 18,
        imageUrl: GENERATED_ASSETS.productPantry,
        description:
          'Gentle coconut-derived kitchen cleaner infused with natural lemon peel oil for sparkling utensils.',
        ratingAvg: 4.7,
        reviewCount: 12,
      },
      {
        name: 'Neem & Eucalyptus Herbal Handwash',
        category: 'Household & Care',
        price: 135,
        unit: '300 ml pump',
        stock: 25,
        imageUrl: GENERATED_ASSETS.shopGreens,
        description:
          'Moisturizing plant-based hand cleanser with cold-pressed neem extract and fresh eucalyptus.',
        ratingAvg: 4.8,
        reviewCount: 15,
      },
      {
        name: 'Bamboo Kitchen Towels & Natural Laundry Liquid',
        category: 'Household & Care',
        price: 290,
        unit: '1 L + 2 rolls',
        stock: 16,
        imageUrl: GENERATED_ASSETS.productBasket,
        description:
          'Unbleached absorbent bamboo paper rolls bundled with enzyme-free plant laundry detergent.',
        ratingAvg: 4.6,
        reviewCount: 9,
      },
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
 * Checks Firestore for existing shops (`vendors`) and `products`.
 * If neither exists yet, writes initial dummy shops spanning all marketplace
 * categories and their products (complete with location and vendor metadata).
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
    const [vendorsSnap, productsSnap] = await Promise.all([
      getDocs(query(collection(db, 'vendors'), where('lat', '>=', -90), limit(1))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'vendors')
      ),
      getDocs(query(collection(db, 'products'), where('price', '>', 0), limit(1))).catch(
        (err) => handleFirestoreError(err, OperationType.LIST, 'products')
      ),
    ]);

    if (!vendorsSnap.empty || !productsSnap.empty) {
      return {
        seeded: false,
        shopCount: 0,
        productCount: 0,
        categories: [...MARKET_CATEGORIES],
      };
    }

    const result = await seedStarterShopsAndProducts(params);
    return {
      seeded: true,
      shopCount: result.shopCount,
      productCount: result.productCount,
      categories: [...MARKET_CATEGORIES],
    };
  })().finally(() => {
    inFlightInitialSeed = null;
  });

  return inFlightInitialSeed;
}

export async function seedStarterShopsAndProducts(params: {
  ownerUid: string;
  lat?: number;
  lng?: number;
  neighborhood?: string;
}): Promise<{ shopCount: number; productCount: number }> {
  const { baseLat, baseLng } = clampCoords(params.lat, params.lng);
  const rawNeighborhood =
    params.neighborhood?.trim() || DEFAULT_CENTER.neighborhood;
  const cleanNeighborhood = (
    rawNeighborhood.length >= 2 ? rawNeighborhood : DEFAULT_CENTER.neighborhood
  ).slice(0, 100);

  const batch = writeBatch(db);
  let productCount = 0;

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
      deliveryRadiusKm: 10,
      ratingAvg: shop.ratingAvg,
      reviewCount: shop.reviewCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const item of shop.products) {
      const productId = makeId('prod');
      productCount += 1;
      batch.set(doc(db, 'products', productId), {
        id: productId,
        vendorId,
        vendorOwnerId: params.ownerUid,
        vendorName: shopName,
        name: item.name.slice(0, FIELD_LIMITS.PRODUCT_NAME_MAX),
        description: item.description.slice(0, FIELD_LIMITS.PRODUCT_DESC_MAX),
        category: item.category,
        price: item.price,
        unit: item.unit.slice(0, FIELD_LIMITS.UNIT_MAX),
        stock: item.stock,
        imageUrl: item.imageUrl,
        isAvailable: true,
        ratingAvg: item.ratingAvg,
        reviewCount: item.reviewCount,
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

  return { shopCount: STARTER_SHOPS.length, productCount };
}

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
    params.existingVendorName || 'GreenLeaf Mohalla Organics'
  ).slice(0, FIELD_LIMITS.SHOP_NAME_MAX);
  const { baseLat, baseLng } = clampCoords(params.lat, params.lng);
  const rawNeighborhood =
    params.neighborhood?.trim() || DEFAULT_CENTER.neighborhood;
  const cleanNeighborhood = (
    rawNeighborhood.length >= 2 ? rawNeighborhood : DEFAULT_CENTER.neighborhood
  ).slice(0, 100);

  const batch = writeBatch(db);

  if (!params.existingVendorId) {
    batch.set(doc(db, 'vendors', vendorId), {
      id: vendorId,
      ownerId: params.ownerUid,
      shopName: vName,
      category: 'Groceries & Produce',
      description:
        'Farm-fresh neighbourhood vegetables, daily staples, artisan bakery, and pantry essentials.',
      address: `14 Market Square, ${cleanNeighborhood}`.slice(0, 250),
      neighborhood: cleanNeighborhood,
      lat: baseLat,
      lng: baseLng,
      imageUrl: GENERATED_ASSETS.shopGreens,
      isOpen: true,
      deliveryRadiusKm: 10,
      ratingAvg: 4.8,
      reviewCount: 24,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const allItems = STARTER_SHOPS.flatMap((s) => s.products).slice(0, 8);
  for (const item of allItems) {
    const productId = makeId('prod');
    batch.set(doc(db, 'products', productId), {
      id: productId,
      vendorId,
      vendorOwnerId: params.ownerUid,
      vendorName: vName,
      name: item.name.slice(0, FIELD_LIMITS.PRODUCT_NAME_MAX),
      description: item.description.slice(0, FIELD_LIMITS.PRODUCT_DESC_MAX),
      category: item.category,
      price: item.price,
      unit: item.unit.slice(0, FIELD_LIMITS.UNIT_MAX),
      stock: item.stock,
      imageUrl: item.imageUrl,
      isAvailable: true,
      ratingAvg: item.ratingAvg,
      reviewCount: item.reviewCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch
    .commit()
    .catch((err) => handleFirestoreError(err, OperationType.WRITE, `vendors/${vendorId}`));

  return { vendorId, productCount: allItems.length };
}
