import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ShoppingBag,
  Store,
  Truck,
  Check,
  Lock,
  LogOut,
  Loader2,
  Phone,
  ShieldCheck,
  RotateCcw,
  ExternalLink,
  MapPin,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  type ConfirmationResult,
  type RecaptchaVerifier,
  type User,
} from 'firebase/auth';
import {
  createPhoneRecaptcha,
  getFirebaseConsoleAuthUrl,
  isValidE164Phone,
  logoutUser,
  normalizePhoneE164,
  sendPhoneOtp,
  signInWithGoogle,
  verifyPhoneOtp,
} from '../lib/firebase';
import { DEFAULT_CENTER } from '../lib/geo';
import {
  formatRegistrationError,
  registerCustomerAccount,
  registerDeliveryPartnerAccount,
  registerVendorAccount,
  updateExistingAccountProfile,
} from '../lib/registration';
import { getPendingPortalRole, savePendingPortalRole } from '../lib/roleAccess';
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
  initialRole?: UserRole | null;
  initialMode?: 'login' | 'register';
  onSelectIntendedRole?: (role: UserRole) => void;
  onRegistrationPending?: (pending: boolean) => void;
  onLogout?: () => Promise<void> | void;
  onSaved: (savedProfile: UserProfile) => void;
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
    registerHint:
      'Browse nearby vendors, use AI shopping tools & place orders.',
    icon: ShoppingBag,
  },
  {
    role: 'vendor',
    title: 'Vendor',
    desc: 'Open your shop profile, manage inventory & fulfill orders.',
    registerHint:
      'Launch your neighbourhood storefront, list products & manage orders.',
    icon: Store,
  },
  {
    role: 'delivery',
    title: 'Delivery Partner',
    desc: 'Accept neighbourhood delivery tasks & track earnings.',
    registerHint:
      'Receive pickup & dropoff routes from nearby shops and earn per trip.',
    icon: Truck,
  },
];

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
];

const VEHICLE_OPTIONS = ['Bike / Scooter', 'Bicycle', 'EV / Van', 'On Foot'];

