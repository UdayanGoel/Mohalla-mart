import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Loader2,
  Minus,
  Plus,
  Search,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  fetchFirestoreProducts,
  searchCatalogueProducts,
  searchFirestoreProducts,
} from '../../lib/productSearch';
import { formatINR, GENERATED_ASSETS } from '../../lib/geo';
import {
  LOCAL_CATEGORIES,
  LOCAL_PRODUCTS,
  getShopById,
} from '../../data/shops';
import {
  MARKET_CATEGORIES,
  type CatalogueItem,
  type Product,
  type VendorProduct,
  type VendorShop,
} from '../../types/marketplace';
import { useCart } from '../../context/CartContext';

const POPULAR_SEARCHES = [
  'Fresh Apples',
  'Amul Butter',
  'Milk',
  'Basmati Rice',
  'Wheat Atta',
  'Tomatoes',
];

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (value: string) => void;
  catalogueItems?: CatalogueItem[];
  vendorProducts?: VendorProduct[];
  vendors?: VendorShop[];
  products: Product[];
  productsLoaded: boolean;
  cartQtyMap: Record<string, number>;
  onAddToCart: (product: Product) => Promise<void> | void;
  onStepCart: (productId: string, delta: number) => Promise<void> | void;
  onSelectVendor: (vendorId: string) => void;
  onInspectProduct: (product: Product) => void;
  onInspectCatalogueItem?: (item: CatalogueItem) => void;
}

