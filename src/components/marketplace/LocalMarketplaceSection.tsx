import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Search,
  ShoppingBag,
  Star,
  Store,
  X,
} from 'lucide-react';
import {
  fetchLocalProductsByShop,
  fetchLocalShops,
  getShopById,
  LOCAL_CATEGORIES,
  LOCAL_PRODUCTS,
  type LocalCategory,
  type LocalProduct,
  type LocalShop,
} from '../../data/shops';
import { useCart } from '../../context/CartContext';
import { ShopCard } from './ShopCard';
import { ProductCard } from './ProductCard';

const ShopSkeletonCard: React.FC = () => (
  <div className="rounded-[8px] border border-[var(--border)] bg-white overflow-hidden animate-pulse">
    <div className="h-[155px] bg-[var(--muted)]" />
    <div className="p-4 space-y-2.5">
      <div className="h-5 w-2/3 bg-[var(--muted)] rounded" />
      <div className="h-3.5 w-1/2 bg-[var(--muted)] rounded" />
      <div className="pt-2 border-t border-[var(--border)] flex justify-between">
        <div className="h-3.5 w-20 bg-[var(--muted)] rounded" />
        <div className="h-3.5 w-14 bg-[var(--muted)] rounded" />
      </div>
    </div>
  </div>
);

const ProductSkeletonCard: React.FC = () => (
  <div className="rounded-[8px] border border-[var(--border)] bg-white p-3 animate-pulse space-y-2.5">
    <div className="h-[135px] bg-[var(--muted)] rounded-[6px]" />
    <div className="h-3 w-16 bg-[var(--muted)] rounded" />
    <div className="h-4 w-5/6 bg-[var(--muted)] rounded" />
    <div className="flex justify-between items-center pt-1">
      <div className="h-5 w-12 bg-[var(--muted)] rounded" />
      <div className="h-8 w-16 bg-[var(--muted)] rounded-[5px]" />
    </div>
  </div>
);

interface LocalMarketplaceSectionProps {
  initialShopId?: string | null;
  onShopChange?: (shopId: string | null) => void;
}

