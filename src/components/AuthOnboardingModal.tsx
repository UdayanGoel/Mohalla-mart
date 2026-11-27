import React, { useEffect, useState } from 'react';
import {
  X,
  ShoppingBag,
  Store,
  Truck,
  Check,
  Lock,
  LogOut,
  Loader2,
} from 'lucide-react';
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { type User } from 'firebase/auth';
import {
  db,
  handleFirestoreError,
  logoutUser,
  makeId,
  OperationType,
  signInWithGoogle,
} from '../lib/firebase';
import { DEFAULT_CENTER, GENERATED_ASSETS } from '../lib/geo';
import {
  FIELD_LIMITS,
  MARKET_CATEGORIES,
  type UserPrivateInfo,
  type UserProfile,
  type UserRole,
} from '../types/marketplace';
import { LocationPicker } from './MapsView';

interface AuthOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  initialRole?: UserRole;
  initialMode?: 'login' | 'register';
  onSelectIntendedRole?: (role: UserRole) => void;
  onSaved: (role: UserRole) => void;
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  title: string;
  desc: string;
  registerHint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'customer',
    title: 'Customer',
    desc: 'Discover local shops, order groceries & track deliveries.',
    registerHint: 'Browse nearby vendors, use AI shopping tools & place orders.',
    icon: ShoppingBag,
  },
  {
    role: 'vendor',
    title: 'Vendor',
    desc: 'Open your shop profile, manage inventory & fulfill orders.',
    registerHint: 'Launch your neighbourhood storefront, upload products & manage orders.',
    icon: Store,
  },
  {
    role: 'delivery',
    title: 'Delivery Partner',
    desc: 'Accept neighbourhood delivery tasks & track earnings.',
    registerHint: 'Receive pickup & dropoff routes from nearby shops and earn per trip.',
    icon: Truck,
  },
];