export const SearchOverlay: React.FC<SearchOverlayProps> = ({
  isOpen,
  onClose,
  query,
  onQueryChange,
  catalogueItems = [],
  vendorProducts = [],
  vendors = [],
  products,
  productsLoaded,
  cartQtyMap,
  onAddToCart,
  onStepCart,
  onSelectVendor,
  onInspectProduct,
  onInspectCatalogueItem,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [debouncedQuery, setDebouncedQuery] = useState(query.trim());
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'best' | 'price_asc' | 'price_desc'>('best');
  const [dbCatalog, setDbCatalog] = useState<Product[] | null>(null);
  const [searchingDb, setSearchingDb] = useState(false);

  const {
    getQuantity: getLocalQty,
    addItem: addLocalItem,
    increaseQty: incLocalQty,
    decreaseQty: decLocalQty,
  } = useCart();

  useEffect(() => {
    if (isOpen) {
      const t = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [isOpen]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setDebouncedQuery('');
      setSearchingDb(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!isOpen || !debouncedQuery) return;
    let cancelled = false;
    setSearchingDb(true);
    fetchFirestoreProducts()
      .then((fetched) => {
        if (!cancelled) {
          setDbCatalog(fetched);
        }
      })
      .finally(() => {
        if (!cancelled) setSearchingDb(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, debouncedQuery]);

  // Index lowest price & open shop count per centralized catalogue item
  const offerStatsByCatalogueId = useMemo(() => {
    const openVendorIds = new Set(
      vendors
        .filter((v) => v.isOpen !== false && v.isActive !== false)
        .map((v) => v.id)
    );
    const openOwnerIds = new Set(
      vendors
        .filter((v) => v.isOpen !== false && v.isActive !== false && v.ownerId)
        .map((v) => v.ownerId)
    );

    const map = new Map<string, { minPrice: number | null; shopCount: number }>();
    for (const vp of vendorProducts) {
      if (!vp.isAvailable || vp.stock <= 0 || vp.price <= 0) continue;
      if (
        vendors.length > 0 &&
        !openVendorIds.has(vp.vendorId) &&
        !openOwnerIds.has(vp.vendorOwnerId)
      ) {
        continue;
      }
      const cur = map.get(vp.catalogueId) || { minPrice: null, shopCount: 0 };
      cur.shopCount += 1;
      cur.minPrice =
        cur.minPrice === null ? vp.price : Math.min(cur.minPrice, vp.price);
      map.set(vp.catalogueId, cur);
    }
    return map;
  }, [vendorProducts, vendors]);

  const stockedCatalogueIds = useMemo(
    () => new Set(offerStatsByCatalogueId.keys()),
    [offerStatsByCatalogueId]
  );

  if (!isOpen) return null;

  const hasCatalogue = catalogueItems.length > 0;
  const isLocalFallback = !hasCatalogue && productsLoaded && products.length === 0;
  const legacyCatalog = dbCatalog && dbCatalog.length > 0 ? dbCatalog : products;
  const categories = isLocalFallback
    ? (['All', ...LOCAL_CATEGORIES] as string[])
    : (['All', ...MARKET_CATEGORIES] as string[]);

  const trimmedTerm = debouncedQuery.trim();
  const hasActiveQuery = trimmedTerm.length > 0;

  let matchedCatalogue: CatalogueItem[] = [];
  if (hasCatalogue && hasActiveQuery) {
    matchedCatalogue = searchCatalogueProducts(catalogueItems, trimmedTerm, {
      category: selectedCategory,
      stockedCatalogueIds,
    });
    if (sortBy === 'price_asc') {
      matchedCatalogue = [...matchedCatalogue].sort((a, b) => {
        const pa = offerStatsByCatalogueId.get(a.id)?.minPrice ?? Number.POSITIVE_INFINITY;
        const pb = offerStatsByCatalogueId.get(b.id)?.minPrice ?? Number.POSITIVE_INFINITY;
        return pa - pb;
      });
    } else if (sortBy === 'price_desc') {
      matchedCatalogue = [...matchedCatalogue].sort((a, b) => {
        const pa = offerStatsByCatalogueId.get(a.id)?.minPrice ?? -1;
        const pb = offerStatsByCatalogueId.get(b.id)?.minPrice ?? -1;
        return pb - pa;
      });
    }
  }

  let matchedFirestore: Product[] = [];
  if (!isLocalFallback && hasActiveQuery) {
    matchedFirestore = searchFirestoreProducts(legacyCatalog, trimmedTerm, {
      category: selectedCategory,
    });
    if (sortBy === 'price_asc') {
      matchedFirestore = [...matchedFirestore].sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      matchedFirestore = [...matchedFirestore].sort((a, b) => b.price - a.price);
    }
  }

  let matchedLocal =
    isLocalFallback && hasActiveQuery
      ? LOCAL_PRODUCTS.filter((p) => {
          const shop = getShopById(p.shopId);
          if (
            selectedCategory !== 'All' &&
            shop?.category.toLowerCase() !== selectedCategory.toLowerCase()
          ) {
            return false;
          }
          const q = trimmedTerm.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.shortDescription.toLowerCase().includes(q) ||
            p.unit.toLowerCase().includes(q) ||
            (shop?.name.toLowerCase().includes(q) ?? false) ||
            (shop?.category.toLowerCase().includes(q) ?? false)
          );
        })
      : [];

  if (sortBy === 'price_asc') {
    matchedLocal = [...matchedLocal].sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price_desc') {
    matchedLocal = [...matchedLocal].sort((a, b) => b.price - a.price);
  }

  const totalMatches = isLocalFallback
    ? matchedLocal.length
    : matchedCatalogue.length + matchedFirestore.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-white flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Search groceries and local stores"
    >
      {/* Top Search Input Header */}
      <div className="border-b border-[var(--border)] bg-white sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 py-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--forest)] hover:bg-[var(--muted)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDebouncedQuery(query.trim());
            }}
            className="flex-1 min-w-0 h-[44px] bg-[var(--muted)] border border-[var(--border)] focus-within:border-[var(--primary)] focus-within:bg-white rounded-xl px-3 flex items-center gap-2 transition-colors"
          >
            <Search className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder='Search "milk", "amul butter", "rice", "atta"...'
              className="flex-1 min-w-0 bg-transparent border-0 outline-none text-sm text-[var(--forest)] placeholder:text-[var(--muted-foreground)]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange('');
                  setDebouncedQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--forest)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>

        {/* Category Filter Strip inside Search */}
        {hasActiveQuery && (
          <div className="max-w-4xl mx-auto px-3 sm:px-6 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 min-h-[32px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--secondary)]'
                }`}
              >
                {cat === 'All' ? 'All Categories' : cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto bg-[var(--muted)]/40 pb-safe">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-6 py-4 space-y-5">
          {!hasActiveQuery ? (
            <>
              <section className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--forest)]">
                  <TrendingUp className="w-3.5 h-3.5 text-[var(--primary)]" />
                  <span>Popular Searches</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCHES.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        onQueryChange(term);
                        setDebouncedQuery(term);
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-[var(--border)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--forest)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Search className="w-3 h-3 text-[var(--primary)]" />
                      <span>{term}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="space-y-2.5">
                <div className="text-xs font-bold text-[var(--forest)]">
                  Browse by Category
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {categories
                    .filter((c) => c !== 'All')
                    .map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat);
                          const keyword = cat.split('&')[0].trim();
                          onQueryChange(keyword);
                          setDebouncedQuery(keyword);
                        }}
                        className="p-3 rounded-xl bg-white border border-[var(--border)] hover:border-[var(--primary)] text-left text-xs font-semibold text-[var(--forest)] cursor-pointer transition-colors"
                      >
                        {cat}
                      </button>
                    ))}
                </div>
              </section>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-[var(--muted-foreground)] tabular-nums">
                  {searchingDb && totalMatches === 0
                    ? `Searching catalogue for “${trimmedTerm}”...`
                    : `${totalMatches} ${
                        totalMatches === 1 ? 'product' : 'products'
                      } found for “${trimmedTerm}”`}
                </p>

                <select
                  aria-label="Sort search results"
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as 'best' | 'price_asc' | 'price_desc'
                    )
                  }
                  className="min-h-[34px] px-2.5 text-xs font-medium bg-white border border-[var(--border)] rounded-lg text-[var(--forest)]"
                >
                  <option value="best">Best Match</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              {searchingDb && totalMatches === 0 ? (
                <div className="p-10 rounded-2xl border border-[var(--border)] bg-white text-center space-y-2">
                  <Loader2 className="w-6 h-6 text-[var(--primary)] animate-spin mx-auto" />
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Searching products...
                  </p>
                </div>
              ) : totalMatches === 0 ? (
                <div className="p-8 rounded-2xl border border-[var(--border)] bg-white text-center space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[var(--muted)] text-[var(--muted-foreground)] flex items-center justify-center mx-auto">
                    <Search className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--forest)]">
                      No products found
                    </h3>
                    <p className="text-xs text-[var(--muted-foreground)] mt-1">
                      Try another item like “apple”, “milk”, “butter”, or reset filters.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onQueryChange('');
                        setDebouncedQuery('');
                        setSelectedCategory('All');
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold cursor-pointer"
                    >
                      Clear Search
                    </button>
                    {selectedCategory !== 'All' && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('All')}
                        className="min-h-[40px] px-4 rounded-xl bg-white border border-[var(--border)] text-xs font-semibold text-[var(--forest)] cursor-pointer"
                      >
                        All Categories
                      </button>
                    )}
                  </div>
                </div>
              ) : isLocalFallback ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                  {matchedLocal.map((lp) => {
                    const shop = getShopById(lp.shopId);
                    if (!shop) return null;
                    const qty = getLocalQty(lp.id);
                    const disabled = !lp.inStock;
                    return (
                      <article
                        key={lp.id}
                        className="bg-white rounded-xl border border-[var(--border)] p-2.5 flex flex-col min-w-0 mm-card-shadow"
                      >
                        <div className="aspect-square rounded-lg bg-[var(--muted)] overflow-hidden relative">
                          <img
                            src={lp.image}
                            alt={lp.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover ${
                              disabled ? 'grayscale opacity-65' : ''
                            }`}
                          />
                        </div>
                        <div className="text-[10px] text-[var(--muted-foreground)] mt-2 truncate flex items-center gap-1">
                          <Store className="w-3 h-3 text-[var(--primary)] shrink-0" />
                          <span className="truncate">{shop.name}</span>
                        </div>
                        <h3 className="font-display text-xs font-semibold text-[var(--forest)] line-clamp-2 min-h-[32px] mt-0.5 leading-snug">
                          {lp.name}
                        </h3>
                        <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
                          {lp.unit}
                        </p>
                        <div className="flex items-center justify-between gap-1.5 mt-auto pt-2.5">
                          <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums">
                            {formatINR(lp.price)}
                          </strong>
                          {disabled ? (
                            <span className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                              Sold out
                            </span>
                          ) : qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => addLocalItem(lp, shop)}
                              className="min-h-[34px] px-3 rounded-lg border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-xs font-bold cursor-pointer"
                            >
                              ADD
                            </button>
                          ) : (
                            <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] rounded-lg h-[34px]">
                              <button
                                type="button"
                                onClick={() => decLocalQty(lp.id)}
                                className="w-7 h-full flex items-center justify-center cursor-pointer"
                                aria-label="Remove one"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold tabular-nums text-[var(--forest)]">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => incLocalQty(lp.id)}
                                className="w-7 h-full flex items-center justify-center cursor-pointer"
                                aria-label="Add one"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-5">
                  {matchedCatalogue.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                      {matchedCatalogue.map((item) => {
                        const offerStat = offerStatsByCatalogueId.get(item.id) || {
                          minPrice: null,
                          shopCount: 0,
                        };
                        const unavailable = offerStat.shopCount === 0;
                        return (
                          <article
                            key={item.id}
                            className="bg-white rounded-xl border border-[var(--border)] hover:border-[var(--primary)] p-2.5 flex flex-col min-w-0 mm-card-shadow transition-colors"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onInspectCatalogueItem?.(item);
                              }}
                              className="aspect-square w-full rounded-lg bg-[var(--muted)] overflow-hidden relative cursor-pointer block p-1.5"
                            >
                              <img
                                src={item.imageUrl || GENERATED_ASSETS.productBasket}
                                alt={item.name}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.src = GENERATED_ASSETS.productBasket;
                                }}
                                className={`w-full h-full object-contain rounded-md ${
                                  unavailable ? 'grayscale opacity-65' : ''
                                }`}
                              />
                            </button>

                            <div className="text-[10px] text-[var(--muted-foreground)] mt-2 truncate flex items-center justify-between gap-1">
                              <span className="truncate font-medium">
                                {item.brand || item.category}
                              </span>
                              <span
                                className={`shrink-0 font-semibold ${
                                  unavailable
                                    ? 'text-slate-400'
                                    : 'text-[var(--primary)]'
                                }`}
                              >
                                {unavailable
                                  ? 'Unavailable'
                                  : `${offerStat.shopCount} ${
                                      offerStat.shopCount === 1 ? 'shop' : 'shops'
                                    }`}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onInspectCatalogueItem?.(item);
                              }}
                              className="text-left cursor-pointer mt-0.5"
                            >
                              <h3 className="font-display text-xs font-semibold text-[var(--forest)] line-clamp-2 min-h-[32px] leading-snug">
                                {item.name}
                              </h3>
                            </button>

                            <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
                              {item.unit}
                            </p>

                            <div className="flex items-center justify-between gap-1.5 mt-auto pt-2.5">
                              {offerStat.minPrice !== null ? (
                                <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums truncate">
                                  From {formatINR(offerStat.minPrice)}
                                </strong>
                              ) : (
                                <span className="text-[11px] text-slate-400 font-medium">
                                  No shops
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectCatalogueItem?.(item);
                                }}
                                className="min-h-[32px] px-2.5 rounded-lg border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <span>{unavailable ? 'View' : 'Compare'}</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {matchedFirestore.length > 0 && (
                    <div className="space-y-2.5">
                      {matchedCatalogue.length > 0 && (
                        <div className="text-xs font-bold text-[var(--muted-foreground)]">
                          Direct Store Listings
                        </div>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3.5">
                        {matchedFirestore.map((prod) => {
                          const qty = cartQtyMap[prod.id] || 0;
                          const outOfStock = !prod.isAvailable || prod.stock <= 0;
                          return (
                            <article
                              key={prod.id}
                              className="bg-white rounded-xl border border-[var(--border)] p-2.5 flex flex-col min-w-0 mm-card-shadow"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectProduct(prod);
                                }}
                                className="aspect-square w-full rounded-lg bg-[var(--muted)] overflow-hidden relative cursor-pointer block"
                              >
                                <img
                                  src={prod.imageUrl || GENERATED_ASSETS.productBasket}
                                  alt={prod.name}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.src = GENERATED_ASSETS.productBasket;
                                  }}
                                  className={`w-full h-full object-cover ${
                                    outOfStock ? 'grayscale opacity-65' : ''
                                  }`}
                                />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onSelectVendor(prod.vendorId);
                                }}
                                className="text-[10px] text-[var(--muted-foreground)] hover:text-[var(--primary)] mt-2 truncate flex items-center gap-1 text-left cursor-pointer"
                              >
                                <Store className="w-3 h-3 text-[var(--primary)] shrink-0" />
                                <span className="truncate">
                                  {prod.brand || prod.vendorName}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onInspectProduct(prod);
                                }}
                                className="text-left cursor-pointer mt-0.5"
                              >
                                <h3 className="font-display text-xs font-semibold text-[var(--forest)] line-clamp-2 min-h-[32px] leading-snug">
                                  {prod.name}
                                </h3>
                              </button>

                              <p className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate tabular-nums">
                                {prod.unit} ·{' '}
                                <span
                                  className={
                                    outOfStock
                                      ? 'text-red-600 font-semibold'
                                      : 'text-[var(--primary)] font-medium'
                                  }
                                >
                                  {outOfStock
                                    ? 'Out of stock'
                                    : prod.stock <= 5
                                      ? `${prod.stock} left`
                                      : 'In stock'}
                                </span>
                              </p>

                              <div className="flex items-center justify-between gap-1.5 mt-auto pt-2.5">
                                <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums truncate">
                                  {formatINR(prod.price)}
                                </strong>

                                {qty > 0 ? (
                                  <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] rounded-lg h-[34px] shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => void onStepCart(prod.id, -1)}
                                      className="w-7 h-full flex items-center justify-center cursor-pointer"
                                      aria-label="Remove one"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="w-5 text-center text-xs font-bold tabular-nums text-[var(--forest)]">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={
                                        outOfStock || qty >= Math.min(50, prod.stock)
                                      }
                                      onClick={() => void onStepCart(prod.id, 1)}
                                      className="w-7 h-full flex items-center justify-center cursor-pointer disabled:opacity-40"
                                      aria-label="Add one"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={outOfStock}
                                    onClick={() => void onAddToCart(prod)}
                                    className="min-h-[34px] px-3 rounded-lg border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-xs font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                                  >
                                    {outOfStock ? 'Sold out' : 'ADD'}
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
