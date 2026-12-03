import {
  collection,
  doc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { MASTER_CATALOGUE_SEED } from '../data/masterCatalogue';
import { FIELD_LIMITS, type CatalogueItem } from '../types/marketplace';

export function makeCatalogueSlug(
  name: string,
  brand?: string,
  unit?: string
): string {
  const raw = [brand?.trim(), name.trim(), unit?.trim()]
    .filter(Boolean)
    .join('-');
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 155);
  return slug.length >= 2 ? slug : 'catalogue-item';
}

export function sanitizeKeywords(rawKeywords?: string[] | string): string[] {
  const list = Array.isArray(rawKeywords)
    ? rawKeywords
    : typeof rawKeywords === 'string'
      ? rawKeywords.split(',')
      : [];
  const cleaned = Array.from(
    new Set(
      list
        .map((k) => k.trim().toLowerCase().slice(0, FIELD_LIMITS.PRODUCT_KEYWORD_LEN_MAX))
        .filter((k) => k.length > 0)
    )
  );
  return cleaned.slice(0, FIELD_LIMITS.PRODUCT_KEYWORDS_MAX);
}

let inFlightCatalogueSeed: Promise<{
  seeded: boolean;
  addedCount: number;
  skippedCount: number;
  totalCatalogueCount: number;
}> | null = null;

/**
 * Idempotently syncs any missing entries from MASTER_CATALOGUE_SEED into the
 * central Firestore `catalogue` collection. Requires Admin auth (verified in
 * firestore.rules). Never overwrites existing customized catalogue records and
 * prevents duplicate slugs/IDs.
 */
export async function syncMasterCatalogue(adminUid: string): Promise<{
  addedCount: number;
  skippedCount: number;
  totalCatalogueCount: number;
}> {
  const existingSnap = await getDocs(collection(db, 'catalogue')).catch((err) =>
    handleFirestoreError(err, OperationType.LIST, 'catalogue')
  );

  const existingIds = new Set<string>();
  const existingSlugs = new Set<string>();
  for (const d of existingSnap.docs) {
    const data = d.data() as Partial<CatalogueItem>;
    existingIds.add(data.id || d.id);
    if (data.slug) existingSlugs.add(data.slug.toLowerCase());
  }

  const missing = MASTER_CATALOGUE_SEED.filter((item) => {
    const slug = item.slug.toLowerCase();
    return !existingIds.has(item.id) && !existingSlugs.has(slug);
  });

  if (missing.length === 0) {
    return {
      addedCount: 0,
      skippedCount: MASTER_CATALOGUE_SEED.length,
      totalCatalogueCount: existingSnap.size,
    };
  }

  const CHUNK_SIZE = 320;
  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const chunk = missing.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const item of chunk) {
      const cleanBrand = item.brand.trim().slice(0, FIELD_LIMITS.PRODUCT_BRAND_MAX);
      const cleanKeywords = sanitizeKeywords(item.keywords);
      batch.set(doc(db, 'catalogue', item.id), {
        id: item.id,
        slug: item.slug.slice(0, 160),
        name: item.name.trim().slice(0, FIELD_LIMITS.PRODUCT_NAME_MAX),
        category: item.category.trim().slice(0, FIELD_LIMITS.CATEGORY_MAX),
        subcategory: item.subcategory.trim().slice(0, FIELD_LIMITS.SUBCATEGORY_MAX),
        ...(cleanBrand ? { brand: cleanBrand } : {}),
        unit: item.unit.trim().slice(0, FIELD_LIMITS.UNIT_MAX),
        description: item.description.trim().slice(0, FIELD_LIMITS.PRODUCT_DESC_MAX),
        imageUrl: item.imageUrl.trim().slice(0, 2000),
        ...(cleanKeywords.length > 0 ? { keywords: cleanKeywords } : {}),
        isActive: true,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch
      .commit()
      .catch((err) => handleFirestoreError(err, OperationType.WRITE, 'catalogue/seed_batch'));
  }

  return {
    addedCount: missing.length,
    skippedCount: MASTER_CATALOGUE_SEED.length - missing.length,
    totalCatalogueCount: existingSnap.size + missing.length,
  };
}

export async function seedMasterCatalogueIfEmpty(adminUid: string): Promise<{
  seeded: boolean;
  addedCount: number;
  skippedCount: number;
  totalCatalogueCount: number;
}> {
  if (inFlightCatalogueSeed) return inFlightCatalogueSeed;

  inFlightCatalogueSeed = (async () => {
    const res = await syncMasterCatalogue(adminUid);
    return { seeded: res.addedCount > 0, ...res };
  })().finally(() => {
    inFlightCatalogueSeed = null;
  });

  return inFlightCatalogueSeed;
}
