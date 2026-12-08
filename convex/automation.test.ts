import { convexTest } from "convex-test";
import { describe, expect, it, vi } from "vitest";
import { internal, api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
let seedCounter = 0;

async function seedOverdueLoan(t: ReturnType<typeof convexTest>, endDate: string, status: "approved" | "returned" = "approved") {
  seedCounter += 1;
  const lenderClerkId = `lender-${seedCounter}`;
  const borrowerClerkId = `borrower-${seedCounter}`;
  const lenderId = await t.run((ctx) => ctx.db.insert("users", {
    clerkId: lenderClerkId, role: "user", trustedLender: false, createdAt: 1, updatedAt: 1,
  }));
  const borrowerId = await t.run((ctx) => ctx.db.insert("users", {
    clerkId: borrowerClerkId, role: "user", trustedLender: false, createdAt: 1, updatedAt: 1,
  }));
  const toolId = await t.run((ctx) => ctx.db.insert("tools", {
    ownerId: lenderId, name: "Lawn mower", category: "garden", condition: "good",
    description: "", createdAt: 1, updatedAt: 1,
  }));
  const loanId = await t.run((ctx) => ctx.db.insert("borrowRequests", {
    toolId, borrowerId, lenderId, startDate: "2099-01-01", endDate,
    status, createdAt: 1, updatedAt: 1,
  }));
  return { loanId, borrowerClerkId, borrowerId };
}

async function seedEvent(
  t: ReturnType<typeof convexTest>,
  status: "pending" | "processing" | "sent" | "failed" = "pending",
  attempts = 0,
) {
  const { loanId, borrowerClerkId, borrowerId } = await seedOverdueLoan(t, "2099-04-01");
  const eventId = await t.run((ctx) => ctx.db.insert("automationEvents", {
    eventKey: `event:${borrowerClerkId}:${status}:${attempts}`,
    kind: "request-notification",
    eventType: "request-created",
    loanId,
    recipientId: borrowerId,
    status,
    attempts,
    createdAt: 1,
    updatedAt: 1,
  }));
  return { eventId, loanId };
}

describe("automation events and signed integration receipts", () => {
  it("builds minimal delivery payloads and handles missing event or loan records", async () => {
    const t = convexTest(schema, modules);
    const { eventId, loanId } = await seedEvent(t);
    await expect(t.query(internal.automation.getDeliveryPayload, { eventId }))
      .resolves.toMatchObject({ eventId, attempt: 0, toolName: "Lawn mower", loanId });
    await t.run((ctx) => ctx.db.delete(loanId));
    await expect(t.query(internal.automation.getDeliveryPayload, { eventId })).resolves.toBeNull();
    const missingId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("automationEvents", {
        eventKey: "deleted-event", kind: "request-notification", eventType: "request-created",
        loanId, recipientId: (await ctx.db.query("users").first())!._id,
        status: "pending", attempts: 0, createdAt: 1, updatedAt: 1,
      });
      await ctx.db.delete(id);
      return id;
    });
    await expect(t.query(internal.automation.getDeliveryPayload, { eventId: missingId })).resolves.toBeNull();
  });

  it("guards delivery attempts and marks exhausted pending events failed", async () => {
    const t = convexTest(schema, modules);
    const { eventId } = await seedEvent(t);
    await expect(t.mutation(internal.automation.beginAttempt, { eventId })).resolves.toEqual({ attempts: 1 });
    await expect(t.mutation(internal.automation.beginAttempt, { eventId })).resolves.toBeNull();
    const exhausted = await seedEvent(t, "pending", 5);
    await expect(t.mutation(internal.automation.beginAttempt, { eventId: exhausted.eventId })).resolves.toBeNull();
    const stored = await t.run((ctx) => ctx.db.get(exhausted.eventId));
    expect(stored?.status).toBe("failed");
    const missing = await t.run(async (ctx) => {
      const id = await ctx.db.insert("automationEvents", {
        eventKey: "missing-event", kind: "request-notification", eventType: "request-created",
        loanId: exhausted.loanId, recipientId: (await ctx.db.query("users").first())!._id,
        status: "pending", attempts: 0, createdAt: 1, updatedAt: 1,
      });
      await ctx.db.delete(id);
      return id;
    });
    await expect(t.mutation(internal.automation.beginAttempt, { eventId: missing })).resolves.toBeNull();
  });

  it("records delivery failures, retries pending events, and stops at the retry limit", async () => {
    const t = convexTest(schema, modules);
    const retryable = await seedEvent(t, "processing", 1);
    await expect(t.mutation(internal.automation.recordDeliveryFailure, {
      eventId: retryable.eventId, reason: "network-failure",
    })).resolves.toBe("retrying");
    const retryableStored = await t.run((ctx) => ctx.db.get(retryable.eventId));
    expect(retryableStored?.status).toBe("pending");

    const exhausted = await seedEvent(t, "processing", 5);
    await expect(t.mutation(internal.automation.recordDeliveryFailure, {
      eventId: exhausted.eventId, reason: "network-failure",
    })).resolves.toBe("failed");
    const terminal = await seedEvent(t, "sent", 1);
    await expect(t.mutation(internal.automation.recordDeliveryFailure, {
      eventId: terminal.eventId, reason: "ignored",
    })).resolves.toBe("terminal");
  });

  it("retries missing acknowledgements and makes terminal timeouts visible", async () => {
    const t = convexTest(schema, modules);
    const retryable = await seedEvent(t, "processing", 1);
    await expect(t.mutation(internal.automation.retryIfUnacknowledged, {
      eventId: retryable.eventId,
    })).resolves.toBe("retrying");
    const pending = await t.run((ctx) => ctx.db.get(retryable.eventId));
    expect(pending?.status).toBe("pending");

    const exhausted = await seedEvent(t, "processing", 5);
    await expect(t.mutation(internal.automation.retryIfUnacknowledged, {
      eventId: exhausted.eventId,
    })).resolves.toBe("failed");
    const sent = await seedEvent(t, "sent", 1);
    await expect(t.mutation(internal.automation.retryIfUnacknowledged, {
      eventId: sent.eventId,
    })).resolves.toBe("already-acknowledged");
  });

  it("records missing integration configuration without exposing secrets", async () => {
    const t = convexTest(schema, modules);
    const { eventId } = await seedEvent(t);
    vi.stubEnv("N8N_WEBHOOK_URL", "");
    vi.stubEnv("CONVEX_TO_N8N_HMAC_SECRET", "");
    try {
      await t.action(internal.automation.deliverEvent, { eventId });
    } finally {
      vi.unstubAllEnvs();
    }
    const stored = await t.run((ctx) => ctx.db.get(eventId));
    expect(stored).toMatchObject({ status: "pending", attempts: 1, detail: "integration-not-configured" });
  });

  it("retries failed HTTP handoffs and leaves successful handoffs awaiting an acknowledgement", async () => {
    const t = convexTest(schema, modules);
    const failed = await seedEvent(t);
    vi.stubEnv("N8N_WEBHOOK_URL", "http://localhost:5678/webhook/lendloop-event");
    vi.stubEnv("CONVEX_TO_N8N_HMAC_SECRET", "test-only-secret-that-is-long-enough-for-hmac");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 503 }));
    try {
      await t.action(internal.automation.deliverEvent, { eventId: failed.eventId });
    } finally {
      fetchSpy.mockRestore();
      vi.unstubAllEnvs();
    }
    const failedStored = await t.run((ctx) => ctx.db.get(failed.eventId));
    expect(failedStored).toMatchObject({ status: "pending", attempts: 1, detail: "webhook-http-503" });

    const accepted = await seedEvent(t);
    vi.stubEnv("N8N_WEBHOOK_URL", "http://localhost:5678/webhook/lendloop-event");
    vi.stubEnv("CONVEX_TO_N8N_HMAC_SECRET", "test-only-secret-that-is-long-enough-for-hmac");
    const successSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    try {
      await t.action(internal.automation.deliverEvent, { eventId: accepted.eventId });
      expect(successSpy).toHaveBeenCalledWith(
        "http://localhost:5678/webhook/lendloop-event",
        expect.objectContaining({ method: "POST", headers: expect.objectContaining({ "x-lendloop-event-id": expect.any(String) }) }),
      );
    } finally {
      successSpy.mockRestore();
      vi.unstubAllEnvs();
    }
    const acceptedStored = await t.run((ctx) => ctx.db.get(accepted.eventId));
    expect(acceptedStored).toMatchObject({ status: "processing", attempts: 1 });
  });

  it("recovers stale in-flight deliveries and leaves recent attempts untouched", async () => {
    const t = convexTest(schema, modules);
    const stale = await seedEvent(t, "processing", 2);
    const exhausted = await seedEvent(t, "processing", 5);
    const recent = await seedEvent(t, "processing", 1);
    await t.run((ctx) => ctx.db.patch(recent.eventId, { updatedAt: 150_000 }));
    await expect(t.mutation(internal.automation.requeueStaleDeliveries, { now: 200_000 }))
      .resolves.toMatchObject({ requeued: 1, failed: 1, scanned: 3, mayHaveMore: false });
    const staleStored = await t.run((ctx) => ctx.db.get(stale.eventId));
    const exhaustedStored = await t.run((ctx) => ctx.db.get(exhausted.eventId));
    const recentStored = await t.run((ctx) => ctx.db.get(recent.eventId));
    expect(staleStored?.status).toBe("pending");
    expect(exhaustedStored).toMatchObject({ status: "failed", detail: "stale-delivery-retry-limit" });
    expect(recentStored?.status).toBe("processing");
  });

  it("records unavailable event payloads and network exceptions without exposing details", async () => {
    const t = convexTest(schema, modules);
    const unavailable = await seedEvent(t);
    await t.run((ctx) => ctx.db.delete(unavailable.loanId));
    vi.stubEnv("N8N_WEBHOOK_URL", "http://localhost:5678/webhook/lendloop-event");
    vi.stubEnv("CONVEX_TO_N8N_HMAC_SECRET", "test-only-secret-that-is-long-enough-for-hmac");
    try {
      await t.action(internal.automation.deliverEvent, { eventId: unavailable.eventId });
    } finally {
      vi.unstubAllEnvs();
    }
    const unavailableStored = await t.run((ctx) => ctx.db.get(unavailable.eventId));
    expect(unavailableStored).toMatchObject({ status: "pending", detail: "event-payload-unavailable" });

    const network = await seedEvent(t);
    vi.stubEnv("N8N_WEBHOOK_URL", "http://localhost:5678/webhook/lendloop-event");
    vi.stubEnv("CONVEX_TO_N8N_HMAC_SECRET", "test-only-secret-that-is-long-enough-for-hmac");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("private endpoint details"));
    try {
      await t.action(internal.automation.deliverEvent, { eventId: network.eventId });
    } finally {
      fetchSpy.mockRestore();
      vi.unstubAllEnvs();
    }
    const networkStored = await t.run((ctx) => ctx.db.get(network.eventId));
    expect(networkStored).toMatchObject({ status: "pending", detail: "webhook-delivery-error" });
    expect(networkStored?.detail).not.toContain("private");
  });

  it("creates one overdue reminder per loan and UTC day, and returns the same batch on replay", async () => {
    const t = convexTest(schema, modules);
    const overdue = await seedOverdueLoan(t, "2099-04-01");
    await seedOverdueLoan(t, "2099-04-10");
    await seedOverdueLoan(t, "2099-04-01", "returned");

    const first = await t.mutation(internal.automation.claimOverdueBatch, {
      batchId: "overdue-batch-2099-04-05",
      today: "2099-04-05",
    });
    const replay = await t.mutation(internal.automation.claimOverdueBatch, {
      batchId: "overdue-batch-2099-04-05",
      today: "2099-04-05",
    });

    expect(first.duplicate).toBe(false);
    expect(first.items).toHaveLength(1);
    expect(first.items[0]).toMatchObject({ loanId: overdue.loanId, eventType: "overdue-reminder", endDate: "2099-04-01" });
    expect(replay).toEqual({ duplicate: true, items: first.items, hasMore: false });
    const events = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    expect(events).toHaveLength(1);
  });

  it("works through more overdue loans than one batch holds, without repeating any", async () => {
    const t = convexTest(schema, modules);
    const total = 503;
    await t.run(async (ctx) => {
      const lenderId = await ctx.db.insert("users", { clerkId: "bulk-lender", role: "user", trustedLender: false, createdAt: 1, updatedAt: 1 });
      const borrowerId = await ctx.db.insert("users", { clerkId: "bulk-borrower", role: "user", trustedLender: false, createdAt: 1, updatedAt: 1 });
      const toolId = await ctx.db.insert("tools", { ownerId: lenderId, name: "Ladder", category: "diy", condition: "good", description: "", createdAt: 1, updatedAt: 1 });
      for (let i = 0; i < total; i++) {
        await ctx.db.insert("borrowRequests", { toolId, borrowerId, lenderId, startDate: "2099-01-01", endDate: "2099-04-01", status: "approved", createdAt: 1, updatedAt: 1 });
      }
    });

    const first = await t.mutation(internal.automation.claimOverdueBatch, { batchId: "overdue-batch-a", today: "2099-04-05" });
    const second = await t.mutation(internal.automation.claimOverdueBatch, { batchId: "overdue-batch-b", today: "2099-04-05" });
    const third = await t.mutation(internal.automation.claimOverdueBatch, { batchId: "overdue-batch-c", today: "2099-04-05" });

    expect(first.items).toHaveLength(500);
    expect(first.hasMore).toBe(true);
    expect(second.items).toHaveLength(3);
    expect(second.hasMore).toBe(false);
    expect(third.items).toHaveLength(0);
    const loanIds = new Set([...first.items, ...second.items].map((item) => item.loanId));
    expect(loanIds.size).toBe(total);
  }, 60_000);

  it("records acknowledgements exactly once and transitions the event to sent", async () => {
    const t = convexTest(schema, modules);
    const { loanId } = await seedOverdueLoan(t, "2099-04-01");
    const eventId = await t.run(async (ctx) => {
      const recipient = await ctx.db.query("users").first();
      return ctx.db.insert("automationEvents", {
        eventKey: "loan:event:recipient", kind: "request-notification", eventType: "request-created",
        loanId, recipientId: recipient!._id,
        status: "processing", attempts: 1, createdAt: 1, updatedAt: 1,
      });
    });
    const args = {
      eventId,
      attempt: 1,
      outcome: "sent" as const,
      receiptEventId: `${eventId}:1`,
    };
    await expect(t.mutation(internal.automation.acknowledge, args)).resolves.toMatchObject({
      accepted: true, duplicate: false,
    });
    await expect(t.mutation(internal.automation.acknowledge, args)).resolves.toMatchObject({
      accepted: true, duplicate: true,
    });
    const stored = await t.run((ctx) => ctx.db.get(eventId));
    expect(stored?.status).toBe("sent");
    const receipts = await t.run((ctx) => ctx.db.query("integrationReceipts").collect());
    expect(receipts).toHaveLength(1);
  });

  it("retries a failed delivery with a bounded state transition", async () => {
    const t = convexTest(schema, modules);
    const { loanId, borrowerId } = await seedOverdueLoan(t, "2099-04-01");
    const eventId = await t.run((ctx) => ctx.db.insert("automationEvents", {
      eventKey: "retry-event", kind: "request-notification", eventType: "request-created",
      loanId, recipientId: borrowerId, status: "processing", attempts: 1, createdAt: 1, updatedAt: 1,
    }));
    await expect(t.mutation(internal.automation.acknowledge, {
      eventId, attempt: 1, outcome: "failed", detail: "mock-provider-error", receiptEventId: `${eventId}:1`,
    })).resolves.toMatchObject({ accepted: true, duplicate: false });
    const stored = await t.run((ctx) => ctx.db.get(eventId));
    expect(stored?.status).toBe("pending");
    expect(stored?.detail).toBe("mock-provider-error");

    await expect(t.mutation(internal.automation.beginAttempt, { eventId })).resolves.toMatchObject({ attempts: 2 });
    await expect(t.mutation(internal.automation.acknowledge, {
      eventId, attempt: 2, outcome: "sent", receiptEventId: `${eventId}:2`,
    })).resolves.toMatchObject({ accepted: true, duplicate: false });
    const delivered = await t.run((ctx) => ctx.db.get(eventId));
    expect(delivered?.status).toBe("sent");
  });

  it("deletes expired integration receipts in a bounded cleanup batch", async () => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      await ctx.db.insert("integrationReceipts", {
        source: "n8n-ack", eventId: "expired-receipt", receivedAt: 1, expiresAt: 10,
      });
      await ctx.db.insert("integrationReceipts", {
        source: "n8n-ack", eventId: "active-receipt", receivedAt: 1, expiresAt: 20_000,
      });
    });
    await expect(t.mutation(internal.automation.cleanupExpiredReceipts, { now: 100 }))
      .resolves.toMatchObject({ deleted: 1, mayHaveMore: false });
    const remaining = await t.run((ctx) => ctx.db.query("integrationReceipts").collect());
    expect(remaining.map((receipt) => receipt.eventId)).toEqual(["active-receipt"]);
  });

  it("exposes automation activity only to loan participants or admins", async () => {
    const t = convexTest(schema, modules);
    const { loanId, borrowerClerkId } = await seedOverdueLoan(t, "2099-04-01");
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        clerkId: "stranger", role: "user", trustedLender: false, createdAt: 1, updatedAt: 1,
      });
      const recipient = await ctx.db.query("users").first();
      await ctx.db.insert("automationEvents", {
        eventKey: "activity-event", kind: "request-notification", eventType: "request-created",
        loanId, recipientId: recipient!._id,
        status: "sent", attempts: 1, createdAt: 1, updatedAt: 1, sentAt: 2,
      });
    });
    await expect(t.withIdentity({ subject: "stranger" }).query(api.automation.forLoan, { loanId }))
      .rejects.toThrow("Not authorized");
    await expect(t.withIdentity({ subject: borrowerClerkId }).query(api.automation.forLoan, { loanId }))
      .resolves.toMatchObject([{ eventType: "request-created", status: "sent" }]);
  });
});
