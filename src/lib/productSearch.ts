import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { CatalogueItem, Product } from '../types/marketplace';

/**
 * Bidirectional grocery synonyms and singular/plural keyword hints
 * so natural grocery queries (e.g. "atta", "apple", "milk", "rice")
 * accurately match Firestore product names, descriptions, and tags.
 */
const GROCERY_SYNONYM_GROUPS: string[][] = [
  ['atta', 'aata', 'wheat flour', 'whole wheat', 'chakki', 'wheat', 'flour'],
  ['rice', 'basmati', 'chawal', 'sona masoori', 'ponni', 'brown rice'],
  ['milk', 'doodh', 'dairy', 'a2 milk', 'toned milk', 'full cream'],
  ['butter', 'makhan', 'salted butter', 'table butter'],
  ['ghee', 'clarified butter', 'cow ghee', 'bilona'],
  ['curd', 'dahi', 'yogurt', 'yoghurt'],
  ['paneer', 'cottage cheese', 'malai paneer'],
  ['cheese', 'cheddar', 'mozzarella', 'paneer'],
  ['apple', 'apples', 'seb'],
  ['tomato', 'tomatoes', 'tamatar'],
  ['potato', 'potatoes', 'aloo'],
  ['onion', 'onions', 'pyaz'],
  ['spinach', 'palak', 'greens', 'leafy'],
  ['coriander', 'dhania', 'cilantro'],
  ['lemon', 'lemons', 'nimbu', 'lime'],
  ['sugar', 'cheeni', 'shakkar', 'jaggery', 'gur', 'gud'],
  ['dal', 'daal', 'lentil', 'lentils', 'pulses', 'chana', 'moong', 'toor', 'masoor', 'urad'],
  ['spice', 'spices', 'masala', 'masalas'],
  ['turmeric', 'haldi'],
  ['chili', 'chilli', 'chiles', 'mirch', 'mirchi'],
  ['cumin', 'jeera'],
  ['cardamom', 'elaichi'],
  ['oil', 'cooking oil', 'mustard oil', 'sunflower oil', 'groundnut oil', 'virgin oil', 'tel'],
  ['bread', 'loaf', 'sourdough', 'pav', 'bun', 'bakery'],
  ['tea', 'chai', 'patta', 'assam'],
  ['coffee', 'espresso', 'filter coffee', 'instant coffee'],
  ['biscuit', 'biscuits', 'cookie', 'cookies', 'biscotti'],
  ['snack', 'snacks', 'chips', 'crisps', 'wafers', 'namkeen', 'bhujia'],
  ['noodle', 'noodles', 'maggi', 'pasta', 'vermicelli'],
  ['soap', 'handwash', 'hand wash', 'sanitizer', 'cleanser', 'cleaner', 'detergent', 'wash'],
  ['juice', 'juices', 'beverage', 'beverages', 'drink', 'drinks'],
  ['egg', 'eggs', 'anda'],
  ['honey', 'shahad'],
  ['salt', 'namak'],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of GROCERY_SYNONYM_GROUPS) {
  for (const term of group) {
    const existing = SYNONYM_LOOKUP.get(term) || [];
    const merged = Array.from(
      new Set([...existing, ...group.filter((t) => t !== term)])
    );
    SYNONYM_LOOKUP.set(term, merged);
  }
}

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[&/_.,\-()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularizeWord(word: string): string[] {
  const forms = new Set<string>([word]);
  if (word.length > 4 && word.endsWith('ies')) {
    forms.add(`${word.slice(0, -3)}y`);
  }
  if (word.length > 4 && word.endsWith('oes')) {
    forms.add(word.slice(0, -2));
  }
  if (word.length > 4 && word.endsWith('es') && !word.endsWith('ches') && !word.endsWith('shes')) {
    forms.add(word.slice(0, -2));
  }
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
    forms.add(word.slice(0, -1));
  }
  return Array.from(forms);
}

function getTokenMatchVariants(token: string): {
  primary: string[];
  synonyms: string[];
} {
  const primarySet = new Set<string>(singularizeWord(token));
  const synonymSet = new Set<string>();

  for (const form of primarySet) {
    const mapped = SYNONYM_LOOKUP.get(form);
    if (mapped) {
      for (const s of mapped) {
        if (!primarySet.has(s)) synonymSet.add(s);
      }
    }
  }

  return {
    primary: Array.from(primarySet),
    synonyms: Array.from(synonymSet),
  };
}

/**
 * Fetches live products directly from Cloud Firestore (`products` collection).
 * Enforces `where('price', '>', 0)` to satisfy `firestore.rules` list constraints.
 */
