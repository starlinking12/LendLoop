import { NextResponse } from "next/server";

/**
 * Best-effort per-IP rate limiting for the public diagnostic endpoints.
 *
 * This is an in-memory token bucket: it throttles abuse that reaches a single
 * serverless instance (a curl loop, a broken client), which is exactly what
 * keeps a bandwidth endpoint like /api/speedtest from being drained for free
 * egress. It is not a substitute for managed edge limiting (Vercel WAF or
 * similar): instances do not share state, so the effective ceiling is the
 * per-IP limit times the number of warm instances.
 */

type Bucket = {
  tokens: number;
  resetAt: number;
};

// Module scope persists across requests on a warm instance.
const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

export function clientKey(request: Request): string {
  // Vercel sets x-forwarded-for from the edge; fall back to a shared bucket
  // rather than trusting a spoofable header on other hosts.
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true } | { ok: false; retryAfterSeconds: number } {
  const now = Date.now();

  // Bound memory: drop expired buckets, and if the map is still full of
  // one-off attackers, clear it rather than grow without limit.
  if (buckets.size > MAX_BUCKETS) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(bucketKey);
    }
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { tokens: limit - 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (bucket.tokens > 0) {
    bucket.tokens -= 1;
    return { ok: true };
  }
  return {
    ok: false,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function tooManyRequests(retryAfterSeconds: number) {
  return NextResponse.json(
    { ok: false },
    {
      status: 429,
      headers: {
        "cache-control": "no-store",
        "retry-after": String(retryAfterSeconds),
      },
    },
  );
}
