import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Award,
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { formatDistanceKm, formatINR, GENERATED_ASSETS, haversineKm } from '../../lib/geo';
import { getVendorRatingSummary, type VendorRatingSummary } from '../../lib/reviews';
import type {
  CartItem,
  CatalogueItem,
  Review,
  VendorProduct,
  VendorShop,
} from '../../types/marketplace';

export type VendorCompareSort =
  | 'lowest_price'
  | 'overall_value'
  | 'highest_rating'
  | 'lowest_delivery'
  | 'fastest_delivery';

interface VendorComparisonModalProps {
  item: CatalogueItem | null;
  vendorProducts: VendorProduct[];
  vendors: VendorShop[];
  vendorRatingMap: Map<string, VendorRatingSummary>;
  reviews: Review[];
  userCoords: { lat: number; lng: number };
  maxDistanceKm: number;
  cartItems: CartItem[];
  onClose: () => void;
  onChooseOffer: (
    offer: VendorProduct,
    item: CatalogueItem,
    vendor: VendorShop
  ) => Promise<void> | void;
  onStepCart: (productId: string, delta: number) => Promise<void> | void;
  onVisitVendor: (vendorId: string) => void;
}

interface EnrichedVendorOffer {
  offer: VendorProduct;
  vendor: VendorShop;
  distanceKm: number;
  deliveryFee: number;
  estimatedDeliveryMins: number | null;
  ratingSummary: VendorRatingSummary;
  recentReviews: Review[];
  totalFirstItemCost: number;
  valueScore: number;
}

const DEFAULT_DELIVERY_FEE = 25;

