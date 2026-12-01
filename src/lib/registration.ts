import { type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  makeId,
  OperationType,
} from './firebase';
import { DEFAULT_CENTER, GENERATED_ASSETS } from './geo';
import { normalizeUserRole, roleLabel } from './roleAccess';
import {
  FIELD_LIMITS,
  type UserProfile,
  type UserRole,
} from '../types/marketplace';

export interface BaseRegistrationInput {
  firebaseUser: User;
  name: string;
  email: string;
  phone: string;
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
}

export interface VendorRegistrationInput extends BaseRegistrationInput {
  shopName: string;
  shopCategory: string;
}

export interface DeliveryRegistrationInput extends BaseRegistrationInput {
  vehicleType: string;
  isAvailableForDelivery: boolean;
}

export function formatRegistrationError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);

  // If handleFirestoreError produced JSON, extract the readable underlying error
  try {
    const parsed = JSON.parse(raw) as { error?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      const lower = parsed.error.toLowerCase();
      if (lower.includes('permission') || lower.includes('insufficient')) {
        return 'Firestore permission denied while saving your account. Make sure your account is verified (Google or Phone OTP) and all required fields (name, email/address, shop name) are valid.';
      }
      if (lower.includes('offline') || lower.includes('unavailable')) {
        return 'Unable to reach Cloud Firestore right now. Check your internet connection and try again.';
      }
      return `Registration failed: ${parsed.error}`;
    }
  } catch {
    // Plain error message
  }

  const lower = raw.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    return 'Firestore permission denied while saving your account. Please verify your sign-in session and try again.';
  }
  if (lower.includes('offline') || lower.includes('unavailable')) {
    return 'Unable to connect to Cloud Firestore. Please check your internet connection and retry.';
  }
  return raw || 'Could not save registration details to Firestore.';
}

function sanitizeRegistrationFields(input: BaseRegistrationInput) {
  if (!input.firebaseUser?.uid) {
    throw new Error('Authentication session missing. Please sign in first.');
  }
  const cleanName = input.name.trim().slice(0, FIELD_LIMITS.DISPLAY_NAME_MAX);
  const trimmedNeighborhood = input.neighborhood.trim();
  const cleanNeighborhood = (
    trimmedNeighborhood.length >= 2
      ? trimmedNeighborhood
      : DEFAULT_CENTER.neighborhood
  ).slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX);
  const cleanAddress = (
    input.address.trim() || 'Block B, Central Market Road'
  ).slice(0, FIELD_LIMITS.ADDRESS_MAX);
  const cleanEmail = (
    input.email.trim() ||
    input.firebaseUser.email ||
    ''
  ).slice(0, 200);
  const cleanPhone = (
    input.phone.trim() ||
    input.firebaseUser.phoneNumber ||
    ''
  ).slice(0, 30);

  if (cleanName.length < 2) {
    throw new Error('Please enter your full name (at least 2 characters).');
  }
  if (cleanAddress.length < 3) {
    throw new Error('Please enter a valid address (at least 3 characters).');
  }
  if (
    typeof input.lat !== 'number' ||
    !Number.isFinite(input.lat) ||
    input.lat < -90 ||
    input.lat > 90 ||
    typeof input.lng !== 'number' ||
    !Number.isFinite(input.lng) ||
    input.lng < -180 ||
    input.lng > 180
  ) {
    throw new Error('Please select a valid neighbourhood map pin location.');
  }

  return {
    cleanName,
    cleanNeighborhood,
    cleanAddress,
    cleanEmail,
    cleanPhone,
  };
}

async function assertAccountNotAlreadyRegisteredWithDifferentRole(
  uid: string,
  targetRole: UserRole
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  let existingSnap;
  try {
    existingSnap = await getDocFromServer(userRef);
  } catch {
    existingSnap = await getDoc(userRef);
  }

  if (existingSnap.exists()) {
    const existingData = existingSnap.data() as Partial<UserProfile>;
    const existingRole = normalizeUserRole(existingData.role);
    if (existingRole && existingRole !== targetRole) {
      throw new Error(
        `This account is already registered as a ${roleLabel(existingRole)}. Existing ${roleLabel(existingRole)} accounts cannot be converted to ${roleLabel(targetRole)}. Please sign out and register with a separate account.`
      );
    }
  }
}

