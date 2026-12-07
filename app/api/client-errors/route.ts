import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 2048) {
    return NextResponse.json({ ok: false }, { status: 413 });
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
    typeof body.message !== "string"
  ) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const message = body.message.slice(0, 500);
  const digest =
    "digest" in body && typeof body.digest === "string"
      ? body.digest.slice(0, 100)
      : "unavailable";

  console.error("[LendLoop client runtime error]", {
    message,
    digest,
    occurredAt: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true }, { status: 202 });
}
