import { NextResponse } from "next/server";
import { checkRateLimit, clientKey, tooManyRequests } from "../_lib/rate-limit";

const MAX_BODY_BYTES = 2048;

// Runtime errors are rare; 20/min per IP keeps a crashing client honest
// without letting the endpoint become a free log-injection channel.

export async function POST(request: Request) {
  const rate = checkRateLimit(clientKey(request), 20, 60_000);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSeconds);

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ ok: false }, { status: 415 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  // Keep the diagnostic sink same-origin so it cannot be used as an open log
  // injection endpoint from other sites.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ ok: false }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ ok: false }, { status: 403 });
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("message" in body) ||
    typeof body.message !== "string" ||
    body.message.trim().length === 0
  ) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const message = body.message.slice(0, 500);
  const digest =
    "digest" in body && typeof body.digest === "string"
      ? body.digest.slice(0, 100)
      : "unavailable";
  const context =
    "context" in body && typeof body.context === "string"
      ? body.context.slice(0, 60)
      : "unknown";

  console.error("[LendLoop client runtime error]", {
    message,
    digest,
    context,
    occurredAt: new Date().toISOString(),
  });

  return NextResponse.json(
    { ok: true },
    { status: 202, headers: { "cache-control": "no-store" } },
  );
}
