import { describe, expect, it, vi } from "vitest";
import { POST } from "./route";

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/vitals", {
      method: "POST",
      headers: { "content-type": "application/json", host: "localhost", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/vitals", () => {
  it("logs only whitelisted numbers and short text, plus the country", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const response = await post(
      { kind: "vitals", page: "/", ttfb: 321.4, lcp: 1500, email: "a@b.c", note: "x".repeat(50) },
      { "x-vercel-ip-country": "NG" },
    );
    expect(response.status).toBe(202);
    const logged = JSON.parse(log.mock.calls[0][1] as string);
    expect(logged).toEqual({ kind: "vitals", page: "/", ttfb: 321.4, lcp: 1500, country: "NG" });
    log.mockRestore();
  });

  it("rejects cross-origin, malformed and empty reports", async () => {
    expect((await post({ ttfb: 1 }, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post("not json")).status).toBe(400);
    expect((await post({ unknown: "x" })).status).toBe(400);
  });

  it("throttles floods from a single IP", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fromOneIp = { "x-forwarded-for": "198.51.100.23" };
    for (let index = 0; index < 60; index += 1) {
      expect((await post({ ttfb: 1 }, fromOneIp)).status).toBe(202);
    }
    expect((await post({ ttfb: 1 }, fromOneIp)).status).toBe(429);
    log.mockRestore();
  });
});
