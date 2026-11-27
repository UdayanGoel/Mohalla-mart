import React, { useState } from 'react';
import { Minus, Package, PackageCheck, Plus, Store, X } from 'lucide-react';
import type { LocalProduct, LocalShop } from '../../data/shops';
import { useCart } from '../../context/CartContext';

interface ProductCardProps {
  product: LocalProduct;
  shop: LocalShop;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, shop }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const { getQuantity, addItem, increaseQty, decreaseQty } = useCart();
  const quantity = getQuantity(product.id);
  const isDisabled = !product.inStock;

  return (
    <>
      <article className="bg-[var(--card)] rounded-[8px] border border-[var(--border)] mm-card-shadow hover:border-[var(--primary)] hover:-translate-y-0.5 transition-all duration-200 p-2.5 sm:p-3 flex flex-col min-w-0 relative">
        {/* Product Thumbnail */}
        <button
          type="button"
          onClick={() => setDetailOpen(true)}
          aria-label={`View ${product.name}`}
          className="relative w-full h-[128px] sm:h-[135px] rounded-[6px] bg-[var(--muted)] overflow-hidden cursor-pointer block p-0"
        >
          {!imgFailed ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-transform duration-200 ${
                isDisabled ? 'grayscale opacity-65' : 'hover:scale-[1.03]'
              }`}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-[var(--mint)] text-[var(--forest)]">
              <Package className="w-7 h-7 opacity-65" />
              <span className="text-[11px] font-medium px-2 text-center line-clamp-1">
                {product.unit}
              </span>
            </div>
          )}

          {isDisabled && (
            <div className="absolute inset-0 bg-[var(--forest)]/40 flex items-center justify-center p-2">
              <span className="px-2 py-1 rounded-[4px] bg-[var(--forest)] text-white text-[10px] font-semibold tracking-wide">
                Out of Stock
              </span>
            </div>
          )}
        </button>

        {/* Store Label */}
        <div className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)] mt-2 mb-1 min-w-0">
          <Store className="w-3 h-3 shrink-0 text-[var(--primary)]" />
          <span className="truncate">{shop.name}</span>
        </div>

        {/* Title & Unit */}
        <button
          type="button"
          onClick={() => setDetailOpen(true)}
          className="text-left cursor-pointer hover:text-[var(--primary)] transition-colors"
        >
          <h3 className="font-display text-xs font-semibold text-[var(--foreground)] leading-[1.45] line-clamp-2 min-h-[34px]">
            {product.name}
          </h3>
        </button>
        <p className="text-[10px] sm:text-[11px] text-[var(--muted-foreground)] mt-1 truncate">
          {product.unit}
        </p>

        {/* Price + Action */}
        <div className="flex items-center justify-between gap-2 mt-auto pt-3">
          <div className="min-w-0">
            <strong className="font-display text-sm font-bold text-[var(--forest)] tabular-nums">
              ₹{product.price}
            </strong>
            {!shop.isOpen && product.inStock && (
              <span className="block text-[9px] font-medium text-[var(--muted-foreground)]">
                Opens soon
              </span>
            )}
          </div>

          {isDisabled ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="min-h-[34px] sm:min-h-[32px] px-2.5 rounded-[5px] bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] text-[11px] font-semibold cursor-not-allowed shrink-0"
            >
              Sold out
            </button>
          ) : quantity === 0 ? (
            <button
              type="button"
              onClick={() => addItem(product, shop)}
              aria-label={`Add ${product.name}`}
              className="min-h-[36px] sm:min-h-[32px] inline-flex items-center justify-center gap-1 px-3 rounded-[5px] border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 active:scale-[0.97]"
            >
              <span>ADD</span>
              <Plus className="w-3 h-3" />
            </button>
          ) : (
            <div
              className="inline-flex items-center border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] rounded-[5px] h-[36px] sm:h-[32px] shrink-0 overflow-hidden"
              role="group"
              aria-label={`Quantity controls for ${product.name}`}
            >
              <button
                type="button"
                onClick={() => decreaseQty(product.id)}
                aria-label={`Remove one ${product.name}`}
                className="w-[30px] sm:w-[27px] h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-[24px] text-center text-xs font-bold tabular-nums text-[var(--forest)] select-none">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => increaseQty(product.id)}
                aria-label={`Add one ${product.name}`}
                className="w-[30px] sm:w-[27px] h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </article>

      {/* Quick Detail Dialog (matching reference product modal) */}
      {detailOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={product.name}
        >
          <button
            type="button"
            onClick={() => setDetailOpen(false)}
            aria-label="Close product details"
            className="absolute inset-0 cursor-default"
          />
          <div className="relative z-10 w-full sm:max-w-md bg-white border border-[var(--border)] rounded-t-2xl sm:rounded-[10px] p-5 sm:p-6 space-y-4 shadow-2xl pb-safe">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="font-display text-lg font-bold text-[var(--forest)]">
                  {product.name}
                </h4>
                <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                  {shop.name} · {shop.category}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpen(false)}
                aria-label="Close"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[8px] text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--forest)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="h-52 w-full rounded-[8px] bg-[var(--muted)] overflow-hidden">
              {!imgFailed ? (
                <img
                  src={product.image}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--primary)]">
                  <Package className="w-10 h-10 opacity-70" />
                </div>
              )}
            </div>

            <p className="text-sm leading-relaxed text-[var(--muted-foreground)]">
              {product.shortDescription}
            </p>

            <p className="flex items-center gap-2 text-xs font-medium text-[var(--primary)]">
              <PackageCheck className="w-4 h-4 shrink-0" />
              <span>
                {product.inStock ? 'In stock' : 'Currently unavailable'} · {product.unit} · {shop.deliveryTime}
              </span>
            </p>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
              <strong className="font-display text-xl font-extrabold text-[var(--forest)] tabular-nums">
                ₹{product.price}
              </strong>
              {isDisabled ? (
                <button
                  type="button"
                  disabled
                  className="min-h-[44px] px-4 rounded-[8px] bg-[var(--muted)] text-[var(--muted-foreground)] text-xs font-semibold cursor-not-allowed"
                >
                  Out of Stock
                </button>
              ) : quantity === 0 ? (
                <button
                  type="button"
                  onClick={() => addItem(product, shop)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-5 rounded-[8px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  <span>Add to Cart</span>
                  <Plus className="w-4 h-4" />
                </button>
              ) : (
                <div className="inline-flex items-center border border-[var(--primary)] bg-[var(--secondary)] text-[var(--primary)] rounded-[8px] h-[44px]">
                  <button
                    type="button"
                    onClick={() => decreaseQty(product.id)}
                    aria-label={`Decrease quantity of ${product.name}`}
                    className="w-11 h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white rounded-l-[7px] cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-9 text-center text-sm font-bold tabular-nums text-[var(--forest)]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => increaseQty(product.id)}
                    aria-label={`Increase quantity of ${product.name}`}
                    className="w-11 h-full flex items-center justify-center hover:bg-[var(--primary)] hover:text-white rounded-r-[7px] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
