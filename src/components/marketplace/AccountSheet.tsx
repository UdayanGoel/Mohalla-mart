import React from 'react';
import {
  Bell,
  BookOpen,
  ChevronRight,
  LogIn,
  LogOut,
  MapPin,
  Package,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  User as UserIcon,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { UserPrivateInfo, UserProfile, UserRole } from '../../types/marketplace';
import { roleLabel } from '../../lib/roleAccess';

interface AccountSheetProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  unreadNotifCount: number;
  isAdminUser?: boolean;
  onEditProfile: () => void;
  onOpenRoleAuth: (role: UserRole, mode: 'login' | 'register') => void;
  onOpenAlerts: () => void;
  onOpenAiAssistant: () => void;
  onOpenGuide: () => void;
  onOpenAdminCatalogue?: () => void;
  onLogout: () => Promise<void> | void;
}

export const AccountSheet: React.FC<AccountSheetProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  profile,
  privateInfo,
  unreadNotifCount,
  isAdminUser = false,
  onEditProfile,
  onOpenRoleAuth,
  onOpenAlerts,
  onOpenAiAssistant,
  onOpenGuide,
  onOpenAdminCatalogue,
  onLogout,
}) => {
  if (!isOpen) return null;

  const displayName =
    profile?.displayName ||
    firebaseUser?.displayName ||
    firebaseUser?.phoneNumber ||
    'Guest Shopper';

  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'MM';

  const activeRole: UserRole = profile?.role || 'customer';

  return (
    <div
      className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close account sheet"
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full md:max-w-md bg-white border border-[var(--border)] rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col pb-safe">
        <div className="md:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--border)]" />
        </div>

        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display text-base font-bold text-[var(--forest)]">
            {firebaseUser ? 'Your Account' : 'Welcome to Mohalla Mart'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--forest)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {firebaseUser ? (
            <>
              {/* Profile Summary Card */}
              <div className="p-4 rounded-2xl bg-[var(--secondary)] border border-[var(--border)] flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[var(--primary)] text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-display text-base font-bold text-[var(--forest)] truncate">
                    {displayName}
                  </div>
                  <div className="text-xs text-[var(--primary)] font-semibold flex items-center gap-1.5 mt-0.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>{roleLabel(activeRole)} Account</span>
                  </div>
                  {(profile?.neighborhood || privateInfo?.phone || firebaseUser.email) && (
                    <div className="text-[11px] text-[var(--muted-foreground)] truncate mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0 text-[var(--primary)]" />
                      <span className="truncate">
                        {profile?.neighborhood ||
                          privateInfo?.phone ||
                          firebaseUser.email}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Primary Account Actions */}
              <div className="rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)] bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditProfile();
                  }}
                  className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] transition-colors text-left cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
                      <Settings className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[var(--forest)]">
                        Profile &amp; Saved Address
                      </span>
                      <span className="block text-[11px] text-[var(--muted-foreground)] truncate">
                        Update name, phone &amp; neighbourhood location
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAlerts();
                  }}
                  className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] transition-colors text-left cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--muted)] text-[var(--forest)] flex items-center justify-center shrink-0">
                      <Bell className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[var(--forest)]">
                        Notifications &amp; Order Alerts
                      </span>
                      <span className="block text-[11px] text-[var(--muted-foreground)] tabular-nums">
                        {unreadNotifCount > 0
                          ? `${unreadNotifCount} unread alerts`
                          : 'All caught up'}
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                </button>

                {activeRole === 'customer' && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAiAssistant();
                    }}
                    className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] transition-colors text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--forest)] flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--forest)]">
                          Mohalla Shopping Assistant
                        </span>
                        <span className="block text-[11px] text-[var(--muted-foreground)]">
                          Ask for meal ideas or basket suggestions
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGuide();
                  }}
                  className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] transition-colors text-left cursor-pointer"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[var(--muted)] text-[var(--forest)] flex items-center justify-center shrink-0">
                      <BookOpen className="w-4 h-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[var(--forest)]">
                        Setup &amp; Role Guide
                      </span>
                      <span className="block text-[11px] text-[var(--muted-foreground)]">
                        Customer, Vendor &amp; Delivery testing steps
                      </span>
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                </button>

                {isAdminUser && onOpenAdminCatalogue && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminCatalogue();
                    }}
                    className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] transition-colors text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--forest)]">
                          Master Catalogue (Admin)
                        </span>
                        <span className="block text-[11px] text-[var(--muted-foreground)]">
                          Add, edit, or deactivate central catalogue items
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  void onLogout();
                }}
                className="w-full min-h-[48px] px-4 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div className="p-4 rounded-2xl bg-[var(--secondary)] border border-[var(--border)] space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[var(--primary)] text-white flex items-center justify-center shrink-0">
                    <UserIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-bold text-[var(--forest)]">
                      Sign in or create an account
                    </h3>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      Order fresh groceries, track riders, and save addresses.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRoleAuth('customer', 'login');
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Customer Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRoleAuth('customer', 'register');
                    }}
                    className="min-h-[44px] px-3 rounded-xl bg-white border border-[var(--border)] hover:border-[var(--primary)] text-[var(--forest)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Sign Up</span>
                  </button>
                </div>
              </div>

              {/* Partner Portals */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[var(--muted-foreground)] px-1">
                  Partner &amp; Delivery Portals
                </div>
                <div className="rounded-2xl border border-[var(--border)] divide-y divide-[var(--border)] bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRoleAuth('vendor', 'register');
                    }}
                    className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[var(--secondary)] text-[var(--primary)] flex items-center justify-center shrink-0">
                        <Store className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--forest)]">
                          Vendor Sign Up / Portal
                        </span>
                        <span className="block text-[11px] text-[var(--muted-foreground)]">
                          Sell from your neighbourhood shop
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRoleAuth('delivery', 'login');
                    }}
                    className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[var(--muted)] text-[var(--forest)] flex items-center justify-center shrink-0">
                        <Truck className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--forest)]">
                          Delivery Partner Portal
                        </span>
                        <span className="block text-[11px] text-[var(--muted-foreground)]">
                          Manage pickups &amp; neighbourhood routes
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAiAssistant();
                    }}
                    className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[var(--accent)] text-[var(--forest)] flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--forest)]">
                          AI Shopping Assistant
                        </span>
                        <span className="block text-[11px] text-[var(--muted-foreground)]">
                          Ask what to cook or buy nearby
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGuide();
                    }}
                    className="w-full px-4 min-h-[52px] flex items-center justify-between gap-3 hover:bg-[var(--muted)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-[var(--muted)] text-[var(--forest)] flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--forest)]">
                          Setup &amp; Role Testing Guide
                        </span>
                        <span className="block text-[11px] text-[var(--muted-foreground)]">
                          Explore how roles &amp; checkout work
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