export const VendorComparisonModal: React.FC<VendorComparisonModalProps> = ({
  item,
  vendorProducts,
  vendors,
  vendorRatingMap,
  reviews,
  userCoords,
  maxDistanceKm,
  cartItems,
  onClose,
  onChooseOffer,
  onStepCart,
  onVisitVendor,
}) => {
  const [sortBy, setSortBy] = useState<VendorCompareSort>('lowest_price');
  const [includeOutOfRadius, setIncludeOutOfRadius] = useState(false);

  const vendorLookup = useMemo(() => {
    const byId = new Map<string, VendorShop>();
    const byOwner = new Map<string, VendorShop>();
    for (const v of vendors) {
      byId.set(v.id, v);
      if (v.ownerId) byOwner.set(v.ownerId, v);
    }
    return { byId, byOwner };
  }, [vendors]);

  const cartQtyByOfferId = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of cartItems) {
      const key = c.vendorProductId || c.productId;
      map[key] = c.quantity;
    }
    return map;
  }, [cartItems]);

  const activeCartVendor = useMemo(() => {
    if (cartItems.length === 0) return null;
    return {
      vendorId: cartItems[0].vendorId,
      vendorName: cartItems[0].vendorName,
    };
  }, [cartItems]);

  const { visibleOffers, hiddenFartherCount } = useMemo(() => {
    if (!item) return { visibleOffers: [] as EnrichedVendorOffer[], hiddenFartherCount: 0 };

    const matchingOffers = vendorProducts.filter(
      (vp) =>
        vp.catalogueId === item.id &&
        vp.isAvailable === true &&
        typeof vp.stock === 'number' &&
        vp.stock > 0 &&
        typeof vp.price === 'number' &&
        vp.price > 0
    );

    const allEligible: EnrichedVendorOffer[] = [];
    for (const offer of matchingOffers) {
      const vendor =
        vendorLookup.byId.get(offer.vendorId) ||
        vendorLookup.byOwner.get(offer.vendorOwnerId);
      if (!vendor) continue;
      if (vendor.isOpen === false || vendor.isActive === false) continue;

      const lat = typeof vendor.lat === 'number' && Number.isFinite(vendor.lat) ? vendor.lat : userCoords.lat;
      const lng = typeof vendor.lng === 'number' && Number.isFinite(vendor.lng) ? vendor.lng : userCoords.lng;
      const distanceKm = haversineKm(userCoords.lat, userCoords.lng, lat, lng);

      const deliveryFee =
        typeof vendor.deliveryFee === 'number' &&
        Number.isFinite(vendor.deliveryFee) &&
        vendor.deliveryFee >= 0
          ? vendor.deliveryFee
          : DEFAULT_DELIVERY_FEE;

      const estimatedDeliveryMins =
        typeof vendor.estimatedDeliveryMins === 'number' &&
        Number.isFinite(vendor.estimatedDeliveryMins) &&
        vendor.estimatedDeliveryMins > 0
          ? vendor.estimatedDeliveryMins
          : null;

      const ratingSummary = getVendorRatingSummary(vendorRatingMap, vendor.id);
      const recentReviews = reviews
        .filter((r) => r.vendorId === vendor.id)
        .slice(0, 2);

      const totalFirstItemCost = offer.price + deliveryFee;

      // Balanced overall value score (lower is better cost, higher rating rewards)
      const ratingBonus =
        ratingSummary.avg !== null && ratingSummary.count > 0
          ? ratingSummary.avg * 12
          : 0;
      const etaPenalty = estimatedDeliveryMins !== null ? estimatedDeliveryMins * 0.35 : 0;
      const valueScore =
        totalFirstItemCost + distanceKm * 3.5 + etaPenalty - ratingBonus;

      allEligible.push({
        offer,
        vendor,
        distanceKm,
        deliveryFee,
        estimatedDeliveryMins,
        ratingSummary,
        recentReviews,
        totalFirstItemCost,
        valueScore,
      });
    }

    let filtered = allEligible;
    let fartherCount = 0;
    if (maxDistanceKm < 50 && !includeOutOfRadius) {
      filtered = allEligible.filter((entry) => entry.distanceKm <= maxDistanceKm);
      fartherCount = allEligible.length - filtered.length;
    }

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'lowest_price') {
        if (a.offer.price !== b.offer.price) return a.offer.price - b.offer.price;
        return a.deliveryFee - b.deliveryFee;
      }
      if (sortBy === 'highest_rating') {
        const ra = a.ratingSummary.avg ?? -1;
        const rb = b.ratingSummary.avg ?? -1;
        if (rb !== ra) return rb - ra;
        if (b.ratingSummary.count !== a.ratingSummary.count) {
          return b.ratingSummary.count - a.ratingSummary.count;
        }
        return a.offer.price - b.offer.price;
      }
      if (sortBy === 'lowest_delivery') {
        if (a.deliveryFee !== b.deliveryFee) return a.deliveryFee - b.deliveryFee;
        return a.offer.price - b.offer.price;
      }
      if (sortBy === 'fastest_delivery') {
        const ea = a.estimatedDeliveryMins ?? Number.POSITIVE_INFINITY;
        const eb = b.estimatedDeliveryMins ?? Number.POSITIVE_INFINITY;
        if (ea !== eb) return ea - eb;
        return a.distanceKm - b.distanceKm;
      }
      // overall_value
      return a.valueScore - b.valueScore;
    });

    return { visibleOffers: sorted, hiddenFartherCount: fartherCount };
  }, [
    item,
    vendorProducts,
    vendorLookup,
    userCoords,
    vendorRatingMap,
    reviews,
    maxDistanceKm,
    includeOutOfRadius,
    sortBy,
  ]);

  if (!item) return null;

  const lowestOfferPrice =
    visibleOffers.length > 0
      ? Math.min(...visibleOffers.map((e) => e.offer.price))
      : null;

  const ratedOffers = visibleOffers.filter(
    (e) => e.ratingSummary.avg !== null && e.ratingSummary.count > 0
  );
  const topRating =
    ratedOffers.length > 0
      ? Math.max(...ratedOffers.map((e) => e.ratingSummary.avg!))
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Compare shops for ${item.name}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[var(--border)] rounded-t-3xl sm:rounded-2xl w-full max-w-2xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden pb-safe"
      >
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-200" />
        </div>

        {/* Product Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--border)] flex items-start justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-start gap-3.5 min-w-0">
            <img
              src={item.imageUrl || GENERATED_ASSETS.productBasket}
              alt={item.name}
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.src = GENERATED_ASSETS.productBasket;
              }}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-contain bg-[var(--muted)] border border-[var(--border)] p-1 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[var(--primary)]">
                {item.brand && <span className="uppercase">{item.brand}</span>}
                {item.brand && <span aria-hidden="true">·</span>}
                <span className="text-[var(--muted-foreground)] font-medium">
                  {item.category} / {item.subcategory}
                </span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--forest)] leading-snug mt-0.5">
                {item.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[var(--muted-foreground)] tabular-nums">
                <span className="px-2 py-0.5 rounded-md bg-[var(--muted)] border border-[var(--border)] font-semibold text-[var(--forest)]">
                  {item.unit}
                </span>
                <span>
                  {visibleOffers.length === 0
                    ? 'Currently unavailable from open shops nearby'
                    : `${visibleOffers.length} ${visibleOffers.length === 1 ? 'shop' : 'shops'} selling`}
                </span>
                {lowestOfferPrice !== null && (
                  <span className="font-semibold text-[var(--primary)]">
                    · From {formatINR(lowestOfferPrice)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close vendor comparison"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:text-[var(--forest)] hover:bg-[var(--muted)] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Description & Sort Controls */}
        <div className="px-4 sm:px-6 py-3 bg-[var(--muted)]/60 border-b border-[var(--border)] space-y-2.5 shrink-0">
          {item.description && (
            <p className="text-xs text-[var(--muted-foreground)] leading-relaxed line-clamp-2">
              {item.description}
            </p>
          )}

          {visibleOffers.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--forest)]">
                <ArrowUpDown className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>Compare shops by:</span>
              </div>
              <select
                aria-label="Sort vendor offers"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as VendorCompareSort)}
                className="min-h-[36px] px-3 py-1 text-xs font-semibold text-[var(--forest)] bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              >
                <option value="lowest_price">Lowest Product Price</option>
                <option value="overall_value">Overall Value</option>
                <option value="highest_rating">Highest Customer Rating</option>
                <option value="lowest_delivery">Lowest Delivery Charge</option>
                <option value="fastest_delivery">Fastest Delivery</option>
              </select>
            </div>
          )}
        </div>

        {/* Vendor Comparison List */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 bg-[var(--muted)]/30">
          {activeCartVendor && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950 flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[var(--primary)] shrink-0" />
              <span>
                Your basket currently contains items from{' '}
                <strong>{activeCartVendor.vendorName}</strong>. Choosing another shop will ask before switching your basket.
              </span>
            </div>
          )}

          {visibleOffers.length === 0 ? (
            <div className="p-8 rounded-2xl border border-[var(--border)] bg-white text-center space-y-3">
              <Store className="w-9 h-9 text-[var(--muted-foreground)] mx-auto" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[var(--forest)]">
                  No open shops currently stock this item
                </h3>
                <p className="text-xs text-[var(--muted-foreground)] max-w-md mx-auto">
                  {hiddenFartherCount > 0
                    ? `${hiddenFartherCount} shop(s) outside your ${maxDistanceKm} km radius carry this product.`
                    : 'Neighbourhood vendors can add this item to their shop inventory from their Vendor Dashboard.'}
                </p>
              </div>
              {hiddenFartherCount > 0 && (
                <button
                  type="button"
                  onClick={() => setIncludeOutOfRadius(true)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold cursor-pointer"
                >
                  Show {hiddenFartherCount} Further Shop{hiddenFartherCount > 1 ? 's' : ''}
                </button>
              )}
            </div>
          ) : (
            <>
              {visibleOffers.map((entry, idx) => {
                const {
                  offer,
                  vendor,
                  distanceKm,
                  deliveryFee,
                  estimatedDeliveryMins,
                  ratingSummary,
                  recentReviews,
                } = entry;
                const qtyInCart = cartQtyByOfferId[offer.id] || 0;
                const isCheapest =
                  visibleOffers.length > 1 &&
                  lowestOfferPrice !== null &&
                  offer.price === lowestOfferPrice;
                const isTopRated =
                  visibleOffers.length > 1 &&
                  topRating !== null &&
                  ratingSummary.avg === topRating &&
                  ratingSummary.count > 0;
                const isDifferentCartVendor =
                  Boolean(activeCartVendor) &&
                  activeCartVendor!.vendorId !== vendor.id;

                return (
                  <div
                    key={offer.id}
                    className={`rounded-2xl border bg-white p-4 space-y-3 transition-all mm-card-shadow ${
                      qtyInCart > 0
                        ? 'border-[var(--primary)] ring-1 ring-[var(--primary)]/30'
                        : idx === 0 && sortBy === 'lowest_price'
                          ? 'border-emerald-300'
                          : 'border-[var(--border)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onVisitVendor(vendor.id);
                            }}
                            className="font-display text-sm sm:text-base font-bold text-[var(--forest)] hover:text-[var(--primary)] inline-flex items-center gap-1.5 cursor-pointer text-left"
                          >
                            <Store className="w-4 h-4 text-[var(--primary)] shrink-0" />
                            <span>{vendor.shopName}</span>
                          </button>

                          {isCheapest && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[var(--primary)]">
                              <Sparkles className="w-3 h-3" />
                              Best Price
                            </span>
                          )}
                          {isTopRated && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800">
                              <Award className="w-3 h-3" />
                              Top Rated
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted-foreground)]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[var(--primary)] shrink-0" />
                            <span>
                              {vendor.neighborhood} ({formatDistanceKm(distanceKm)})
                            </span>
                          </span>

                          {ratingSummary.count > 0 && ratingSummary.avg !== null ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {ratingSummary.avg} ({ratingSummary.count}{' '}
                              {ratingSummary.count === 1 ? 'review' : 'reviews'})
                            </span>
                          ) : (
                            <span className="text-slate-500">No reviews yet</span>
                          )}
                        </div>
                      </div>

                      {/* Offer Price */}
                      <div className="text-right shrink-0">
                        <div className="font-mono text-lg sm:text-xl font-extrabold text-[var(--forest)] tabular-nums">
                          {formatINR(offer.price)}
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)]">
                          per {item.unit}
                        </div>
                      </div>
                    </div>

                    {/* Offer Fulfillment Details Strip */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[var(--border)]/70">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
                        <span className="inline-flex items-center gap-1 text-[var(--forest)] font-medium">
                          <Truck className="w-3.5 h-3.5 text-[var(--primary)]" />
                          {deliveryFee === 0
                            ? 'Free delivery'
                            : `${formatINR(deliveryFee)} delivery`}
                        </span>

                        {estimatedDeliveryMins !== null && (
                          <span className="inline-flex items-center gap-1 text-[var(--forest)] font-medium">
                            <Clock className="w-3.5 h-3.5 text-[var(--primary)]" />
                            Est. ~{estimatedDeliveryMins} mins
                          </span>
                        )}

                        <span
                          className={`font-semibold ${
                            offer.stock <= 5 ? 'text-amber-700' : 'text-[var(--primary)]'
                          }`}
                        >
                          {offer.stock <= 5
                            ? `Only ${offer.stock} left`
                            : `${offer.stock} in stock`}
                        </span>
                      </div>

                      {qtyInCart > 0 ? (
                        <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--primary)] text-white rounded-xl h-[40px] overflow-hidden shrink-0">
                          <button
                            type="button"
                            onClick={() => void onStepCart(offer.id, -1)}
                            className="w-9 h-full flex items-center justify-center hover:bg-[var(--forest)] cursor-pointer"
                            aria-label="Remove one"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold tabular-nums">
                            {qtyInCart}
                          </span>
                          <button
                            type="button"
                            disabled={qtyInCart >= Math.min(50, offer.stock)}
                            onClick={() => void onStepCart(offer.id, 1)}
                            className="w-9 h-full flex items-center justify-center hover:bg-[var(--forest)] cursor-pointer disabled:opacity-40"
                            aria-label="Add one"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onChooseOffer(offer, item, vendor)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {isDifferentCartVendor
                              ? 'Switch & Choose Shop'
                              : 'Choose This Shop'}
                          </span>
                        </button>
                      )}
                    </div>

                    {recentReviews.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border)]/50 space-y-1">
                        {recentReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="text-[11px] text-[var(--muted-foreground)] flex items-baseline gap-1.5"
                          >
                            <span className="font-semibold text-[var(--forest)] shrink-0">
                              {rev.customerName} ({rev.rating}★):
                            </span>
                            <span className="truncate italic">“{rev.comment}”</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {hiddenFartherCount > 0 && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setIncludeOutOfRadius(true)}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    + Show {hiddenFartherCount} shop{hiddenFartherCount > 1 ? 's' : ''} outside {maxDistanceKm} km
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