const VEHICLE_OPTIONS = ['Bike / Scooter', 'Bicycle', 'EV / Van', 'On Foot'];

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  profile,
  privateInfo,
  initialRole = 'customer',
  initialMode = 'login',
  onSelectIntendedRole,
  onSaved,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<UserRole>(profile?.role || initialRole);
  const [displayName, setDisplayName] = useState<string>(
    profile?.displayName || firebaseUser?.displayName || ''
  );
  const [phone, setPhone] = useState<string>(privateInfo?.phone || '');
  const [neighborhood, setNeighborhood] = useState<string>(
    profile?.neighborhood || DEFAULT_CENTER.neighborhood
  );
  const [address, setAddress] = useState<string>(
    privateInfo?.savedAddress || 'Block B, Central Market Road'
  );
  const [lat, setLat] = useState<number>(profile?.lat ?? DEFAULT_CENTER.lat);
  const [lng, setLng] = useState<number>(profile?.lng ?? DEFAULT_CENTER.lng);

  // Vendor registration fields (new vendor onboarding)
  const [shopName, setShopName] = useState<string>('');
  const [shopCategory, setShopCategory] = useState<string>(MARKET_CATEGORIES[0]);

  // Delivery partner registration fields
  const [vehicleType, setVehicleType] = useState<string>(
    profile?.vehicleType || VEHICLE_OPTIONS[0]
  );
  const [isAvailableForDelivery, setIsAvailableForDelivery] = useState<boolean>(
    profile?.isAvailableForDelivery ?? true
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setAuthMode(initialMode);
    setRole(profile?.role || initialRole);
    setDisplayName(profile?.displayName || firebaseUser?.displayName || '');
    setNeighborhood(profile?.neighborhood || DEFAULT_CENTER.neighborhood);
    setLat(profile?.lat ?? DEFAULT_CENTER.lat);
    setLng(profile?.lng ?? DEFAULT_CENTER.lng);
    setVehicleType(profile?.vehicleType || VEHICLE_OPTIONS[0]);
    setIsAvailableForDelivery(profile?.isAvailableForDelivery ?? true);
    setError(null);
  }, [isOpen, initialMode, initialRole, profile, firebaseUser]);

  useEffect(() => {
    if (!isOpen || !privateInfo) return;
    setPhone((prev) => (prev === '' && privateInfo.phone ? privateInfo.phone : prev));
    setAddress((prev) =>
      prev === 'Block B, Central Market Road' && privateInfo.savedAddress
        ? privateInfo.savedAddress
        : prev
    );
  }, [isOpen, privateInfo]);

  if (!isOpen) return null;

  const activeRoleOption =
    ROLE_OPTIONS.find((o) => o.role === role) || ROLE_OPTIONS[0];

  const handleSelectPortalRole = (nextRole: UserRole) => {
    setRole(nextRole);
    onSelectIntendedRole?.(nextRole);
    setError(null);
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    onSelectIntendedRole?.(role);
    try {
      const user = await signInWithGoogle();
      if (!displayName && user.displayName) {
        setDisplayName(user.displayName);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in popup was closed or blocked.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;

    const cleanName = displayName.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
    const cleanNeighborhood = (
      neighborhood.trim() || DEFAULT_CENTER.neighborhood
    ).slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX);
    const cleanAddress = (
      address.trim() || 'Block B, Central Market Road'
    ).slice(0, FIELD_LIMITS.ADDRESS_MAX);
    const cleanPhone = phone.trim().slice(0, 30);

    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!profile && role === 'vendor' && shopName.trim().length < 2) {
      setError('Please enter your storefront shop name (at least 2 characters).');
      return;
    }

    if (cleanAddress.length < 3) {
      setError('Please enter a valid address (at least 3 characters).');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (profile) {
        // Existing registered user: role is strictly immutable; update mutable fields only
        const updatePayload: Record<string, unknown> = {
          displayName: cleanName,
          neighborhood: cleanNeighborhood,
          lat,
          lng,
          isAvailableForDelivery:
            profile.role === 'delivery' ? isAvailableForDelivery : false,
          updatedAt: serverTimestamp(),
        };
        if (firebaseUser.photoURL) {
          updatePayload.photoURL = firebaseUser.photoURL.slice(0, 2000);
        }
        if (profile.role === 'delivery') {
          updatePayload.vehicleType = vehicleType.slice(0, 40);
        }

        await updateDoc(doc(db, 'users', firebaseUser.uid), updatePayload).catch(
          (err) =>
            handleFirestoreError(
              err,
              OperationType.UPDATE,
              `users/${firebaseUser.uid}`
            )
        );

        await setDoc(
          doc(db, 'users', firebaseUser.uid, 'private', 'contact'),
          {
            uid: firebaseUser.uid,
            email: (firebaseUser.email || '').slice(0, 200),
            phone: cleanPhone,
            savedAddress: cleanAddress,
            savedLat: lat,
            savedLng: lng,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        ).catch((err) =>
          handleFirestoreError(
            err,
            OperationType.WRITE,
            `users/${firebaseUser.uid}/private/contact`
          )
        );

        onSaved(profile.role);
        onClose();
        return;
      }

      // New user registration: create users/{uid} + users/{uid}/private/contact atomically
      const userPayload: Record<string, unknown> = {
        uid: firebaseUser.uid,
        displayName: cleanName,
        role,
        neighborhood: cleanNeighborhood,
        lat,
        lng,
        isAvailableForDelivery: role === 'delivery' ? isAvailableForDelivery : false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (firebaseUser.photoURL) {
        userPayload.photoURL = firebaseUser.photoURL.slice(0, 2000);
      }
      if (role === 'delivery') {
        userPayload.vehicleType = vehicleType.slice(0, 40);
      }

      const batch = writeBatch(db);
      batch.set(doc(db, 'users', firebaseUser.uid), userPayload);
      batch.set(doc(db, 'users', firebaseUser.uid, 'private', 'contact'), {
        uid: firebaseUser.uid,
        email: (firebaseUser.email || '').slice(0, 200),
        phone: cleanPhone,
        savedAddress: cleanAddress,
        savedLat: lat,
        savedLng: lng,
        updatedAt: serverTimestamp(),
      });

      await batch.commit().catch((err) =>
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `users/${firebaseUser.uid}`
        )
      );

      // If registering as a Vendor, create initial storefront immediately after user role exists
      if (role === 'vendor') {
        const vendorId = makeId('shop');
        await setDoc(doc(db, 'vendors', vendorId), {
          id: vendorId,
          ownerId: firebaseUser.uid,
          shopName: shopName.trim().slice(0, FIELD_LIMITS.SHOP_NAME_MAX),
          category: shopCategory,
          description:
            'Local neighbourhood storefront on Mohalla Mart offering fresh everyday essentials.',
          address: cleanAddress.slice(0, FIELD_LIMITS.ADDRESS_MAX),
          neighborhood: cleanNeighborhood.slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX),
          lat,
          lng,
          imageUrl: GENERATED_ASSETS.shopGreens,
          isOpen: true,
          deliveryRadiusKm: 10,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, `vendors/${vendorId}`)
        );
      }

      onSaved(role);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden my-auto pb-safe">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200">
          <div className="min-w-0 pr-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              {firebaseUser
                ? profile
                  ? `${activeRoleOption.title} Account Settings`
                  : `Complete ${activeRoleOption.title} Registration`
                : authMode === 'register'
                  ? `Register as ${activeRoleOption.title}`
                  : `${activeRoleOption.title} Login`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Firebase Authentication · Role-locked access to your dedicated dashboard
            </p>
          </div>
          {(!firebaseUser || profile) && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 rounded-xl cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {!firebaseUser ? (
            <div className="space-y-5">
              {/* Login / Register Toggle */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs font-bold text-slate-700">
                  1. Choose Portal &amp; Action
                </span>
                <div className="inline-flex p-1 bg-[#F7F9F8] border border-slate-200 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`px-3.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('register')}
                    className={`px-3.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Register New Account
                  </button>
                </div>
              </div>

              {/* Role Portal Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = role === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => handleSelectPortalRole(opt.role)}
                      className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0C831F] bg-emerald-50/70'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            active
                              ? 'bg-[#0C831F] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        {active && <Check className="w-4 h-4 text-[#0C831F]" />}
                      </div>
                      <div className="text-sm font-bold text-slate-900">
                        {opt.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 leading-snug">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 bg-[#F7F9F8] text-center space-y-4">
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    {authMode === 'register'
                      ? `Create your ${activeRoleOption.title} account`
                      : `Sign in to ${activeRoleOption.title} Dashboard`}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {activeRoleOption.registerHint} Each account is strictly locked to its registered role after sign-up.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleGoogleAuth()}
                  disabled={loading}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 min-h-[48px] text-sm font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {authMode === 'register'
                    ? `Register with Google as ${activeRoleOption.title}`
                    : `Sign In with Google (${activeRoleOption.title})`}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-5">
              {/* Role Selection (New user) OR Locked Role Display (Existing user) */}
              {profile ? (
                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#0C831F] text-white flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs text-[#0C831F] font-semibold">
                        Registered Account Role (Locked)
                      </div>
                      <div className="text-sm font-bold text-slate-900 capitalize">
                        {profile.role === 'delivery'
                          ? 'Delivery Partner'
                          : profile.role}{' '}
                        Dashboard Access Only
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void logoutUser();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-300 rounded-xl cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out to Switch
                  </button>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-bold text-slate-900 mb-2">
                    Registering Role (Permanent for this Google account)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {ROLE_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      const active = role === opt.role;
                      return (
                        <button
                          key={opt.role}
                          type="button"
                          onClick={() => handleSelectPortalRole(opt.role)}
                          className={`p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0C831F] bg-emerald-50/70'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <Icon
                              className={`w-4 h-4 ${
                                active ? 'text-[#0C831F]' : 'text-slate-600'
                              }`}
                            />
                            {active && (
                              <Check className="w-4 h-4 text-[#0C831F]" />
                            )}
                          </div>
                          <div className="text-sm font-bold text-slate-900">
                            {opt.title}
                          </div>
                          <div className="text-xs text-slate-600 mt-1 leading-snug">
                            {opt.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                  />
                </div>
              </div>

              {/* Vendor-specific initial storefront registration */}
              {!profile && role === 'vendor' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Shop / Business Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.SHOP_NAME_MAX}
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g. Sharma Fresh Grocers"
                      className="w-full px-3.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Storefront Category *
                    </label>
                    <select
                      value={shopCategory}
                      onChange={(e) => setShopCategory(e.target.value)}
                      className="w-full px-3.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                    >
                      {MARKET_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Delivery-specific registration fields */}
              {(profile?.role === 'delivery' || (!profile && role === 'delivery')) && (
                <div className="p-4 rounded-2xl bg-[#F7F9F8] border border-slate-200 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Delivery Vehicle Type
                    </label>
                    <select
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                      className="w-full sm:w-64 px-3.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                    >
                      {VEHICLE_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={isAvailableForDelivery}
                      onChange={(e) => setIsAvailableForDelivery(e.target.checked)}
                      className="w-4 h-4 accent-[#0C831F] rounded"
                    />
                    <span>Mark me as online &amp; available for delivery assignments</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Neighbourhood / Locality
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.NEIGHBORHOOD_MAX}
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="e.g. Indiranagar / Connaught Place"
                  className="w-full px-3.5 min-h-[44px] text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0C831F]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {role === 'vendor'
                    ? 'Shop Address & Map Pin *'
                    : 'Address & Map Pin *'}
                </label>
                <LocationPicker
                  address={address}
                  neighborhood={neighborhood}
                  lat={lat}
                  lng={lng}
                  onChange={(next) => {
                    setAddress(next.address);
                    if (next.neighborhood) setNeighborhood(next.neighborhood);
                    setLat(next.lat);
                    setLng(next.lng);
                  }}
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                {profile ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 min-h-[44px] text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void logoutUser()}
                    className="px-4 min-h-[44px] text-sm font-semibold text-slate-600 hover:text-red-700 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel &amp; Sign Out
                  </button>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 min-h-[44px] text-sm font-bold text-white bg-[#0C831F] hover:bg-emerald-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading
                    ? 'Saving...'
                    : profile
                      ? 'Save Account Changes'
                      : `Complete ${activeRoleOption.title} Registration`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