export async function fetchFirestoreProducts(): Promise<Product[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'products'), where('price', '>', 0))
    );
    return snap.docs.map((d) => {
      const data = d.data() as Product;
      return { ...data, id: data.id || d.id };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
    return [];
  }
}

export interface ProductSearchOptions {
  category?: string;
  allowedVendorIds?: Set<string> | null;
}

export function isProductPurchasable(product: Product): boolean {
  return (
    product.isAvailable === true &&
    typeof product.stock === 'number' &&
    product.stock > 0 &&
    typeof product.price === 'number' &&
    product.price > 0
  );
}

/**
 * Normal, deterministic database product search across Firestore product records.
 * Matches Product name, Brand name, Category, Keywords, Description, Unit, and Vendor name.
 * Only returns available, in-stock Firestore products.
 */
export function searchFirestoreProducts(
  products: Product[],
  rawQuery: string,
  options?: ProductSearchOptions
): Product[] {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return [];

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return [];

  const categoryFilter = options?.category?.trim().toLowerCase();
  const allowedVendorIds = options?.allowedVendorIds;

  const scored: Array<{ product: Product; score: number }> = [];

  for (const product of products) {
    if (!isProductPurchasable(product)) continue;

    if (
      allowedVendorIds &&
      allowedVendorIds.size >= 0 &&
      !allowedVendorIds.has(product.vendorId)
    ) {
      continue;
    }

    if (
      categoryFilter &&
      categoryFilter !== 'all' &&
      product.category.toLowerCase() !== categoryFilter
    ) {
      continue;
    }

    const nameNorm = normalizeSearchText(product.name || '');
    const brandNorm = normalizeSearchText(product.brand || '');
    const categoryNorm = normalizeSearchText(product.category || '');
    const keywordsNorm = normalizeSearchText(
      Array.isArray(product.keywords)
        ? product.keywords.join(' ')
        : typeof product.keywords === 'string'
          ? product.keywords
          : ''
    );
    const descNorm = normalizeSearchText(product.description || '');
    const unitNorm = normalizeSearchText(product.unit || '');
    const vendorNorm = normalizeSearchText(product.vendorName || '');

    const combinedText = `${nameNorm} ${brandNorm} ${categoryNorm} ${keywordsNorm} ${descNorm} ${unitNorm} ${vendorNorm}`;
    const nameWords = nameNorm.split(' ').filter(Boolean);

    let allTokensMatched = true;
    let score = 0;

    // Whole-phrase relevance boosts
    if (nameNorm === normalizedQuery) score += 160;
    else if (nameNorm.startsWith(normalizedQuery)) score += 105;
    else if (nameNorm.includes(normalizedQuery)) score += 75;

    if (brandNorm && (brandNorm === normalizedQuery || brandNorm.includes(normalizedQuery))) {
      score += 65;
    }
    if (keywordsNorm && keywordsNorm.includes(normalizedQuery)) {
      score += 55;
    }
    if (categoryNorm.includes(normalizedQuery)) {
      score += 35;
    }
    if (descNorm.includes(normalizedQuery)) {
      score += 22;
    }
    if (vendorNorm.includes(normalizedQuery)) {
      score += 14;
    }

    // Whole-query synonym match (e.g. "wheat flour" <-> "atta")
    const wholeSynonyms = SYNONYM_LOOKUP.get(normalizedQuery) || [];
    let matchedWholeSynonym = false;
    for (const syn of wholeSynonyms) {
      if (nameNorm.includes(syn) || keywordsNorm.includes(syn) || descNorm.includes(syn)) {
        matchedWholeSynonym = true;
        score += 42;
        break;
      }
    }

    if (!matchedWholeSynonym) {
      for (const token of tokens) {
        const { primary, synonyms } = getTokenMatchVariants(token);

        let tokenMatched = false;
        let tokenScore = 0;

        for (const pVar of primary) {
          if (nameWords.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 36);
          } else if (nameWords.some((w) => w.startsWith(pVar))) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 28);
          } else if (nameNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 22);
          }

          if (brandNorm && brandNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 24);
          }
          if (keywordsNorm && keywordsNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 20);
          }
          if (categoryNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 14);
          }
          if (descNorm.includes(pVar) || unitNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 10);
          }
          if (vendorNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 8);
          }
        }

        if (!tokenMatched && synonyms.length > 0) {
          for (const syn of synonyms) {
            if (combinedText.includes(syn)) {
              tokenMatched = true;
              tokenScore = Math.max(tokenScore, 12);
              break;
            }
          }
        }

        if (!tokenMatched) {
          allTokensMatched = false;
          break;
        }
        score += tokenScore;
      }
    }

    if (!allTokensMatched) continue;

    // Slight tie-breaker boost for higher ratings and healthy stock
    score += (product.ratingAvg ?? 0) * 0.5;
    scored.push({ product, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.product);
}

