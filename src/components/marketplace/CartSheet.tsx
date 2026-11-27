import React from 'react';
import {
  CheckCircle2,
  Clock,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { FREE_DELIVERY_THRESHOLD, useCart } from '../../context/CartContext';
import { CartItem } from './CartItem';

interface CartSheetProps {
  onBrowseShops: () => void;
}

export const CartSheet: React.FC<CartSheetProps> = ({ onBrowseShops }) => {
  const {
    shopGroups,
    totalItems,
    subtotal,
    deliveryFee,
    grandTotal,
    amountForFreeDelivery,
    isCartOpen,
    lastOrder,
    clearCart,
    closeCart,
    placeOrder,
    clearLastOrder,
  } = useCart();

  if (!isCartOpen) return null;

  const handleBrowse = () => {
    clearLastOrder();
    closeCart();
    onBrowseShops();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-[var(--overlay)] backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Local Marketplace Cart"
    >
      <button
        type="button"
        onClick={closeCart}
        aria-label="Close cart"
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full md:max-w-md bg-white rounded-t-2xl md:rounded-none border-l border-[var(--border)] shadow-2xl flex flex-col max-h-[90vh] md:max-h-full md:h-full overflow-hidden">
        <div className="md:hidden pt-2.5 pb-1 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-[var(--border)]" />
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-[8px] bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--forest)] truncate">
                {lastOrder ? 'Order Confirmed' : 'Your shopping basket'}
              </h2>
              {!lastOrder && totalItems > 0 && (
                <p className="text-xs text-[var(--muted-foreground)] tabular-nums">
                  {totalItems} {totalItems === 1 ? 'item' : 'items'} across{' '}
                  {shopGroups.length}{' '}
                  {shopGroups.length === 1 ? 'shop' : 'shops'}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart sheet"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[8px] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--forest)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {lastOrder ? (
            <div className="py-4 space-y-5">
              <div className="rounded-[10px] bg-[var(--secondary)] border border-[var(--border)] p-5 text-center space-y-2.5">
                <div className="w-14 h-14 rounded-[12px] bg-[var(--primary)] text-white flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                  Order Placed Successfully
                </div>
                <h3 className="font-display text-xl font-extrabold text-[var(--forest)]">
                  Thank you for shopping local!
                </h3>
                <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                  Order{' '}
                  <span className="font-mono font-bold text-[var(--forest)]">
                    {lastOrder.orderId}
                  </span>{' '}
                  has been sent to your neighbourhood shops. Estimated arrival:{' '}
                  <span className="font-semibold text-[var(--forest)]">
                    {lastOrder.estimatedDelivery}
                  </span>
                  .
                </p>
              </div>

              <div className="rounded-[8px] border border-[var(--border)] bg-[var(--muted)] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                  <span>Placed at {lastOrder.placedAt}</span>
                  <span className="font-semibold text-[var(--primary)]">
                    Cash / Pay on Delivery (Demo)
                  </span>
                </div>

                {lastOrder.shopGroups.map((group) => (
                  <div
                    key={group.shop.id}
                    className="pt-2.5 border-t border-[var(--border)] space-y-1.5"
                  >
                    <div className="text-xs font-bold text-[var(--forest)] flex items-center justify-between">
                      <span>{group.shop.name}</span>
                      <span className="font-mono tabular-nums">
                        ₹{group.shopSubtotal}
                      </span>
                    </div>
                    {group.items.map((entry) => (
                      <div
                        key={entry.product.id}
                        className="flex items-center justify-between text-xs text-[var(--muted-foreground)] tabular-nums"
                      >
                        <span className="truncate pr-2">
                          {entry.quantity} × {entry.product.name}
                        </span>
                        <span className="font-mono shrink-0 text-[var(--foreground)]">
                          ₹{entry.product.price * entry.quantity}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}

                <div className="pt-3 border-t border-[var(--border)] space-y-1.5 text-xs">
                  <div className="flex justify-between text-[var(--muted-foreground)] tabular-nums">
                    <span>Items Subtotal</span>
                    <span className="font-mono">₹{lastOrder.subtotal}</span>
                  </div>
                  <div className="flex justify-between text-[var(--muted-foreground)] tabular-nums">
                    <span>Delivery Fee</span>
                    <span className="font-mono font-semibold text-[var(--primary)]">
                      {lastOrder.deliveryFee === 0
                        ? 'FREE'
                        : `₹${lastOrder.deliveryFee}`}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-extrabold text-[var(--forest)] pt-1.5 border-t border-[var(--border)] tabular-nums">
                    <span>Total Paid / Due</span>
                    <span className="font-mono">₹{lastOrder.grandTotal}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleBrowse}
                className="w-full min-h-[48px] px-5 py-3 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Browse shops
              </button>
            </div>
          ) : totalItems === 0 ? (
            <div className="py-12 px-3 text-center space-y-4">
              <div className="w-16 h-16 rounded-[12px] bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center mx-auto">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-xs mx-auto">
                <h3 className="font-display text-lg font-bold text-[var(--forest)]">
                  Your local basket is empty
                </h3>
                <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                  Add pens, fresh atta, seasonal fruits, snacks, or daily
                  essentials from shops in your neighbourhood.
                </p>
              </div>
              <button
                type="button"
                onClick={handleBrowse}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Store className="w-4 h-4" />
                Browse shops
              </button>
            </div>
          ) : (
            <>
              <div
                className={`rounded-[8px] px-3.5 py-2.5 text-xs font-medium flex items-center gap-2.5 border border-[var(--border)] ${
                  deliveryFee === 0
                    ? 'bg-[var(--secondary)] text-[var(--forest)]'
                    : 'bg-[var(--accent)] text-[var(--forest)]'
                }`}
              >
                {deliveryFee === 0 ? (
                  <Sparkles className="w-4 h-4 text-[var(--primary)] shrink-0" />
                ) : (
                  <Truck className="w-4 h-4 text-[var(--primary)] shrink-0" />
                )}
                <span>
                  {deliveryFee === 0
                    ? `Free delivery unlocked! Orders above ₹${FREE_DELIVERY_THRESHOLD} pay ₹0 delivery fee.`
                    : `Add ₹${amountForFreeDelivery} more to unlock FREE delivery (flat ₹20 otherwise).`}
                </span>
              </div>

              <div className="space-y-4">
                {shopGroups.map((group) => (
                  <section
                    key={group.shop.id}
                    className="rounded-[8px] border border-[var(--border)] bg-white overflow-hidden mm-card-shadow"
                  >
                    <div className="px-3.5 py-2.5 bg-[var(--muted)] border-b border-[var(--border)] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-[var(--forest)] truncate flex items-center gap-1.5">
                          <Store className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                          <span className="truncate">{group.shop.name}</span>
                        </div>
                        <div className="text-[11px] text-[var(--muted-foreground)] flex items-center gap-2 mt-0.5">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {group.shop.deliveryTime}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{group.shop.area}</span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] text-[var(--muted-foreground)]">
                          Shop subtotal
                        </div>
                        <div className="font-mono text-sm font-bold text-[var(--forest)] tabular-nums">
                          ₹{group.shopSubtotal}
                        </div>
                      </div>
                    </div>

                    <div className="px-3.5">
                      {group.items.map((entry) => (
                        <CartItem key={entry.product.id} entry={entry} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}
        </div>

        {!lastOrder && totalItems > 0 && (
          <div className="p-4 sm:p-5 bg-[var(--muted)] border-t border-[var(--border)] space-y-3 shrink-0 pb-safe">
            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-[var(--muted-foreground)] tabular-nums">
                <span>Subtotal ({totalItems} items)</span>
                <span className="font-mono font-semibold text-[var(--forest)]">
                  ₹{subtotal}
                </span>
              </div>
              <div className="flex items-center justify-between text-[var(--muted-foreground)] tabular-nums">
                <span>Delivery Fee</span>
                <span
                  className={`font-mono font-bold ${
                    deliveryFee === 0 ? 'text-[var(--primary)]' : 'text-[var(--forest)]'
                  }`}
                >
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="flex items-center justify-between text-base font-extrabold text-[var(--forest)] pt-2 border-t border-[var(--border)] tabular-nums">
                <span>Grand Total</span>
                <span className="font-mono">₹{grandTotal}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={clearCart}
                className="min-h-[46px] px-4 py-2.5 rounded-[8px] border border-[var(--border)] bg-white hover:bg-[var(--secondary)] text-xs font-semibold text-[var(--foreground)] transition-colors cursor-pointer shrink-0"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => placeOrder()}
                className="flex-1 min-h-[46px] px-5 py-3 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer flex items-center justify-between gap-2 tabular-nums"
              >
                <span>Place Order</span>
                <span className="font-mono text-[var(--sunshine)]">₹{grandTotal}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
