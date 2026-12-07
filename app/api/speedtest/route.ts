const MAX_BYTES = 500_000;

// Incompressible bytes, so the measured rate is the real link rate and not
// whatever a gzip/brotli pass turned the payload into.
export function GET(request: Request) {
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
