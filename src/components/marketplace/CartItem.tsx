import React, { useState } from 'react';
import { Minus, Package, Plus, Trash2 } from 'lucide-react';
import { useCart, type LocalCartEntry } from '../../context/CartContext';

interface CartItemProps {
  entry: LocalCartEntry;
}

export const CartItem: React.FC<CartItemProps> = ({ entry }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const { increaseQty, decreaseQty, removeItem } = useCart();
  const { product, quantity } = entry;
  const lineTotal = product.price * quantity;

  return (
    <div className="flex items-start gap-3 py-3 border-b border-[var(--border)] last:border-b-0">
      {/* Thumbnail */}
      <div className="w-14 h-14 rounded-[8px] bg-[var(--muted)] overflow-hidden shrink-0 border border-[var(--border)]">
        {!imgFailed ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[var(--secondary)] text-[var(--primary)]">
            <Package className="w-5 h-5" />
          </div>
        )}
      </div>

      {/* Info + Price */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-display text-sm font-bold text-[var(--forest)] leading-snug line-clamp-2">
            {product.name}
          </h4>
          <button
            type="button"
            onClick={() => removeItem(product.id)}
            aria-label={`Remove ${product.name} from cart`}
            className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center text-[var(--muted-foreground)] hover:text-red-600 rounded-[8px] transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[var(--muted-foreground)] tabular-nums">
            <span>{product.unit}</span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span className="font-mono font-semibold text-[var(--foreground)]">
              ₹{product.price} × {quantity}
            </span>
          </div>

          <div className="font-mono text-sm font-extrabold text-[var(--forest)] tabular-nums">
            ₹{lineTotal}
          </div>
        </div>

        {/* Quantity Stepper */}
        <div className="pt-1 flex items-center">
          <div className="inline-flex items-center rounded-[8px] border border-[var(--primary)]/30 bg-[var(--secondary)] overflow-hidden">
            <button
              type="button"
              onClick={() => decreaseQty(product.id)}
              aria-label={`Decrease quantity of ${product.name}`}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--primary)] hover:bg-[var(--mint)] transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-mono text-xs sm:text-sm font-extrabold text-[var(--forest)] px-3 tabular-nums select-none">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => increaseQty(product.id)}
              aria-label={`Increase quantity of ${product.name}`}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--primary)] hover:bg-[var(--mint)] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
