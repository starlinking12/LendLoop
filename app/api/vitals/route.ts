import { NextResponse } from "next/server";
import { checkRateLimit, clientKey, tooManyRequests } from "../_lib/rate-limit";

const MAX_BODY_BYTES = 4096;

// One report per page view; 60/min per IP is generous for real browsing and
// stops the log sink from being flooded.

// Numeric fields a report may carry. Anything else is dropped, so the sink
// cannot be used to write arbitrary text into the logs.
const NUMERIC_FIELDS = [
  "ttfb",
  "fcp",
  "lcp",
  "cls",
  "inp",
  "load",
  "clerkReady",
  "downlink",
  "rtt",
  "edgeRtt",
  "originRtt",
  "convexRtt",
  "clerkRtt",
  "kbps",
] as const;

const TEXT_FIELDS: Record<string, number> = {
  kind: 16,
  page: 60,
  effectiveType: 12,
  id: 24,
  device: 12,
};

export async function POST(request: Request) {
  const rate = checkRateLimit(clientKey(request), 60, 60_000);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSeconds);

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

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
    body = JSON.parse(await request.text());
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
  const report: Record<string, string | number> = {};
  for (const field of NUMERIC_FIELDS) {
    const value = input[field];
    if (typeof value === "number" && Number.isFinite(value)) {
      report[field] = Math.round(value * 1000) / 1000;
    }
  }
  for (const [field, max] of Object.entries(TEXT_FIELDS)) {
    const value = input[field];
    if (typeof value === "string") {
      report[field] = value.replace(/[^\w/.:-]/g, "").slice(0, max);
    }
  }
  if (Object.keys(report).length === 0) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  // Country only: no IP, no city, no user identifier.
  report.country = (request.headers.get("x-vercel-ip-country") ?? "unknown").slice(0, 2);

  console.log("[LendLoop vitals]", JSON.stringify(report));
  return NextResponse.json({ ok: true }, { status: 202, headers: { "cache-control": "no-store" } });
}
