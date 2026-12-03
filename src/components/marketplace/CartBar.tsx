import React from 'react';
import { ChevronRight, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';

interface CartBarProps {
  firestoreCount?: number;
  firestoreTotal?: number;
  onOpenFirestoreCart?: () => void;
}

export const CartBar: React.FC<CartBarProps> = ({
  firestoreCount = 0,
  firestoreTotal = 0,
  onOpenFirestoreCart,
}) => {
  const { totalItems: localItems, subtotal: localSubtotal, openCart } = useCart();

  const useFirestore = firestoreCount > 0 && Boolean(onOpenFirestoreCart);
  const displayCount = useFirestore ? firestoreCount : localItems;
  const displaySubtotal = useFirestore ? firestoreTotal : localSubtotal;
  const handleClick = useFirestore && onOpenFirestoreCart ? onOpenFirestoreCart : openCart;

  if (displayCount === 0) return null;

  return (
    <div className="fixed bottom-[68px] inset-x-3 md:inset-x-auto md:bottom-6 md:left-6 z-30 pointer-events-none">
      <button
        type="button"
        onClick={handleClick}
        className="pointer-events-auto w-full md:w-auto md:min-w-[300px] min-h-[50px] px-4 py-2.5 rounded-[12px] bg-[var(--primary)] hover:bg-[var(--forest)] text-white mm-float-shadow flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[8px] bg-white/15 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-4 h-4 text-[var(--sunshine)]" />
          </span>
          <div className="text-left min-w-0">
            <span className="block text-[13px] font-bold tracking-tight truncate tabular-nums">
              {displayCount} {displayCount === 1 ? 'item' : 'items'} · ₹
              {Math.round(displaySubtotal)}
            </span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[var(--sunshine)] shrink-0">
          View Cart
          <ChevronRight className="w-4 h-4" />
        </span>
      </button>
    </div>
  );
};