export const LocalMarketplaceSection: React.FC<LocalMarketplaceSectionProps> = ({
  initialShopId = null,
  onShopChange,
}) => {
  const [shops, setShops] = useState<LocalShop[]>([]);
  const [loadingShops, setLoadingShops] = useState(true);

  const [selectedShop, setSelectedShop] = useState<LocalShop | null>(() =>
    initialShopId ? (getShopById(initialShopId) ?? null) : null
  );
  const [shopProducts, setShopProducts] = useState<LocalProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [homeSearch, setHomeSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'All' | LocalCategory>(
    'All'
  );

  const [productSearch, setProductSearch] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const { totalItems, openCart } = useCart();

  useEffect(() => {
    let active = true;
    setLoadingShops(true);
    fetchLocalShops().then((data) => {
      if (!active) return;
      setShops(data);
      setLoadingShops(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setSelectedShop(initialShopId ? (getShopById(initialShopId) ?? null) : null);
  }, [initialShopId]);

  useEffect(() => {
    if (!selectedShop) {
      setShopProducts([]);
      return;
    }
    let active = true;
    setLoadingProducts(true);
    setProductSearch('');
    setInStockOnly(false);
    fetchLocalProductsByShop(selectedShop.id).then((items) => {
      if (!active) return;
      setShopProducts(items);
      setLoadingProducts(false);
    });
    return () => {
      active = false;
    };
  }, [selectedShop]);

  const productCountByShop = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of LOCAL_PRODUCTS) {
      counts[p.shopId] = (counts[p.shopId] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredShops = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    return shops
      .map((shop) => {
        const categoryMatch =
          selectedCategory === 'All' || shop.category === selectedCategory;
        if (!categoryMatch) return null;

        if (!q) {
          return { shop, matchedProductHint: null as string | null };
        }

        const directMatch =
          shop.name.toLowerCase().includes(q) ||
          shop.category.toLowerCase().includes(q) ||
          shop.shortDescription.toLowerCase().includes(q) ||
          shop.area.toLowerCase().includes(q);

        const matchingProducts = LOCAL_PRODUCTS.filter(
          (p) =>
            p.shopId === shop.id &&
            (p.name.toLowerCase().includes(q) ||
              p.shortDescription.toLowerCase().includes(q))
        );

        if (!directMatch && matchingProducts.length === 0) return null;

        const hint =
          !directMatch && matchingProducts.length > 0
            ? `Stocks "${matchingProducts[0].name}"${
                matchingProducts.length > 1
                  ? ` +${matchingProducts.length - 1} more`
                  : ''
              }`
            : null;

        return { shop, matchedProductHint: hint };
      })
      .filter(
        (entry): entry is { shop: LocalShop; matchedProductHint: string | null } =>
          entry !== null
      );
  }, [shops, homeSearch, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return shopProducts.filter((product) => {
      if (inStockOnly && !product.inStock) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.shortDescription.toLowerCase().includes(q) ||
        product.unit.toLowerCase().includes(q)
      );
    });
  }, [shopProducts, productSearch, inStockOnly]);

  const handleOpenShop = (shop: LocalShop) => {
    setHeroImgFailed(false);
    setSelectedShop(shop);
    onShopChange?.(shop.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToShops = () => {
    setSelectedShop(null);
    onShopChange?.(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className={`page-width py-5 sm:py-8 space-y-5 sm:space-y-6 overflow-x-hidden ${
        totalItems > 0 ? 'pb-32 md:pb-16' : 'pb-12'
      }`}
    >
      {!selectedShop ? (
        <>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span>Local shops</span>
              </div>
              <h1 className="font-display text-[22px] sm:text-[30px] font-bold text-[var(--forest)] tracking-tight mt-1">
                Good shops. Great neighbours.
              </h1>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
                Browse 6 trusted neighbourhood stores with 51 essentials. Flat ₹20 delivery, free above ₹300.
              </p>
            </div>

            {totalItems > 0 && (
              <button
                type="button"
                onClick={openCart}
                className="hidden sm:inline-flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors shrink-0 cursor-pointer tabular-nums"
              >
                <ShoppingBag className="w-4 h-4 text-[var(--sunshine)]" />
                <span>Cart ({totalItems})</span>
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={homeSearch}
              onChange={(e) => setHomeSearch(e.target.value)}
              placeholder="Search shops or items (e.g. Maggi, atta, Reynolds pen, tomato)..."
              aria-label="Search local shops or products"
              className="w-full min-h-[44px] pl-10 pr-11 py-2.5 text-sm bg-[var(--muted)] border border-[var(--border)] rounded-[8px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            {homeSearch && (
              <button
                type="button"
                onClick={() => setHomeSearch('')}
                aria-label="Clear shop search"
                className="min-w-[44px] min-h-[44px] absolute right-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--forest)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
            role="tablist"
            aria-label="Shop categories"
          >
            {(['All', ...LOCAL_CATEGORIES] as const).map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`min-h-[40px] px-4 py-2 rounded-[8px] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 border transition-all duration-150 cursor-pointer ${
                    active
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)] hover:text-[var(--primary)]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {loadingShops ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <ShopSkeletonCard key={idx} />
              ))}
            </div>
          ) : filteredShops.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--border)] bg-white p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-[10px] bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center mx-auto">
                <Store className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-[var(--forest)]">
                  No shops matched &ldquo;{homeSearch || selectedCategory}&rdquo;
                </h2>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)]">
                  Try another search keyword or view all 6 neighbourhood shops.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHomeSearch('');
                  setSelectedCategory('All');
                }}
                className="min-h-[44px] px-5 py-2 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                Show All Shops
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredShops.map(({ shop, matchedProductHint }) => (
                <ShopCard
                  key={shop.id}
                  shop={shop}
                  productCount={productCountByShop[shop.id] ?? 0}
                  matchedProductHint={matchedProductHint}
                  onSelect={handleOpenShop}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBackToShops}
              className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] bg-white border border-[var(--border)] hover:border-[var(--primary)] text-xs sm:text-sm font-semibold text-[var(--forest)] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--primary)]" />
              <span>All Shops</span>
            </button>

            {totalItems > 0 && (
              <button
                type="button"
                onClick={openCart}
                className="min-h-[42px] inline-flex items-center gap-2 px-3.5 py-2 rounded-[8px] bg-[var(--secondary)] border border-[var(--primary)] text-xs sm:text-sm font-semibold text-[var(--primary)] hover:bg-[var(--mint)] transition-colors cursor-pointer tabular-nums"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>View Cart ({totalItems})</span>
              </button>
            )}
          </div>

          <section className="rounded-[10px] border border-[var(--border)] bg-white overflow-hidden mm-card-shadow grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-4 aspect-[16/9] md:aspect-auto md:min-h-[200px] bg-[var(--mint)] relative overflow-hidden">
              {!heroImgFailed ? (
                <img
                  src={selectedShop.coverImage}
                  alt={selectedShop.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[var(--mint)] text-[var(--primary)]">
                  <Store className="w-10 h-10 opacity-70" />
                </div>
              )}
              <span
                className={`absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-[5px] text-xs font-semibold shadow-xs ${
                  selectedShop.isOpen
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--forest)]/90 text-white'
                }`}
              >
                {selectedShop.isOpen ? 'Open Now' : 'Currently Closed'}
              </span>
            </div>

            <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-center space-y-2.5">
              <div className="text-xs font-semibold text-[var(--primary)]">
                {selectedShop.category}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--forest)] tracking-tight">
                {selectedShop.name}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                {selectedShop.shortDescription}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs sm:text-sm font-medium text-[var(--foreground)]">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {selectedShop.rating.toFixed(1)}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-4 h-4 text-[var(--primary)]" />
                  {selectedShop.deliveryTime}
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--muted-foreground)]">
                  <MapPin className="w-4 h-4 text-[var(--primary)]" />
                  {selectedShop.area}
                </span>
              </div>

              {!selectedShop.isOpen && (
                <div className="mt-1 rounded-[6px] bg-[var(--accent)] border border-[var(--border)] px-3.5 py-2 text-xs text-[var(--forest)] font-medium">
                  This shop is currently closed for instant dispatch. You can still add items to your cart for its next opening slot.
                </div>
              )}
            </div>
          </section>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={`Search items in ${selectedShop.name}...`}
                aria-label={`Search items in ${selectedShop.name}`}
                className="w-full min-h-[44px] pl-10 pr-11 py-2 text-sm bg-[var(--muted)] border border-[var(--border)] rounded-[8px] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
              {productSearch && (
                <button
                  type="button"
                  onClick={() => setProductSearch('')}
                  aria-label="Clear product search"
                  className="min-w-[44px] min-h-[44px] absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--forest)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              aria-pressed={inStockOnly}
              className={`min-h-[44px] px-4 py-2 rounded-[8px] border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inStockOnly
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-white text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]'
              }`}
            >
              In Stock Only
            </button>
          </div>

          {loadingProducts ? (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-[15px]">
              {Array.from({ length: 8 }).map((_, idx) => (
                <ProductSkeletonCard key={idx} />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-[8px] border border-[var(--border)] bg-white p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[var(--forest)]">
                No products matched your filter in {selectedShop.name}.
              </p>
              <button
                type="button"
                onClick={() => {
                  setProductSearch('');
                  setInStockOnly(false);
                }}
                className="min-h-[44px] px-5 py-2 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
              >
                Show All Items
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-[15px]">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  shop={selectedShop}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
