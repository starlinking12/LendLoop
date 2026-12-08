import { NextResponse } from "next/server";
import { checkRateLimit, clientKey, tooManyRequests } from "../_lib/rate-limit";

const MAX_BODY_BYTES = 4096;

/**
 * Sink for Content-Security-Policy-Report-Only violations.
 *
 * Browsers POST reports here while the policy runs in report-only mode, so
 * the policy can be tuned against real traffic before it is ever enforced.
 * Only the three fields needed for tuning are kept, and only as short
 * sanitized strings.
 */
export async function POST(request: Request) {
  const rate = checkRateLimit(clientKey(request), 120, 60_000);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSeconds);

  const contentType = request.headers.get("content-type") ?? "";
  if (
    !contentType.toLowerCase().startsWith("application/csp-report") &&
    !contentType.toLowerCase().startsWith("application/json")
  ) {
    return NextResponse.json({ ok: false }, { status: 415 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  // CSP reports arrive without an Origin header, so there is no same-origin
  // check here; the rate limit and the tiny allowlisted projection are what
  // keep this sink from becoming a log-injection channel.
  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const report =
    body && typeof body === "object" && "csp-report" in body
      ? (body as Record<string, unknown>)["csp-report"]
      : body;
  if (!report || typeof report !== "object") {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const clean = (value: unknown, max: number) =>
    typeof value === "string" ? value.replace(/[^\w/.,:;?&=@#%+'() -]/g, "").slice(0, max) : undefined;

  const input = report as Record<string, unknown>;
  console.log(
    "[LendLoop csp-report]",
    JSON.stringify({
      documentUri: clean(input["document-uri"], 120),
      violatedDirective: clean(input["violated-directive"], 80),
      blockedUri: clean(input["blocked-uri"], 120),
    }),
  );

  return NextResponse.json({ ok: true }, { status: 202, headers: { "cache-control": "no-store" } });
}
