export const GENERATED_ASSETS = {
  heroMarket: '/src/assets/images/hero_neighborhood_market_1795628251749.jpg',
  heroCream: '/src/assets/images/hero_cream_groceries_1795805318533.jpg',
  shopGreens: '/src/assets/images/shop_fresh_greens_1795628252434.jpg',
  shopBakery: '/src/assets/images/shop_artisan_bakery_1795628252708.jpg',
  productBasket: '/src/assets/images/product_organic_basket_1795628252685.jpg',
  productPantry: '/src/assets/images/product_spices_pantry_1795628253616.jpg',
} as const;

export const ROYALTY_FREE_SHOP_PRESETS = [
  { label: 'Fresh Produce', url: '/src/assets/images/shop_fresh_greens_1795628252434.jpg' },
  { label: 'Artisan Bakery', url: '/src/assets/images/shop_artisan_bakery_1795628252708.jpg' },
  { label: 'Kirana Store', url: '/src/assets/images/shop_kirana_store_1795799907811.jpg' },
  { label: 'Fruit & Veg Cart', url: '/src/assets/images/shop_fruit_veg_cart_1795799908016.jpg' },
  { label: 'Snacks & Cafe', url: '/src/assets/images/shop_campus_snacks_1795799907796.jpg' },
  { label: 'Chemist & Care', url: '/src/assets/images/shop_chemist_general_1795799908387.jpg' },
  { label: 'Stationery & Print', url: '/src/assets/images/shop_stationery_xerox_1795799907197.jpg' },
] as const;

export const ROYALTY_FREE_PRODUCT_PRESETS = [
  { label: 'Produce Basket', url: '/src/assets/images/product_organic_basket_1795628252685.jpg' },
  { label: 'Fresh Greens', url: '/src/assets/images/prod_spinach_coriander_1795800366298.jpg' },
  { label: 'Tomatoes', url: '/src/assets/images/prod_red_tomatoes_1795800273625.jpg' },
  { label: 'Fruits', url: '/src/assets/images/prod_bananas_apples_1795800397719.jpg' },
  { label: 'Atta & Rice', url: '/src/assets/images/prod_wheat_atta_rice_1795800272214.jpg' },
  { label: 'Dal & Oil', url: '/src/assets/images/prod_toor_dal_oil_1795800272704.jpg' },
  { label: 'Spices & Pantry', url: '/src/assets/images/product_spices_pantry_1795628253616.jpg' },
  { label: 'Bakery & Dairy', url: '/src/assets/images/shop_artisan_bakery_1795628252708.jpg' },
  { label: 'Tea & Biscuits', url: '/src/assets/images/prod_tea_biscuits_bhujia_1795800273536.jpg' },
  { label: 'Snacks & Drinks', url: '/src/assets/images/prod_cola_cold_drinks_1795800399457.jpg' },
  { label: 'Handwash & Care', url: '/src/assets/images/prod_hand_sanitizer_soap_1795800399845.jpg' },
  { label: 'Notebooks', url: '/src/assets/images/prod_ruled_notebooks_1795800271205.jpg' },
] as const;

export const DEFAULT_CENTER = {
  lat: 28.6139,
  lng: 77.209,
  neighborhood: 'Connaught Place & Central Mohalla',
};

export const LOCATION_AREA_SUGGESTIONS = [
  'Connaught Place, New Delhi',
  'Indiranagar, Bengaluru',
  'Koramangala, Bengaluru',
  'Bandra West, Mumbai',
  'Sector 18, Noida',
  'Jubilee Hills, Hyderabad',
] as const;

export function deriveNeighborhoodFromAddress(
  address: string,
  fallback = DEFAULT_CENTER.neighborhood
): string {
  const parts = address
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  if (parts.length === 0) return fallback;
  return parts[0].slice(0, 100);
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistanceKm(km: number | null): string {
  if (km === null || !Number.isFinite(km)) return 'Nearby';
  if (km < 1) return `${Math.max(100, Math.round(km * 1000))} m away`;
  return `${km.toFixed(1)} km away`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const date = (ts as { toDate: () => Date }).toDate();
    return date.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const date = new Date(ts);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return 'Just now';
}
