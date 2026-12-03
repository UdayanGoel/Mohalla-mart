import type { Review } from '../types/marketplace';

export interface VendorRatingSummary {
  avg: number | null;
  count: number;
}

/**
 * Computes genuine customer rating averages and counts purely from real
 * Firestore `reviews` documents. Never returns invented or fallback ratings.
 */
export function computeVendorRatingMap(
  reviews: Review[]
): Map<string, VendorRatingSummary> {
  const buckets = new Map<string, { sum: number; count: number }>();

  for (const r of reviews) {
    if (!r.vendorId || typeof r.rating !== 'number' || r.rating < 1 || r.rating > 5) {
      continue;
    }
    const cur = buckets.get(r.vendorId) || { sum: 0, count: 0 };
    cur.sum += r.rating;
    cur.count += 1;
    buckets.set(r.vendorId, cur);
  }

  const result = new Map<string, VendorRatingSummary>();
  for (const [vendorId, data] of buckets.entries()) {
    result.set(vendorId, {
      avg: data.count > 0 ? Math.round((data.sum / data.count) * 10) / 10 : null,
      count: data.count,
    });
  }
  return result;
}

export function getVendorRatingSummary(
  ratingMap: Map<string, VendorRatingSummary>,
  vendorId: string
): VendorRatingSummary {
  return ratingMap.get(vendorId) || { avg: null, count: 0 };
}
