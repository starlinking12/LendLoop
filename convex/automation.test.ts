import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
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
  return { loanId, borrowerClerkId };
}

describe("automation events and signed integration receipts", () => {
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
    expect(replay).toEqual({ duplicate: true, items: first.items });
    const events = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    expect(events).toHaveLength(1);
  });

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
    const { loanId, borrowerClerkId } = await seedOverdueLoan(t, "2099-04-01");
    const recipientId = await t.run((ctx) =>
      ctx.db.query("users").withIndex("by_clerk_id", (q) => q.eq("clerkId", borrowerClerkId)).unique(),
    );
    const eventId = await t.run((ctx) => ctx.db.insert("automationEvents", {
      eventKey: "retry-event", kind: "request-notification", eventType: "request-created",
      loanId, recipientId: recipientId!._id, status: "processing", attempts: 1, createdAt: 1, updatedAt: 1,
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
