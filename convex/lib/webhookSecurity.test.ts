import { beforeAll, describe, expect, it } from "vitest";
import { signWebhook, verifyWebhook } from "./webhookSecurity";

const secret = "test-only-secret-that-is-not-used-in-production";
const body = JSON.stringify({ eventId: "event_12345678", type: "request-created" });
const eventId = "event_12345678";

beforeAll(() => {
  if (!globalThis.crypto?.subtle) throw new Error("Web Crypto is required by the test runtime");
});

describe("signed webhook verification", () => {
  it("accepts an authentic request within the five-minute timestamp window", async () => {
    const now = 1_893_456_000;
    const currentTimestamp = String(now);
    const signature = await signWebhook(secret, currentTimestamp, eventId, body);
    await expect(verifyWebhook(secret, currentTimestamp, eventId, signature, body, now)).resolves.toBe(true);
  });

  it("rejects a modified body and a signature from another event", async () => {
    const now = 1_893_456_000;
    const currentTimestamp = String(now);
    const signature = await signWebhook(secret, currentTimestamp, eventId, body);
    await expect(verifyWebhook(secret, currentTimestamp, eventId, signature, body + " ", now)).resolves.toBe(false);
    await expect(verifyWebhook(secret, currentTimestamp, "event_87654321", signature, body, now)).resolves.toBe(false);
  });

  it("rejects stale, future-dated, malformed, and missing signature headers", async () => {
    const now = 1_893_456_000;
    const signature = await signWebhook(secret, String(now), eventId, body);
    await expect(verifyWebhook(secret, String(now - 301), eventId, signature, body, now)).resolves.toBe(false);
    await expect(verifyWebhook(secret, String(now + 301), eventId, signature, body, now)).resolves.toBe(false);
    await expect(verifyWebhook(secret, "not-a-time", eventId, signature, body, now)).resolves.toBe(false);
    await expect(verifyWebhook(secret, String(now), eventId, null, body, now)).resolves.toBe(false);
  });

  it("rejects signing secrets shorter than 32 characters", async () => {
    await expect(signWebhook("too-short", "1893456000", eventId, body))
      .rejects.toThrow("at least 32 characters");
    await expect(verifyWebhook("too-short", "1893456000", eventId, "sha256=" + "a".repeat(64), body, 1_893_456_000))
      .resolves.toBe(false);
  });

  it("rejects incorrect secrets and malformed signatures", async () => {
    const now = 1_893_456_000;
    const currentTimestamp = String(now);
    const signature = await signWebhook(secret, currentTimestamp, eventId, body);
    await expect(verifyWebhook("wrong-secret", currentTimestamp, eventId, signature, body, now)).resolves.toBe(false);
    await expect(verifyWebhook(secret, currentTimestamp, eventId, "sha256=xyz", body, now)).resolves.toBe(false);
  });
});
