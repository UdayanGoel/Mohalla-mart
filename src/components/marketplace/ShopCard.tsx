import React, { useState } from 'react';
import { ArrowUpRight, Clock, MapPin, Star, Store } from 'lucide-react';
import type { LocalShop } from '../../data/shops';

interface ShopCardProps {
  shop: LocalShop;
  productCount: number;
  matchedProductHint?: string | null;
  onSelect: (shop: LocalShop) => void;
}

export const ShopCard: React.FC<ShopCardProps> = ({
  shop,
  productCount,
  matchedProductHint,
  onSelect,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onSelect(shop)}
      className="group w-full text-left bg-[var(--card)] rounded-[8px] border border-[var(--border)] hover:border-[var(--primary)] mm-card-shadow transition-all duration-200 hover:-translate-y-0.5 overflow-hidden flex flex-col cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
    >
      {/* Cover Image */}
      <div className="relative w-full h-[175px] sm:h-[155px] bg-[var(--secondary)] overflow-hidden">
        {!imgFailed ? (
          <img
            src={shop.coverImage}
            alt={`${shop.name} storefront`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03] ${
              !shop.isOpen ? 'grayscale-[45%] opacity-90' : ''
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[var(--mint)] text-[var(--forest)]">
            <Store className="w-8 h-8 opacity-75" />
            <span className="text-xs font-semibold">{shop.category}</span>
          </div>
        )}

        {/* Status + Rating Overlay */}
        <div className="absolute top-2.5 left-2.5">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] text-[10px] font-semibold tracking-wide shadow-xs ${
              shop.isOpen
                ? 'bg-[var(--primary)] text-white'
                : 'bg-[var(--forest)]/90 text-white/90'
            }`}
          >
            {shop.isOpen ? 'Open now' : 'Closed'}
          </span>
        </div>

        <div className="absolute bottom-2.5 right-2.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-white/95 text-[var(--forest)] text-[11px] font-bold shadow-xs tabular-nums">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            {shop.rating.toFixed(1)}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-[15px] font-bold text-[var(--forest)] leading-snug group-hover:text-[var(--primary)] transition-colors">
              {shop.name}
            </h3>
            <ArrowUpRight className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>

          <p className="text-[11px] text-[var(--muted-foreground)] mt-1 font-medium">
            {shop.category} · {shop.shortDescription}
          </p>

          {matchedProductHint && (
            <p className="text-[11px] font-semibold text-[var(--primary)] bg-[var(--secondary)] border border-[var(--border)] rounded-[6px] px-2.5 py-1.5 mt-2">
              {matchedProductHint}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--border)]/70 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-medium text-[var(--primary)]">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 shrink-0" />
            <span className="truncate">{shop.area}</span>
          </span>
          <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {shop.deliveryTime}
            </span>
            <span className="text-[var(--muted-foreground)]">· {productCount} items</span>
          </span>
        </div>
      </div>
    </button>
  );
};
