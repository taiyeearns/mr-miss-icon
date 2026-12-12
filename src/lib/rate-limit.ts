import "server-only";

interface RateEntry {
  timestamps: number[];
}

const buckets = new Map<string, RateEntry>();

/**
 * Simple sliding-window in-memory rate limit per IP/route key.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;

  const entry = buckets.get(key);
  const recent = entry ? entry.timestamps.filter((t) => t > cutoff) : [];

  if (recent.length >= maxRequests) {
    buckets.set(key, { timestamps: recent });
    return false;
  }

  recent.push(now);
  buckets.set(key, { timestamps: recent });

  if (buckets.size > 500) {
    for (const [bucketKey, value] of buckets.entries()) {
      const alive = value.timestamps.filter((t) => t > cutoff);
      if (alive.length === 0) {
        buckets.delete(bucketKey);
      }
    }
  }

  return true;
}
