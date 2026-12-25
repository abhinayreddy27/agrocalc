const BUCKETS = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(
  request: Request,
  bucketName: string,
  maxRequests = 30,
  windowMs = 60_000
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "anonymous";
  const key = `${bucketName}:${ip}`;

  if (BUCKETS.size > 2000) {
    for (const [k, v] of BUCKETS.entries()) {
      if (v.resetAt <= now) BUCKETS.delete(k);
    }
  }

  let entry = BUCKETS.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 1, resetAt: now + windowMs };
    BUCKETS.set(key, entry);
    return { allowed: true, remaining: maxRequests - 1, retryAfterSec: 0 };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - entry.count),
    retryAfterSec: 0,
  };
}
