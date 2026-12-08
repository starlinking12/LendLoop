import { describe, expect, it } from "vitest";
import { checkRateLimit, clientKey } from "./rate-limit";

describe("checkRateLimit", () => {
  it("allows up to the limit, then throttles with a retry-after", () => {
    const key = `test-${Math.random()}`;
    for (let index = 0; index < 3; index += 1) {
      expect(checkRateLimit(key, 3, 60_000)).toEqual({ ok: true });
    }
    const blocked = checkRateLimit(key, 3, 60_000);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
      expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);
    }
  });

  it("gives each key its own bucket", () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    checkRateLimit(a, 1, 60_000);
    expect(checkRateLimit(a, 1, 60_000).ok).toBe(false);
    expect(checkRateLimit(b, 1, 60_000).ok).toBe(true);
  });
});

describe("clientKey", () => {
  it("uses the first forwarded IP and falls back to a shared bucket", () => {
    const forwarded = new Request("http://localhost", {
      headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    });
    expect(clientKey(forwarded)).toBe("203.0.113.7");
    expect(clientKey(new Request("http://localhost"))).toBe("unknown");
  });
});