async function verifySavedUserRole(
  uid: string,
  expectedRole: UserRole
): Promise<UserProfile> {
  const userRef = doc(db, 'users', uid);
  let snap;
  try {
    snap = await getDocFromServer(userRef);
  } catch {
    snap = await getDoc(userRef);
  }

  if (!snap.exists()) {
    throw new Error(
      'Registration write did not persist in Firestore. Please try again.'
    );
  }

  const saved = snap.data() as UserProfile;
  const savedRole = normalizeUserRole(saved.role);
  if (savedRole !== expectedRole) {
    throw new Error(
      `Role verification mismatch: expected "${expectedRole}" in Firestore, but found "${saved.role}".`
    );
  }
  return { ...saved, role: savedRole };
}

/**
 * Explicitly registers a brand-new Customer account in Firestore with role: 'customer'.
 */
export async function registerCustomerAccount(
  input: BaseRegistrationInput
): Promise<UserProfile> {
  const role: UserRole = 'customer';
  const {
    cleanName,
    cleanNeighborhood,
    cleanAddress,
    cleanEmail,
    cleanPhone,
  } = sanitizeRegistrationFields(input);
  const uid = input.firebaseUser.uid;

  await assertAccountNotAlreadyRegisteredWithDifferentRole(uid, role);

  const userPayload: Record<string, unknown> = {
    uid,
    name: cleanName,
    displayName: cleanName,
    email: cleanEmail,
    role,
    neighborhood: cleanNeighborhood,
    lat: input.lat,
    lng: input.lng,
    isAvailableForDelivery: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.firebaseUser.photoURL) {
    userPayload.photoURL = input.firebaseUser.photoURL.slice(0, 2000);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), userPayload);
  batch.set(doc(db, 'users', uid, 'private', 'contact'), {
    uid,
    email: cleanEmail,
    phone: cleanPhone,
    savedAddress: cleanAddress,
    savedLat: input.lat,
    savedLng: input.lng,
    updatedAt: serverTimestamp(),
  });

  await batch.commit().catch((err) =>
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}`)
  );

  return verifySavedUserRole(uid, role);
}

/**
 * Explicitly registers a brand-new Vendor account in Firestore with role: 'vendor'
 * and creates their initial vendor storefront document.
 */
export async function registerVendorAccount(
  input: VendorRegistrationInput
): Promise<UserProfile> {
  const role = 'vendor' as const;
  const {
    cleanName,
    cleanNeighborhood,
    cleanAddress,
    cleanEmail,
    cleanPhone,
  } = sanitizeRegistrationFields(input);
  const uid = input.firebaseUser.uid;

  const cleanShopName = input.shopName
    .trim()
    .slice(0, FIELD_LIMITS.SHOP_NAME_MAX);
  if (cleanShopName.length < 2) {
    throw new Error(
      'Please enter your storefront shop name (at least 2 characters).'
    );
  }
  const cleanShopCategory = (input.shopCategory || 'Groceries')
    .trim()
    .slice(0, 60);
  if (cleanShopCategory.length < 2) {
    throw new Error('Please choose a valid storefront category.');
  }

  await assertAccountNotAlreadyRegisteredWithDifferentRole(uid, role);

  const userPayload: Record<string, unknown> = {
    uid,
    name: cleanName,
    displayName: cleanName,
    email: cleanEmail,
    role: 'vendor',
    neighborhood: cleanNeighborhood,
    lat: input.lat,
    lng: input.lng,
    isAvailableForDelivery: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.firebaseUser.photoURL) {
    userPayload.photoURL = input.firebaseUser.photoURL.slice(0, 2000);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), userPayload);
  batch.set(doc(db, 'users', uid, 'private', 'contact'), {
    uid,
    email: cleanEmail,
    phone: cleanPhone,
    savedAddress: cleanAddress,
    savedLat: input.lat,
    savedLng: input.lng,
    updatedAt: serverTimestamp(),
  });

  await batch.commit().catch((err) =>
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}`)
  );

  const vendorId = makeId('shop');
  await setDoc(doc(db, 'vendors', vendorId), {
    id: vendorId,
    ownerId: uid,
    shopName: cleanShopName,
    category: cleanShopCategory,
    description:
      'Local neighbourhood storefront on Mohalla Mart offering fresh everyday essentials.',
    address: cleanAddress.slice(0, 250),
    neighborhood: cleanNeighborhood.slice(0, FIELD_LIMITS.NEIGHBORHOOD_MAX),
    lat: input.lat,
    lng: input.lng,
    imageUrl: GENERATED_ASSETS.shopGreens,
    isOpen: true,
    deliveryRadiusKm: 10,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch((err) =>
    handleFirestoreError(err, OperationType.CREATE, `vendors/${vendorId}`)
  );

  return verifySavedUserRole(uid, role);
}

/**
 * Explicitly registers a brand-new Delivery Partner account in Firestore with role: 'delivery'.
 */
export async function registerDeliveryPartnerAccount(
  input: DeliveryRegistrationInput
): Promise<UserProfile> {
  const role: UserRole = 'delivery';
  const uid = input.firebaseUser.uid;
  const {
    cleanName,
    cleanNeighborhood,
    cleanAddress,
    cleanEmail,
    cleanPhone,
  } = sanitizeRegistrationFields(input);

  await assertAccountNotAlreadyRegisteredWithDifferentRole(uid, role);

  // Delivery profiles omit email from public users/{uid} doc so vendors querying available drivers
  // never receive driver emails; email stays isolated in users/{uid}/private/contact.
  const userPayload: Record<string, unknown> = {
    uid,
    name: cleanName,
    displayName: cleanName,
    role,
    neighborhood: cleanNeighborhood,
    lat: input.lat,
    lng: input.lng,
    isAvailableForDelivery: input.isAvailableForDelivery,
    vehicleType: input.vehicleType.slice(0, 40),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.firebaseUser.photoURL) {
    userPayload.photoURL = input.firebaseUser.photoURL.slice(0, 2000);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), userPayload);
  batch.set(doc(db, 'users', uid, 'private', 'contact'), {
    uid,
    email: cleanEmail,
    phone: cleanPhone,
    savedAddress: cleanAddress,
    savedLat: input.lat,
    savedLng: input.lng,
    updatedAt: serverTimestamp(),
  });

  await batch.commit().catch((err) =>
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}`)
  );

  return verifySavedUserRole(uid, role);
}

/**
 * Updates mutable profile fields on an existing registered account without changing its role.
 */
export async function updateExistingAccountProfile(
  existingProfile: UserProfile,
  input: BaseRegistrationInput & {
    vehicleType?: string;
    isAvailableForDelivery?: boolean;
  }
): Promise<UserProfile> {
  const uid = input.firebaseUser.uid;
  const {
    cleanName,
    cleanNeighborhood,
    cleanAddress,
    cleanEmail,
    cleanPhone,
  } = sanitizeRegistrationFields(input);

  const updatePayload: Record<string, unknown> = {
    name: cleanName,
    displayName: cleanName,
    neighborhood: cleanNeighborhood,
    lat: input.lat,
    lng: input.lng,
    isAvailableForDelivery:
      existingProfile.role === 'delivery'
        ? Boolean(input.isAvailableForDelivery)
        : false,
    updatedAt: serverTimestamp(),
  };
  if (input.firebaseUser.photoURL) {
    updatePayload.photoURL = input.firebaseUser.photoURL.slice(0, 2000);
  }
  if (existingProfile.role === 'delivery' && input.vehicleType) {
    updatePayload.vehicleType = input.vehicleType.slice(0, 40);
  }

  await updateDoc(doc(db, 'users', uid), updatePayload).catch((err) =>
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`)
  );

  await setDoc(
    doc(db, 'users', uid, 'private', 'contact'),
    {
      uid,
      email: cleanEmail,
      phone: cleanPhone,
      savedAddress: cleanAddress,
      savedLat: input.lat,
      savedLng: input.lng,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  ).catch((err) =>
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `users/${uid}/private/contact`
    )
  );

  return verifySavedUserRole(uid, existingProfile.role);
}
