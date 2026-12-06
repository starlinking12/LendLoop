import { describe, expect, it } from "vitest";
import { authenticateN8nRequest, parseAcknowledgementRequest, parseOverdueBatchRequest } from "./httpIntegration";
import { signWebhook } from "./webhookSecurity";

const secret = "test-only-secret-that-is-long-enough-for-hmac";
async function signedHeaders(eventId: string, body: string) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await signWebhook(secret, timestamp, eventId, body);
  return new Headers({
    "x-lendloop-event-id": eventId,
    "x-lendloop-timestamp": timestamp,
    "x-lendloop-signature": signature,
  });
}

describe("n8n HTTP boundary validation", () => {
  it("authenticates exact raw bodies and rejects oversized or modified requests", async () => {
    const body = JSON.stringify({ eventId: "event_12345678", outcome: "sent", attempt: 1 });
    const headers = await signedHeaders("event_12345678", body);
    await expect(authenticateN8nRequest(headers, body, secret)).resolves.toBe(true);
    await expect(authenticateN8nRequest(headers, body + " ", secret)).resolves.toBe(false);
    await expect(authenticateN8nRequest(headers, body, "wrong-secret-that-is-also-long-enough")).resolves.toBe(false);
  });

  it("accepts only a small JSON overdue batch request with a date-bound event ID", () => {
    expect(parseOverdueBatchRequest("{}", "overdue-batch-2099-04-05"))
      .toEqual({ batchId: "overdue-batch-2099-04-05" });
    expect(parseOverdueBatchRequest("not-json", "overdue-batch-2099-04-05")).toBeNull();
    expect(parseOverdueBatchRequest("[]", "overdue-batch-2099-04-05")).toBeNull();
    expect(parseOverdueBatchRequest("{}", "other-event-2099-04-05")).toBeNull();
    expect(parseOverdueBatchRequest("{}", "overdue-batch-2099-02-30")).toBeNull();
    expect(parseOverdueBatchRequest("x".repeat(4097), "overdue-batch-2099-04-05")).toBeNull();
  });

  it("validates acknowledgement identity, attempt, outcome, detail, and body size", () => {
    const body = JSON.stringify({ eventId: "event_12345678", attempt: 2, outcome: "sent" });
    expect(parseAcknowledgementRequest(body, "event_12345678")).toEqual({
      eventId: "event_12345678", attempt: 2, outcome: "sent", detail: undefined,
    });
    expect(parseAcknowledgementRequest(body, "different_event")).toBeNull();
    expect(parseAcknowledgementRequest(JSON.stringify({ eventId: "event_12345678", attempt: -1, outcome: "sent" }), "event_12345678")).toBeNull();
    expect(parseAcknowledgementRequest(JSON.stringify({ eventId: "event_12345678", attempt: 1, outcome: "unknown" }), "event_12345678")).toBeNull();
    expect(parseAcknowledgementRequest(JSON.stringify({ eventId: "event_12345678", attempt: 1, outcome: "failed", detail: "arbitrary error\n" }), "event_12345678")).toBeNull();
    expect(parseAcknowledgementRequest("x".repeat(4097), "event_12345678")).toBeNull();
  });
});
