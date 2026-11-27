import React from 'react';
import { Store } from 'lucide-react';

interface LogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export const MohallaMartLogo: React.FC<LogoProps> = ({
  size = 'md',
  showWordmark = true,
}) => {
  const markSize =
    size === 'sm'
      ? 'w-[34px] h-[34px] rounded-[9px] rounded-bl-[3px]'
      : 'w-[42px] h-[42px] rounded-[12px] rounded-bl-[3px]';
  const iconSize = size === 'sm' ? 'w-5 h-5' : 'w-[24px] h-[24px]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`${markSize} bg-[var(--primary)] text-white grid place-items-center -rotate-4 shadow-xs shrink-0`}
        aria-hidden="true"
      >
        <Store className={iconSize} strokeWidth={1.9} />
      </span>
      {showWordmark && (
        <span
          className={`font-display text-left text-[var(--forest)] leading-[1.02] tracking-tight ${
            size === 'sm' ? 'text-[17px] font-extrabold' : 'text-[20px] sm:text-[21px] font-extrabold'
          }`}
        >
          mohalla
          <span
            className={`block uppercase font-bold tracking-[3px] text-[var(--forest)] ${
              size === 'sm' ? 'text-[9px] mt-[3px]' : 'text-[11px] sm:text-[12px] mt-[4px]'
            }`}
          >
            MART
          </span>
        </span>
      )}
    </span>
  );
};
