import { checkRateLimit, clientKey, tooManyRequests } from "../_lib/rate-limit";

const MAX_BYTES = 500_000;

// Incompressible bytes, so the measured rate is the real link rate and not
// whatever a gzip/brotli pass turned the payload into.
// The payload is the app's largest free egress source, so throttle it:
// 12 runs/min per IP is ample for a manual speed check.
export function GET(request: Request) {
  const rate = checkRateLimit(clientKey(request), 12, 60_000);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSeconds);

  const requested = Number(new URL(request.url).searchParams.get("bytes") ?? 200_000);
  const size = Math.min(Math.max(Number.isFinite(requested) ? requested : 200_000, 1_000), MAX_BYTES);
  const body = new Uint8Array(size);
  for (let offset = 0; offset < size; offset += 65_536) {
    crypto.getRandomValues(body.subarray(offset, Math.min(offset + 65_536, size)));
  }
  return new Response(body, {
    headers: {
      "content-type": "application/octet-stream",
      "cache-control": "no-store",
      "content-encoding": "identity",
    },
  });
}