function parseFirebasePhoneError(err: unknown): {
  message: string;
  needsConsoleEnable: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code || '';

  if (
    code === 'auth/operation-not-allowed' ||
    raw.includes('operation-not-allowed')
  ) {
    return {
      message:
        'Phone Number sign-in is not enabled in Firebase Console yet. Enable the Phone provider under Authentication -> Sign-in method.',
      needsConsoleEnable: true,
    };
  }
  if (
    code === 'auth/unauthorized-domain' ||
    raw.includes('unauthorized-domain')
  ) {
    return {
      message:
        'This domain is not authorized for Firebase Phone Auth. Add the current app domain under Authentication -> Settings -> Authorized domains in Firebase Console.',
      needsConsoleEnable: true,
    };
  }
  if (
    code === 'auth/invalid-phone-number' ||
    raw.includes('invalid-phone-number')
  ) {
    return {
      message:
        'Please enter a valid mobile number (e.g. 10-digit number or +91 98765 43210).',
      needsConsoleEnable: false,
    };
  }
  if (
    code === 'auth/invalid-verification-code' ||
    raw.includes('invalid-verification-code')
  ) {
    return {
      message: 'Incorrect 6-digit OTP. Please check the code and try again.',
      needsConsoleEnable: false,
    };
  }
  if (code === 'auth/code-expired' || raw.includes('code-expired')) {
    return {
      message: 'This OTP has expired. Tap Resend OTP to get a new code.',
      needsConsoleEnable: false,
    };
  }
  if (
    code === 'auth/too-many-requests' ||
    raw.includes('too-many-requests')
  ) {
    return {
      message:
        'Too many verification attempts right now. Please wait a bit before requesting another OTP.',
      needsConsoleEnable: false,
    };
  }
  if (
    code === 'auth/captcha-check-failed' ||
    raw.includes('captcha-check-failed')
  ) {
    return {
      message:
        'reCAPTCHA verification could not complete. Refresh or try again in a moment.',
      needsConsoleEnable: true,
    };
  }
  if (code === 'auth/quota-exceeded' || raw.includes('quota-exceeded')) {
    return {
      message:
        'SMS OTP quota exceeded for this project. Use Firebase test phone numbers in Console or continue with Google.',
      needsConsoleEnable: true,
    };
  }
  return {
    message: raw || 'Could not verify phone number. Please try again.',
    needsConsoleEnable: false,
  };
}

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  profile,
  privateInfo,
  initialRole = null,
  initialMode = 'login',
  onSelectIntendedRole,
  onRegistrationPending,
  onLogout,
  onSaved,
}) => {
  const resolvePreferredNewRole = (incomingRole?: UserRole | null): UserRole =>
    incomingRole || getPendingPortalRole() || 'customer';

  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<UserRole>(() =>
    profile?.role ? profile.role : resolvePreferredNewRole(initialRole)
  );
  const [displayName, setDisplayName] = useState<string>(
    profile?.name || profile?.displayName || firebaseUser?.displayName || ''
  );
  const [emailInput, setEmailInput] = useState<string>(
    profile?.email || privateInfo?.email || firebaseUser?.email || ''
  );
  const [phone, setPhone] = useState<string>(
    privateInfo?.phone || firebaseUser?.phoneNumber || ''
  );
  const [neighborhood, setNeighborhood] = useState<string>(
    profile?.neighborhood || DEFAULT_CENTER.neighborhood
  );
  const [address, setAddress] = useState<string>(
    privateInfo?.savedAddress || 'Block B, Central Market Road'
  );
  const [lat, setLat] = useState<number>(profile?.lat ?? DEFAULT_CENTER.lat);
  const [lng, setLng] = useState<number>(profile?.lng ?? DEFAULT_CENTER.lng);

  // Phone number OTP auth state
  const [countryCode, setCountryCode] = useState<string>('+91');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [otpCode, setOtpCode] = useState<string>('');
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const [sentPhoneE164, setSentPhoneE164] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [phoneConsoleHint, setPhoneConsoleHint] = useState<boolean>(false);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  // Vendor registration fields (new vendor onboarding)
  const [shopName, setShopName] = useState<string>('');
  const [shopCategory, setShopCategory] = useState<string>(
    MARKET_CATEGORIES[0]
  );

  // Delivery partner registration fields
  const [vehicleType, setVehicleType] = useState<string>(
    profile?.vehicleType || VEHICLE_OPTIONS[0]
  );
  const [isAvailableForDelivery, setIsAvailableForDelivery] = useState<boolean>(
    profile?.isAvailableForDelivery ?? true
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const wasOpenRef = useRef(false);
  const prevInitialRoleRef = useRef<UserRole | null>(initialRole);

  const clearRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore already-cleared widget
      }
      recaptchaVerifierRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      clearRecaptcha();
      return;
    }

    const justOpened = !wasOpenRef.current;
    const parentChangedRole = prevInitialRoleRef.current !== initialRole;
    wasOpenRef.current = true;
    prevInitialRoleRef.current = initialRole;

    if (profile?.role) {
      // Existing user: always lock modal role to Firestore's registered role
      setRole(profile.role);
    } else if (justOpened) {
      setRole(resolvePreferredNewRole(initialRole));
      setAuthMode(initialMode);
    } else if (parentChangedRole && initialRole) {
      // Parent explicitly changed portal role (e.g. clicking a role card):
      // update the role without resetting the user's current Login/Sign Up tab choice.
      setRole(initialRole);
    }

    if (justOpened) {
      setDisplayName(
        profile?.name || profile?.displayName || firebaseUser?.displayName || ''
      );
      setEmailInput(
        profile?.email || privateInfo?.email || firebaseUser?.email || ''
      );
      setPhone(privateInfo?.phone || firebaseUser?.phoneNumber || '');
      setNeighborhood(profile?.neighborhood || DEFAULT_CENTER.neighborhood);
      setLat(profile?.lat ?? DEFAULT_CENTER.lat);
      setLng(profile?.lng ?? DEFAULT_CENTER.lng);
      setVehicleType(profile?.vehicleType || VEHICLE_OPTIONS[0]);
      setIsAvailableForDelivery(profile?.isAvailableForDelivery ?? true);
      setConfirmationResult(null);
      setSentPhoneE164(null);
      setOtpCode('');
      setResendCooldown(0);
      setPhoneConsoleHint(false);
      setError(null);
    } else {
      setDisplayName((prev) =>
        prev ||
        profile?.name ||
        profile?.displayName ||
        firebaseUser?.displayName ||
        ''
      );
      setEmailInput((prev) =>
        prev ||
        profile?.email ||
        privateInfo?.email ||
        firebaseUser?.email ||
        ''
      );
      setPhone((prev) =>
        prev || privateInfo?.phone || firebaseUser?.phoneNumber || ''
      );
    }
  }, [
    isOpen,
    initialMode,
    initialRole,
    profile,
    firebaseUser,
    privateInfo?.email,
    privateInfo?.phone,
  ]);

  useEffect(() => {
    if (!isOpen || !privateInfo) return;
    setPhone((prev) =>
      prev === '' && privateInfo.phone
        ? privateInfo.phone
        : prev || firebaseUser?.phoneNumber || ''
    );
    setAddress((prev) =>
      prev === 'Block B, Central Market Road' && privateInfo.savedAddress
        ? privateInfo.savedAddress
        : prev
    );
  }, [isOpen, privateInfo, firebaseUser?.phoneNumber]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  if (!isOpen) return null;

  const activeRoleOption =
    ROLE_OPTIONS.find((o) => o.role === role) || ROLE_OPTIONS[0];

  const handleSelectPortalRole = (nextRole: UserRole) => {
    setRole(nextRole);
    savePendingPortalRole(nextRole);
    onSelectIntendedRole?.(nextRole);
    setError(null);
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const formatted = normalizePhoneE164(phoneInput, countryCode);
    if (!isValidE164Phone(formatted)) {
      setError(
        'Enter a valid phone number (e.g. 9876543210 or +91 98765 43210).'
      );
      return;
    }

    setLoading(true);
    setError(null);
    setPhoneConsoleHint(false);
    savePendingPortalRole(role);
    onSelectIntendedRole?.(role);

    try {
      clearRecaptcha();
      const container = recaptchaContainerRef.current;
      if (!container) {
        throw new Error('Verification widget failed to initialize.');
      }
      const verifier = createPhoneRecaptcha(container, 'invisible');
      recaptchaVerifierRef.current = verifier;
      const result = await sendPhoneOtp(formatted, verifier);
      setConfirmationResult(result);
      setSentPhoneE164(formatted);
      setOtpCode('');
      setResendCooldown(30);
    } catch (err) {
      clearRecaptcha();
      const parsed = parseFirebasePhoneError(err);
      setError(parsed.message);
      setPhoneConsoleHint(parsed.needsConsoleEnable);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;

    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setError('Please enter the 6-digit OTP sent to your mobile number.');
      return;
    }

    setLoading(true);
    setError(null);
    savePendingPortalRole(role);
    onSelectIntendedRole?.(role);

    try {
      const user = await verifyPhoneOtp(confirmationResult, cleanCode);
      if (user.phoneNumber) {
        setPhone(user.phoneNumber);
      }
      clearRecaptcha();
      setConfirmationResult(null);
    } catch (err) {
      const parsed = parseFirebasePhoneError(err);
      setError(parsed.message);
      setPhoneConsoleHint(parsed.needsConsoleEnable);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    setPhoneConsoleHint(false);
    savePendingPortalRole(role);
    onSelectIntendedRole?.(role);
    try {
      const user = await signInWithGoogle();
      if (!displayName && user.displayName) {
        setDisplayName(user.displayName);
      }
      if (!emailInput && user.email) {
        setEmailInput(user.email);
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

  const handleVendorRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || profile || role !== 'vendor') return;

    setLoading(true);
    setError(null);
    onRegistrationPending?.(true);

    try {
      const savedProfile = await registerVendorAccount({
        firebaseUser,
        name: displayName,
        email: emailInput,
        phone,
        neighborhood,
        address,
        lat,
        lng,
        shopName,
        shopCategory,
      });
      if (savedProfile.role !== 'vendor') {
        throw new Error(
          `Vendor registration expected role "vendor" in Firestore, but saved "${savedProfile.role}".`
        );
      }
      onSaved(savedProfile);
      onClose();
    } catch (err) {
      setError(formatRegistrationError(err));
    } finally {
      onRegistrationPending?.(false);
      setLoading(false);
    }
  };

  const handleDeliveryRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || profile || role !== 'delivery') return;

    setLoading(true);
    setError(null);
    onRegistrationPending?.(true);

    try {
      const savedProfile = await registerDeliveryPartnerAccount({
        firebaseUser,
        name: displayName,
        email: emailInput,
        phone,
        neighborhood,
        address,
        lat,
        lng,
        vehicleType,
        isAvailableForDelivery,
      });
      onSaved(savedProfile);
      onClose();
    } catch (err) {
      setError(formatRegistrationError(err));
    } finally {
      onRegistrationPending?.(false);
      setLoading(false);
    }
  };

  const handleCustomerRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || profile || role !== 'customer') return;

    setLoading(true);
    setError(null);
    onRegistrationPending?.(true);

    try {
      const savedProfile = await registerCustomerAccount({
        firebaseUser,
        name: displayName,
        email: emailInput,
        phone,
        neighborhood,
        address,
        lat,
        lng,
      });
      onSaved(savedProfile);
      onClose();
    } catch (err) {
      setError(formatRegistrationError(err));
    } finally {
      onRegistrationPending?.(false);
      setLoading(false);
    }
  };

  const handleUpdateExistingProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;

    setLoading(true);
    setError(null);

    try {
      const updatedProfile = await updateExistingAccountProfile(profile, {
        firebaseUser,
        name: displayName,
        email: emailInput,
        phone,
        neighborhood,
        address,
        lat,
        lng,
        vehicleType,
        isAvailableForDelivery,
      });
      onSaved(updatedProfile);
      onClose();
    } catch (err) {
      setError(formatRegistrationError(err));
    } finally {
      setLoading(false);
    }
  };

  const activeRegistrationSubmitHandler = profile
    ? handleUpdateExistingProfileSubmit
    : role === 'vendor'
      ? handleVendorRegistrationSubmit
      : role === 'delivery'
        ? handleDeliveryRegistrationSubmit
        : handleCustomerRegistrationSubmit;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-[var(--border)] rounded-t-3xl sm:rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col pb-safe">
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border)] shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="font-display text-base sm:text-lg font-bold text-[var(--forest)] truncate">
              {firebaseUser
                ? profile
                  ? `${activeRoleOption.title} Account Settings`
                  : `Complete ${activeRoleOption.title} Registration`
                : authMode === 'register'
                  ? `Sign up as ${activeRoleOption.title}`
                  : `${activeRoleOption.title} Login`}
            </h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Phone Number OTP or Google · Role-locked access to your workspace
            </p>
          </div>
          {(!firebaseUser || profile) && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--forest)] rounded-[10px] cursor-pointer shrink-0"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-4 sm:p-6 flex-1 overflow-y-auto">
          {error && (
            <div className="mb-4 p-3.5 rounded-[10px] bg-red-50 border border-red-200 text-xs text-red-700 space-y-2">
              <p>{error}</p>
              {phoneConsoleHint && (
                <div className="pt-1 border-t border-red-200/70 text-[11px] text-red-800 space-y-1">
                  <p className="font-semibold">
                    Quick Firebase Console setup for Phone Login:
                  </p>
                  <p>
                    1. Open{' '}
                    <a
                      href={getFirebaseConsoleAuthUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold inline-flex items-center gap-1"
                    >
                      Authentication &rarr; Sign-in method
                      <ExternalLink className="w-3 h-3" />
                    </a>{' '}
                    and enable <strong>Phone</strong>.
                  </p>
                  <p>
                    2. Under <strong>Authentication &rarr; Settings &rarr; Authorized domains</strong>, ensure{' '}
                    <span className="font-mono">{window.location.hostname}</span> is listed.
                  </p>
                </div>
              )}
            </div>
          )}

          {!firebaseUser ? (
            <div className="space-y-5">
              {/* Login / Register Toggle */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs font-bold text-[var(--forest)]">
                  1. Choose Portal &amp; Action
                </span>
                <div className="inline-flex p-1 bg-[var(--muted)] border border-[var(--border)] rounded-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setError(null);
                    }}
                    className={`px-3.5 min-h-[36px] text-xs font-semibold rounded-[7px] transition-colors cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-white text-[var(--forest)] shadow-2xs'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--forest)]'
                    }`}
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setError(null);
                    }}
                    className={`px-3.5 min-h-[36px] text-xs font-semibold rounded-[7px] transition-colors cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-white text-[var(--forest)] shadow-2xs'
                        : 'text-[var(--muted-foreground)] hover:text-[var(--forest)]'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              </div>

              {/* Role Portal Cards */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = role === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => handleSelectPortalRole(opt.role)}
                      className={`p-2 sm:p-3.5 rounded-[10px] border text-left transition-colors cursor-pointer flex flex-col justify-between min-w-0 ${
                        active
                          ? 'border-[var(--primary)] bg-[var(--secondary)]'
                          : 'border-[var(--border)] hover:border-[var(--primary)]/50 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1 sm:mb-2">
                        <span
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-[8px] flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[var(--primary)] text-white'
                              : 'bg-[var(--muted)] text-[var(--muted-foreground)]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </span>
                        {active && (
                          <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--primary)] shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] sm:text-sm font-bold text-[var(--forest)] leading-tight truncate">
                        <span className="sm:hidden">
                          {opt.role === 'delivery' ? 'Rider' : opt.title}
                        </span>
                        <span className="hidden sm:inline">{opt.title}</span>
                      </div>
                      <div className="hidden sm:block text-xs text-[var(--muted-foreground)] mt-1 leading-snug">
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Phone Number OTP Auth Card + Google Fallback */}
              <div className="p-3.5 sm:p-5 rounded-[12px] border border-[var(--border)] bg-[var(--muted)] space-y-4">
                <div className="space-y-1 text-center max-w-md mx-auto">
                  <h3 className="font-display text-base font-bold text-[var(--forest)]">
                    {authMode === 'register'
                      ? `Create your ${activeRoleOption.title} account`
                      : `Sign in to ${activeRoleOption.title} Dashboard`}
                  </h3>
                  <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                    {authMode === 'register'
                      ? `${activeRoleOption.registerHint} Each account stays locked to its registered role.`
                      : `Sign in to retrieve your registered role from Firestore and open your matching dashboard. New accounts will complete ${activeRoleOption.title} setup.`}
                  </p>
                </div>

                {!confirmationResult ? (
                  <form
                    onSubmit={(e) => void handleSendOtp(e)}
                    className="max-w-md mx-auto space-y-3"
                  >
                    <label
                      htmlFor="phone-auth-input"
                      className="block text-xs font-semibold text-[var(--forest)]"
                    >
                      {authMode === 'register'
                        ? 'Sign up with Mobile Number (OTP)'
                        : 'Login with Mobile Number (OTP)'}
                    </label>
                    <div className="flex items-stretch gap-2">
                      <select
                        aria-label="Country code"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-[82px] sm:w-auto px-2 sm:px-2.5 min-h-[44px] text-sm sm:text-xs font-semibold bg-white border border-[var(--border)] rounded-[8px] text-[var(--forest)] focus:outline-none focus:border-[var(--primary)] shrink-0"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex-1 min-w-0 relative">
                        <Phone className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="phone-auth-input"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel-national"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="98765 43210"
                          className="w-full pl-9 pr-3 min-h-[44px] text-base sm:text-sm bg-white border border-[var(--border)] rounded-[8px] text-[var(--forest)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--primary)] tabular-nums"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !phoneInput.trim()}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 min-h-[46px] text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {loading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Phone className="w-4 h-4" />
                      )}
                      <span>
                        {authMode === 'register'
                          ? `Send OTP to Sign Up as ${activeRoleOption.title}`
                          : 'Send OTP to Login'}
                      </span>
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => void handleVerifyOtp(e)}
                    className="max-w-md mx-auto space-y-3 bg-white p-4 rounded-[10px] border border-[var(--border)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--forest)]">
                        <ShieldCheck className="w-4 h-4 text-[var(--primary)] shrink-0" />
                        OTP sent to{' '}
                        <span className="font-mono">{sentPhoneE164}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          clearRecaptcha();
                          setConfirmationResult(null);
                          setOtpCode('');
                          setError(null);
                        }}
                        className="min-h-[36px] px-2 text-[var(--primary)] hover:underline font-semibold cursor-pointer"
                      >
                        Change
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="phone-otp-input"
                        className="block text-xs font-semibold text-[var(--forest)] mb-1.5"
                      >
                        Enter 6-digit verification code
                      </label>
                      <input
                        id="phone-otp-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) =>
                          setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="••••••"
                        className="w-full px-4 min-h-[48px] text-center font-mono text-lg font-bold tracking-[0.4em] bg-[var(--muted)] border border-[var(--border)] rounded-[8px] text-[var(--forest)] focus:outline-none focus:border-[var(--primary)] focus:bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <button
                        type="submit"
                        disabled={loading || otpCode.length !== 6}
                        className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 min-h-[44px] text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Verify OTP &amp; Continue</span>
                      </button>
                      <button
                        type="button"
                        disabled={loading || resendCooldown > 0}
                        onClick={() => void handleSendOtp()}
                        className="px-3.5 min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--forest)] bg-[var(--muted)] hover:bg-[var(--secondary)] border border-[var(--border)] rounded-[8px] cursor-pointer disabled:opacity-50 shrink-0 tabular-nums"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {resendCooldown > 0 ? `${resendCooldown}s` : 'Resend'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Invisible reCAPTCHA mount node */}
                <div ref={recaptchaContainerRef} />

                <div className="max-w-md mx-auto flex items-center gap-3">
                  <div className="h-px flex-1 bg-[var(--border)]" />
                  <span className="text-[11px] font-medium text-[var(--muted-foreground)] uppercase tracking-wider">
                    or
                  </span>
                  <div className="h-px flex-1 bg-[var(--border)]" />
                </div>

                <div className="max-w-md mx-auto">
                  <button
                    type="button"
                    onClick={() => void handleGoogleAuth()}
                    disabled={loading}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-5 min-h-[44px] text-xs sm:text-sm font-semibold text-[var(--forest)] bg-white hover:bg-[var(--accent)] border border-[var(--border)] rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        className="w-4 h-4 shrink-0"
                        aria-hidden="true"
                      >
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                    )}
                    <span>
                      {authMode === 'register'
                        ? `Sign up with Google as ${activeRoleOption.title}`
                        : `Continue with Google (${activeRoleOption.title})`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={activeRegistrationSubmitHandler} className="space-y-5">
              {/* Role Selection (New user) OR Locked Role Display (Existing user) */}
              {profile ? (
                <div className="space-y-3">
                  {initialRole && initialRole !== profile.role && (
                    <div className="p-3.5 rounded-[10px] border border-amber-200 bg-amber-50 text-xs text-amber-900 leading-relaxed">
                      You are currently signed in as a{' '}
                      <strong className="capitalize">
                        {profile.role === 'delivery'
                          ? 'Delivery Partner'
                          : profile.role}
                      </strong>
                      . Existing accounts keep their registered role and are never automatically changed to{' '}
                      <strong>
                        {ROLE_OPTIONS.find((o) => o.role === initialRole)?.title || initialRole}
                      </strong>
                      . Sign out first to sign in or register with a separate{' '}
                      <strong>
                        {ROLE_OPTIONS.find((o) => o.role === initialRole)?.title || initialRole}
                      </strong>{' '}
                      account.
                    </div>
                  )}
                  <div className="p-4 rounded-[10px] border border-[var(--border)] bg-[var(--secondary)] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-[8px] bg-[var(--primary)] text-white flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs text-[var(--primary)] font-semibold">
                          Registered Account Role (Locked)
                        </div>
                        <div className="text-sm font-bold text-[var(--forest)] capitalize">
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
                        void (onLogout ? onLogout() : logoutUser());
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] text-xs font-semibold text-[var(--forest)] bg-white border border-[var(--border)] hover:border-[var(--primary)] rounded-[8px] cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out to Switch
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[10px] bg-[var(--secondary)] border border-[var(--primary)]/30">
                    <div className="text-xs font-semibold text-[var(--forest)]">
                      Active Sign-Up Account Type:{' '}
                      <span className="text-[var(--primary)] font-bold">
                        {activeRoleOption.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-[var(--primary)] bg-white px-2 py-0.5 rounded-[5px] border border-[var(--border)]">
                      role: &quot;{role}&quot;
                    </span>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-[var(--forest)] mb-2">
                      Confirm Account Role (Permanent for this account)
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
                      {ROLE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = role === opt.role;
                        return (
                          <button
                            key={opt.role}
                            type="button"
                            onClick={() => handleSelectPortalRole(opt.role)}
                            className={`p-2 sm:p-3.5 rounded-[10px] border text-left transition-colors cursor-pointer flex flex-col justify-between min-w-0 ${
                              active
                                ? 'border-[var(--primary)] bg-[var(--secondary)]'
                                : 'border-[var(--border)] hover:border-[var(--primary)]/50 bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <Icon
                                className={`w-4 h-4 shrink-0 ${
                                  active
                                    ? 'text-[var(--primary)]'
                                    : 'text-[var(--muted-foreground)]'
                                }`}
                              />
                              {active && (
                                <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[var(--primary)] shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] sm:text-sm font-bold text-[var(--forest)] leading-tight truncate">
                              <span className="sm:hidden">
                                {opt.role === 'delivery' ? 'Rider' : opt.title}
                              </span>
                              <span className="hidden sm:inline">{opt.title}</span>
                            </div>
                            <div className="hidden sm:block text-xs text-[var(--muted-foreground)] mt-1 leading-snug">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--forest)] mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full px-3.5 min-h-[44px] text-sm border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[var(--forest)]">
                      Phone Number
                    </label>
                    {firebaseUser.phoneNumber && (
                      <span className="text-[11px] font-semibold text-[var(--primary)] inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified via OTP
                      </span>
                    )}
                  </div>
                  <input
                    type="tel"
                    maxLength={30}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 min-h-[44px] text-sm border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[var(--forest)]">
                    Email Address
                  </label>
                  {firebaseUser.email && (
                    <span className="text-[11px] font-semibold text-[var(--primary)] inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Google Verified
                    </span>
                  )}
                </div>
                <input
                  type="email"
                  maxLength={200}
                  readOnly={Boolean(firebaseUser.email)}
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="vendor@example.com (optional for phone sign-up)"
                  className={`w-full px-3.5 min-h-[44px] text-sm border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)] ${
                    firebaseUser.email ? 'bg-[var(--muted)] text-[var(--muted-foreground)]' : 'bg-white'
                  }`}
                />
              </div>

              {/* Vendor-specific initial storefront registration */}
              {!profile && role === 'vendor' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-[10px] bg-[var(--secondary)] border border-[var(--border)]">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--forest)] mb-1.5">
                      Shop / Business Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.SHOP_NAME_MAX}
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g. Sharma Fresh Grocers"
                      className="w-full px-3.5 min-h-[44px] text-sm bg-white border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--forest)] mb-1.5">
                      Storefront Category *
                    </label>
                    <select
                      value={shopCategory}
                      onChange={(e) => setShopCategory(e.target.value)}
                      className="w-full px-3.5 min-h-[44px] text-sm bg-white border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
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
              {(profile?.role === 'delivery' ||
                (!profile && role === 'delivery')) && (
                <div className="p-4 rounded-[10px] bg-[var(--muted)] border border-[var(--border)] space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--forest)] mb-1.5">
                      Delivery Vehicle Type
                    </label>
                    <select
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value)}
                      className="w-full sm:w-64 px-3.5 min-h-[44px] text-sm bg-white border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
                    >
                      {VEHICLE_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-2.5 text-sm font-medium text-[var(--forest)] cursor-pointer min-h-[36px]">
                    <input
                      type="checkbox"
                      checked={isAvailableForDelivery}
                      onChange={(e) =>
                        setIsAvailableForDelivery(e.target.checked)
                      }
                      className="w-4 h-4 accent-[var(--primary)] rounded"
                    />
                    <span>
                      Mark me as online &amp; available for delivery assignments
                    </span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[var(--forest)] mb-1.5">
                  Neighbourhood / Locality
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.NEIGHBORHOOD_MAX}
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="e.g. Indiranagar / Connaught Place"
                  className="w-full px-3.5 min-h-[44px] text-sm border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--forest)] mb-1.5">
                    {role === 'vendor' ? 'Shop Street Address *' : 'Delivery Address *'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.ADDRESS_MAX}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="House / Shop No, Street, Landmark"
                    className="w-full px-3.5 min-h-[44px] text-sm border border-[var(--border)] rounded-[8px] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowMapPicker((v) => !v)}
                    className="w-full px-3.5 min-h-[44px] flex items-center justify-between gap-2 text-xs font-semibold text-[var(--forest)] hover:bg-[var(--secondary)] transition-colors cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[var(--primary)] shrink-0" />
                      <span className="truncate">
                        {showMapPicker
                          ? 'Hide Map Pin & GPS Search'
                          : 'Pin Exact Location on Map (GPS / Search)'}
                      </span>
                    </span>
                    {showMapPicker ? (
                      <ChevronUp className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
                    )}
                  </button>
                  {showMapPicker && (
                    <div className="p-3.5 border-t border-[var(--border)] bg-white">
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
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
                {profile ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-4 min-h-[44px] text-sm font-semibold text-[var(--forest)] hover:bg-[var(--muted)] border border-[var(--border)] sm:border-transparent rounded-[8px] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      void (onLogout ? onLogout() : logoutUser());
                      onClose();
                    }}
                    className="w-full sm:w-auto px-4 min-h-[44px] text-sm font-semibold text-[var(--muted-foreground)] hover:text-red-700 border border-[var(--border)] sm:border-transparent rounded-[8px] transition-colors cursor-pointer"
                  >
                    Cancel &amp; Sign Out
                  </button>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-5 min-h-[46px] sm:min-h-[44px] text-sm font-bold text-white bg-[var(--primary)] hover:bg-[var(--forest)] rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading
                    ? 'Saving...'
                    : profile
                      ? 'Save Account Changes'
                      : role === 'vendor'
                        ? 'Create Vendor Account & Open Shop'
                        : role === 'delivery'
                          ? 'Create Delivery Partner Account'
                          : 'Create Customer Account'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
