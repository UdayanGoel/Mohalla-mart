import React from 'react';
import {
  Bell,
  BookOpen,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Package,
  User,
  UserCheck,
} from 'lucide-react';
import type { UserRole } from '../../types/marketplace';

export type CustomerMobileTab = 'discover' | 'categories' | 'orders' | 'account';

interface MobileBottomNavProps {
  role: UserRole;
  isSignedIn: boolean;
  activeTab: CustomerMobileTab;
  unreadNotifCount: number;
  onSelectCustomerTab: (tab: CustomerMobileTab) => void;
  onOpenAlerts: () => void;
  onOpenAccount: () => void;
  onOpenGuide: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  role,
  isSignedIn,
  activeTab,
  unreadNotifCount,
  onSelectCustomerTab,
  onOpenAlerts,
  onOpenAccount,
  onOpenGuide,
}) => {
  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[var(--border)] shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-safe"
    >
      {role === 'customer' ? (
        <div className="grid grid-cols-4 h-[58px]">
          <button
            type="button"
            onClick={() => onSelectCustomerTab('discover')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'discover'
                ? 'text-[var(--primary)] font-bold'
                : 'text-[var(--muted-foreground)] font-medium'
            }`}
          >
            {activeTab === 'discover' && (
              <span className="absolute top-0 inset-x-6 h-[2.5px] rounded-b-full bg-[var(--primary)]" />
            )}
            <Home className="w-[19px] h-[19px]" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectCustomerTab('categories')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'categories'
                ? 'text-[var(--primary)] font-bold'
                : 'text-[var(--muted-foreground)] font-medium'
            }`}
          >
            {activeTab === 'categories' && (
              <span className="absolute top-0 inset-x-6 h-[2.5px] rounded-b-full bg-[var(--primary)]" />
            )}
            <LayoutGrid className="w-[19px] h-[19px]" />
            <span>Categories</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectCustomerTab('orders')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'orders'
                ? 'text-[var(--primary)] font-bold'
                : 'text-[var(--muted-foreground)] font-medium'
            }`}
          >
            {activeTab === 'orders' && (
              <span className="absolute top-0 inset-x-6 h-[2.5px] rounded-b-full bg-[var(--primary)]" />
            )}
            <Package className="w-[19px] h-[19px]" />
            <span>Orders</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectCustomerTab('account')}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] cursor-pointer transition-colors ${
              activeTab === 'account'
                ? 'text-[var(--primary)] font-bold'
                : 'text-[var(--muted-foreground)] font-medium'
            }`}
          >
            {activeTab === 'account' && (
              <span className="absolute top-0 inset-x-6 h-[2.5px] rounded-b-full bg-[var(--primary)]" />
            )}
            {isSignedIn ? (
              <UserCheck className="w-[19px] h-[19px]" />
            ) : (
              <User className="w-[19px] h-[19px]" />
            )}
            <span>Account</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-4 h-[58px]">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold text-[var(--primary)] cursor-pointer"
          >
            <span className="absolute top-0 inset-x-6 h-[2.5px] rounded-b-full bg-[var(--primary)]" />
            <LayoutDashboard className="w-[19px] h-[19px]" />
            <span>Workspace</span>
          </button>

          <button
            type="button"
            onClick={onOpenAlerts}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--muted-foreground)] cursor-pointer tabular-nums"
          >
            <span className="relative inline-flex">
              <Bell className="w-[19px] h-[19px]" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--primary)] text-white text-[9px] font-bold flex items-center justify-center leading-none">
                  {unreadNotifCount}
                </span>
              )}
            </span>
            <span>Alerts</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--muted-foreground)] cursor-pointer"
          >
            <UserCheck className="w-[19px] h-[19px]" />
            <span>Account</span>
          </button>

          <button
            type="button"
            onClick={onOpenGuide}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[var(--muted-foreground)] cursor-pointer"
          >
            <BookOpen className="w-[19px] h-[19px]" />
            <span>Guide</span>
          </button>
        </div>
      )}
    </nav>
  );
};