export interface CatalogueSearchOptions {
  category?: string;
  subcategory?: string;
  includeInactive?: boolean;
  stockedCatalogueIds?: Set<string> | null;
}

export function searchCatalogueProducts(
  items: CatalogueItem[],
  rawQuery: string,
  options?: CatalogueSearchOptions
): CatalogueItem[] {
  const normalizedQuery = normalizeSearchText(rawQuery);
  if (!normalizedQuery) return [];

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  if (tokens.length === 0) return [];

  const categoryFilter = options?.category?.trim().toLowerCase();
  const subcategoryFilter = options?.subcategory?.trim().toLowerCase();
  const stockedIds = options?.stockedCatalogueIds;

  const scored: Array<{ item: CatalogueItem; score: number }> = [];

  for (const item of items) {
    if (!options?.includeInactive && item.isActive === false) continue;

    if (
      categoryFilter &&
      categoryFilter !== 'all' &&
      item.category.toLowerCase() !== categoryFilter
    ) {
      continue;
    }

    if (
      subcategoryFilter &&
      subcategoryFilter !== 'all' &&
      item.subcategory.toLowerCase() !== subcategoryFilter
    ) {
      continue;
    }

    const nameNorm = normalizeSearchText(item.name || '');
    const brandNorm = normalizeSearchText(item.brand || '');
    const categoryNorm = normalizeSearchText(item.category || '');
    const subcategoryNorm = normalizeSearchText(item.subcategory || '');
    const keywordsNorm = normalizeSearchText(
      Array.isArray(item.keywords) ? item.keywords.join(' ') : ''
    );
    const descNorm = normalizeSearchText(item.description || '');
    const unitNorm = normalizeSearchText(item.unit || '');

    const combinedText = `${nameNorm} ${brandNorm} ${categoryNorm} ${subcategoryNorm} ${keywordsNorm} ${descNorm} ${unitNorm}`;
    const nameWords = nameNorm.split(' ').filter(Boolean);

    let allTokensMatched = true;
    let score = 0;

    if (nameNorm === normalizedQuery) score += 170;
    else if (nameNorm.startsWith(normalizedQuery)) score += 110;
    else if (nameNorm.includes(normalizedQuery)) score += 80;

    if (brandNorm && (brandNorm === normalizedQuery || brandNorm.includes(normalizedQuery))) {
      score += 68;
    }
    if (keywordsNorm && keywordsNorm.includes(normalizedQuery)) {
      score += 56;
    }
    if (categoryNorm.includes(normalizedQuery) || subcategoryNorm.includes(normalizedQuery)) {
      score += 36;
    }
    if (descNorm.includes(normalizedQuery)) {
      score += 20;
    }

    const wholeSynonyms = SYNONYM_LOOKUP.get(normalizedQuery) || [];
    let matchedWholeSynonym = false;
    for (const syn of wholeSynonyms) {
      if (nameNorm.includes(syn) || keywordsNorm.includes(syn) || descNorm.includes(syn)) {
        matchedWholeSynonym = true;
        score += 42;
        break;
      }
    }

    if (!matchedWholeSynonym) {
      for (const token of tokens) {
        const { primary, synonyms } = getTokenMatchVariants(token);

        let tokenMatched = false;
        let tokenScore = 0;

        for (const pVar of primary) {
          if (nameWords.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 38);
          } else if (nameWords.some((w) => w.startsWith(pVar))) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 28);
          } else if (nameNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 22);
          }

          if (brandNorm && brandNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 24);
          }
          if (keywordsNorm && keywordsNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 20);
          }
          if (categoryNorm.includes(pVar) || subcategoryNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 14);
          }
          if (descNorm.includes(pVar) || unitNorm.includes(pVar)) {
            tokenMatched = true;
            tokenScore = Math.max(tokenScore, 10);
          }
        }

        if (!tokenMatched && synonyms.length > 0) {
          for (const syn of synonyms) {
            if (combinedText.includes(syn)) {
              tokenMatched = true;
              tokenScore = Math.max(tokenScore, 12);
              break;
            }
          }
        }

        if (!tokenMatched) {
          allTokensMatched = false;
          break;
        }
        score += tokenScore;
      }
    }

    if (!allTokensMatched) continue;

    // Slight boost for products currently stocked by active shops
    if (stockedIds?.has(item.id)) {
      score += 18;
    }

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
