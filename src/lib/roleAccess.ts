import type { UserRole } from '../types/marketplace';

export function normalizeUserRole(raw: unknown): UserRole | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (clean === 'customer' || clean === 'vendor' || clean === 'delivery') {
    return clean;
  }
  return null;
}

export function roleToHash(role: UserRole): string {
  return `#/${role}`;
}

export function roleLabel(role: UserRole): string {
  if (role === 'delivery') return 'Delivery Partner';
  if (role === 'vendor') return 'Vendor';
  return 'Customer';
}

export function parseHashRole(hash: string): UserRole | null {
  const clean = hash.replace(/^#\/?/, '').split('/')[0].toLowerCase();
  return normalizeUserRole(clean);
}

const PENDING_ROLE_STORAGE_KEY = 'mohalla_mart_pending_portal_role';

export function savePendingPortalRole(role: UserRole): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(PENDING_ROLE_STORAGE_KEY, role);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export function getPendingPortalRole(): UserRole | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return normalizeUserRole(
        window.sessionStorage.getItem(PENDING_ROLE_STORAGE_KEY)
      );
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
  return null;
}

export function clearPendingPortalRole(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

export type DashboardViewTarget =
  | 'loading'
  | 'register'
  | 'customer'
  | 'vendor'
  | 'delivery';

export interface RoleResolutionInput {
  authReady: boolean;
  hasFirebaseUser: boolean;
  profileLoaded: boolean;
  registeredRole: UserRole | null;
  intendedRole: UserRole | null;
  requestedHashRole: UserRole | null;
}

export interface RoleResolutionResult {
  view: DashboardViewTarget;
  redirectHash: string | null;
  bannerMessage: string | null;
  mismatchDetected: boolean;
  switchTargetRole: UserRole | null;
  promptAuthRole: UserRole | null;
}

export function resolveDashboardAccess(
  input: RoleResolutionInput
): RoleResolutionResult {
  const {
    authReady,
    hasFirebaseUser,
    profileLoaded,
    registeredRole,
    intendedRole,
    requestedHashRole,
  } = input;

  if (!authReady) {
    return {
      view: 'loading',
      redirectHash: null,
      bannerMessage: null,
      mismatchDetected: false,
      switchTargetRole: null,
      promptAuthRole: null,
    };
  }

  if (!hasFirebaseUser) {
    if (requestedHashRole === 'vendor' || requestedHashRole === 'delivery') {
      return {
        view: 'customer',
        redirectHash: '#/discover',
        bannerMessage: `Please sign in with a registered ${roleLabel(requestedHashRole)} account to access the ${roleLabel(requestedHashRole)} Dashboard.`,
        mismatchDetected: true,
        switchTargetRole: null,
        promptAuthRole: requestedHashRole,
      };
    }
    return {
      view: 'customer',
      redirectHash: null,
      bannerMessage: null,
      mismatchDetected: false,
      switchTargetRole: null,
      promptAuthRole: null,
    };
  }

  if (!profileLoaded) {
    return {
      view: 'loading',
      redirectHash: null,
      bannerMessage: null,
      mismatchDetected: false,
      switchTargetRole: null,
      promptAuthRole: null,
    };
  }

  if (!registeredRole) {
    return {
      view: 'register',
      redirectHash: null,
      bannerMessage: null,
      mismatchDetected: false,
      switchTargetRole: null,
      promptAuthRole: null,
    };
  }

  const targetHash = roleToHash(registeredRole);

  if (intendedRole && intendedRole !== registeredRole) {
    return {
      view: registeredRole,
      redirectHash: targetHash,
      bannerMessage: `This account is registered as a ${roleLabel(registeredRole)} in Firestore, so it opened your ${roleLabel(registeredRole)} Dashboard. Existing ${roleLabel(registeredRole)} accounts are kept separate and never converted to ${roleLabel(intendedRole)}.`,
      mismatchDetected: true,
      switchTargetRole: intendedRole,
      promptAuthRole: null,
    };
  }

  if (requestedHashRole && requestedHashRole !== registeredRole) {
    return {
      view: registeredRole,
      redirectHash: targetHash,
      bannerMessage: `Access restricted: Signed in as ${roleLabel(registeredRole)}. You can only access the ${roleLabel(registeredRole)} Dashboard.`,
      mismatchDetected: true,
      switchTargetRole: requestedHashRole,
      promptAuthRole: null,
    };
  }

  return {
    view: registeredRole,
    redirectHash: targetHash,
    bannerMessage: null,
    mismatchDetected: false,
    switchTargetRole: null,
    promptAuthRole: null,
  };
}
