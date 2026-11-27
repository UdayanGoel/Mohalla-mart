import React from 'react';
import { ChevronRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';

export const CartBar: React.FC = () => {
  const { totalItems, subtotal, openCart } = useCart();

  if (totalItems === 0) return null;

  return (
    <div className="fixed bottom-[76px] inset-x-3 md:inset-x-auto md:bottom-6 md:left-6 z-30 pointer-events-none">
      <button
        type="button"
        onClick={openCart}
        className="pointer-events-auto w-full md:w-auto md:min-w-[300px] min-h-[50px] px-4 py-2.5 rounded-[10px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white mm-float-shadow flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[6px] bg-white/15 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-[var(--sunshine)]" />
          </span>
          <span className="text-sm font-bold tracking-tight truncate tabular-nums">
            {totalItems} {totalItems === 1 ? 'item' : 'items'} | ₹{subtotal}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[var(--sunshine)] shrink-0">
          View Cart
          <ChevronRight className="w-4 h-4" />
        </span>
      </button>
    </div>
  );
};
