import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatINR, GENERATED_ASSETS } from '../../lib/geo';
import type { CartItem, Product, UserPrivateInfo, VendorShop } from '../../types/marketplace';

export interface VendorCartGroup {
  vendorId: string;
  vendorOwnerId: string;
  vendorName: string;
  items: CartItem[];
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  cartItems: CartItem[];
  cartGroupedByVendor: VendorCartGroup[];
  productMap: Record<string, Product>;
  vendorMap?: Record<string, VendorShop>;
  deliveryFee: number;
  defaultAddress: string;
  defaultPhone: string;
  checkoutAddress: string | null;
  checkoutPhone: string | null;
  onCheckoutAddressChange: (value: string) => void;
  onCheckoutPhoneChange: (value: string) => void;
  checkoutError: string | null;
  placingVendorId: string | null;
  onStepCart: (productId: string, delta: number) => Promise<void>;
  onSetCartQuantity: (productId: string, quantity: number) => Promise<void>;
  onRemoveFromCart: (productId: string) => Promise<void>;
  onClearCart: () => Promise<void>;
  onCheckoutVendor: (group: VendorCartGroup) => Promise<void>;
  onOpenAuth: () => void;
  privateInfo: UserPrivateInfo | null;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  cartItems,
  cartGroupedByVendor,
  productMap,
  vendorMap,
  deliveryFee,
  defaultAddress,
  defaultPhone,
  checkoutAddress,
  checkoutPhone,
  onCheckoutAddressChange,
  onCheckoutPhoneChange,
  checkoutError,
  placingVendorId,
  onStepCart,
  onSetCartQuantity,
  onRemoveFromCart,
  onClearCart,
  onCheckoutVendor,
  onOpenAuth,
}) => {
  const [editingDelivery, setEditingDelivery] = useState(false);

  if (!isOpen) return null;

  const totalItemCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const resolvedAddress = checkoutAddress ?? defaultAddress;
  const resolvedPhone = checkoutPhone ?? defaultPhone;

  const firstVendorGroup = cartGroupedByVendor[0] || null;
  const resolveGroupDeliveryFee = (vendorId: string) => {
    const v = vendorMap?.[vendorId];
    return typeof v?.deliveryFee === 'number' &&
      Number.isFinite(v.deliveryFee) &&
      v.deliveryFee >= 0
      ? v.deliveryFee
      : deliveryFee;
  };
  const computeGroupSubtotal = (group: VendorCartGroup) =>
    Math.round(
      group.items.reduce((sum, item) => {
        const live = productMap[item.productId];
        return sum + (live ? live.price : item.price) * item.quantity;
      }, 0) * 100
    ) / 100;

  const hasGroupStockIssue = (group: VendorCartGroup) =>
    group.items.some((item) => {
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
      className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[2px] flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Your Neighbourhood Cart"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close cart"
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full md:max-w-md bg-white border-l border-[var(--border)] rounded-t-3xl md:rounded-none shadow-2xl flex flex-col max-h-[92dvh] md:max-h-full md:h-full overflow-hidden">
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--border)]" />
        </div>

        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[var(--forest)] truncate">
                Your Basket
              </h2>
              {totalItemCount > 0 && (
                <p className="text-[11px] text-[var(--muted-foreground)] tabular-nums">
                  {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} ·{' '}
                  {cartGroupedByVendor.length}{' '}
                  {cartGroupedByVendor.length === 1 ? 'shop' : 'shops'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={() => void onClearCart()}
                className="min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[var(--muted-foreground)] hover:text-red-700 hover:bg-red-50 cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:text-[var(--forest)] hover:bg-[var(--muted)] cursor-pointer"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4 bg-[var(--muted)]/50">
          {!firebaseUser ? (
            <div className="p-6 rounded-2xl bg-white border border-[var(--border)] text-center space-y-3">
              <p className="text-sm text-[var(--muted-foreground)]">
                Sign in to save items in your cart and place orders with nearby shops.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] px-5 py-2.5 text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-xl cursor-pointer"
              >
                Sign In to Shop
              </button>
            </div>
          ) : cartItems.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[var(--forest)]">
                  Your basket is empty
                </h3>
                <p className="text-xs text-[var(--muted-foreground)] mt-1 max-w-xs mx-auto">
                  Add fresh fruits, dairy, pantry staples, or snacks from local neighbourhood shops.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-bold cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <>
              {/* Compact Collapsible Delivery Summary */}
              <div className="rounded-2xl bg-white border border-[var(--border)] overflow-hidden mm-card-shadow">
                <button
                  type="button"
                  onClick={() => setEditingDelivery((v) => !v)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--muted)]/50"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--forest)]">
                        Delivering to
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)] truncate">
                        {resolvedAddress || 'Tap to enter delivery street address'}
                        {resolvedPhone ? ` · ${resolvedPhone}` : ''}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] shrink-0">
                    {editingDelivery ? 'Done' : 'Edit'}
                    {editingDelivery ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {editingDelivery && (
                  <div className="px-3.5 pb-3.5 pt-1 border-t border-[var(--border)] space-y-2.5">
                    <input
                      type="text"
                      value={resolvedAddress}
                      onChange={(e) => onCheckoutAddressChange(e.target.value)}
                      placeholder="Full delivery street address, flat/house no."
                      className="w-full min-h-[42px] px-3 py-2 text-sm bg-[var(--muted)] border border-[var(--border)] rounded-xl focus:bg-white focus:outline-none focus:border-[var(--primary)]"
                    />
                    <input
                      type="tel"
                      value={resolvedPhone}
                      onChange={(e) => onCheckoutPhoneChange(e.target.value)}
                      placeholder="Contact phone number"
                      className="w-full min-h-[42px] px-3 py-2 text-sm bg-[var(--muted)] border border-[var(--border)] rounded-xl focus:bg-white focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                )}
              </div>

              {checkoutError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {checkoutError}
                </div>
              )}

              {/* Vendor Item Groups */}
              {cartGroupedByVendor.map((group) => {
                const subtotal = computeGroupSubtotal(group);
                const groupDeliveryFee = resolveGroupDeliveryFee(group.vendorId);
                const total = Math.round((subtotal + groupDeliveryFee) * 100) / 100;
                const stockIssue = hasGroupStockIssue(group);

                return (
                  <div
                    key={group.vendorId}
                    className="rounded-2xl border border-[var(--border)] bg-white p-3.5 sm:p-4 space-y-3 mm-card-shadow"
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border)]/70">
                      <div className="flex items-center gap-2 min-w-0">
                        <Store className="w-4 h-4 text-[var(--primary)] shrink-0" />
                        <span className="font-display text-sm font-bold text-[var(--forest)] truncate">
                          {group.vendorName}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-[var(--primary)] shrink-0 tabular-nums">
                        {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--border)]/60">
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
                            className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <img
                                src={item.imageUrl || GENERATED_ASSETS.productBasket}
                                alt={liveName}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.src = GENERATED_ASSETS.productBasket;
                                }}
                                className="w-12 h-12 rounded-xl object-cover bg-[var(--muted)] border border-[var(--border)] shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-[var(--forest)] line-clamp-1">
                                  {liveName}
                                </div>
                                <div className="text-[11px] text-[var(--muted-foreground)] tabular-nums mt-0.5">
                                  {liveUnit} ·{' '}
                                  <span className="font-mono font-bold text-[var(--forest)]">
                                    {formatINR(livePrice * item.quantity)}
                                  </span>
                                </div>
                                {priceChanged && (
                                  <div className="text-[10px] text-amber-700 mt-0.5">
                                    Price updated (was {formatINR(item.price)})
                                  </div>
                                )}
                                {isUnavailable && (
                                  <div className="text-[10px] text-red-700 font-semibold mt-0.5">
                                    Out of stock — remove item
                                  </div>
                                )}
                                {exceedsStock && liveProd && (
                                  <div className="flex items-center gap-2 text-[10px] text-amber-700 mt-0.5">
                                    <span>Only {liveProd.stock} left</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void onSetCartQuantity(
                                          item.productId,
                                          liveProd.stock
                                        )
                                      }
                                      className="underline font-bold cursor-pointer"
                                    >
                                      Set {liveProd.stock}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <div className="inline-flex items-center bg-[var(--primary)] text-white rounded-xl overflow-hidden h-[36px]">
                                <button
                                  type="button"
                                  onClick={() => void onStepCart(item.productId, -1)}
                                  className="w-8 h-full flex items-center justify-center hover:bg-[var(--forest)] cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-xs font-mono font-bold w-6 text-center tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  disabled={atMaxStock}
                                  onClick={() => void onStepCart(item.productId, 1)}
                                  className="w-8 h-full flex items-center justify-center hover:bg-[var(--forest)] cursor-pointer disabled:opacity-40"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => void onRemoveFromCart(item.productId)}
                                className="w-8 h-9 rounded-lg text-[var(--muted-foreground)] hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                                aria-label={`Remove ${liveName}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Bill Details */}
                    <div className="pt-2.5 border-t border-[var(--border)] text-xs space-y-1 tabular-nums">
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>Item Total</span>
                        <span className="font-mono font-medium text-[var(--forest)]">
                          {formatINR(subtotal)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[var(--muted-foreground)]">
                        <span>Delivery Fee</span>
                        <span className="font-mono font-medium text-[var(--forest)]">
                          {groupDeliveryFee === 0 ? 'Free' : formatINR(groupDeliveryFee)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm font-bold text-[var(--forest)] pt-1.5 border-t border-[var(--border)]/70">
                        <span>To Pay</span>
                        <span className="font-mono">{formatINR(total)}</span>
                      </div>
                    </div>

                    {stockIssue && (
                      <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                        Adjust or remove unavailable items above to continue.
                      </div>
                    )}

                    {/* Show inline checkout button when cart has multiple shops */}
                    {cartGroupedByVendor.length > 1 && (
                      <button
                        type="button"
                        disabled={placingVendorId === group.vendorId || stockIssue}
                        onClick={() => void onCheckoutVendor(group)}
                        className="w-full min-h-[46px] px-4 text-xs sm:text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {placingVendorId === group.vendorId
                          ? 'Verifying Stock...'
                          : `Checkout ${group.vendorName} · ${formatINR(total)}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Sticky Bottom Checkout Footer for Single-Shop Cart */}
        {firebaseUser && firstVendorGroup && cartGroupedByVendor.length === 1 && (() => {
          const subtotal = computeGroupSubtotal(firstVendorGroup);
          const groupDeliveryFee = resolveGroupDeliveryFee(firstVendorGroup.vendorId);
          const total = Math.round((subtotal + groupDeliveryFee) * 100) / 100;
          const stockIssue = hasGroupStockIssue(firstVendorGroup);
          return (
            <div className="px-4 sm:px-5 py-3.5 bg-white border-t border-[var(--border)] shrink-0 pb-safe">
              <button
                type="button"
                disabled={placingVendorId === firstVendorGroup.vendorId || stockIssue}
                onClick={() => void onCheckoutVendor(firstVendorGroup)}
                className="w-full min-h-[50px] px-5 rounded-xl bg-[var(--primary)] hover:bg-[var(--forest)] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between gap-3 tabular-nums"
              >
                <span>
                  {placingVendorId === firstVendorGroup.vendorId
                    ? 'Verifying Stock & Creating Order...'
                    : 'Proceed to Pay'}
                </span>
                <span className="font-mono text-[var(--sunshine)]">
                  {formatINR(total)}
                </span>
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
