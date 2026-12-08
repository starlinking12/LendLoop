import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery, query } from "./_generated/server";
import { requireCurrentUser } from "./lib/domain";
import { queueAutomationEvent } from "./lib/automation";
import { signWebhook } from "./lib/webhookSecurity";

const MAX_ATTEMPTS = 5;
const RETRY_DELAYS_MS = [1_000, 5_000, 30_000, 120_000] as const;
// Stays well under Convex's per-mutation limits on writes and scheduled calls.
const MAX_OVERDUE_BATCH = 500;
const RECEIPT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const forLoan = query({
  args: { loanId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new ConvexError("Loan not found");
    if (loan.borrowerId !== user._id && loan.lenderId !== user._id && user.role !== "admin") {
      throw new ConvexError("Not authorized to view automation activity");
    }
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", args.loanId))
      .order("desc")
      .collect();
    return events.map(({ _id, eventType, status, attempts, detail, createdAt, sentAt }) => ({
      _id,
      eventType,
      status,
      attempts,
      detail,
      createdAt,
      sentAt,
    }));
  },
});

export const getDeliveryPayload = internalQuery({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    if (!event) return null;
    const loan = await ctx.db.get(event.loanId);
    if (!loan) return null;
    const tool = await ctx.db.get(loan.toolId);
    return {
      eventId: event._id,
      attempt: event.attempts,
      eventType: event.eventType,
      loanId: event.loanId,
      recipientId: event.recipientId,
      toolName: tool?.name ?? "Removed listing",
      startDate: loan.startDate,
      endDate: loan.endDate,
    };
  },
});

export const beginAttempt = internalMutation({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    if (!event || event.status !== "pending" || event.attempts >= MAX_ATTEMPTS) {
      if (event && event.status === "pending" && event.attempts >= MAX_ATTEMPTS) {
        await ctx.db.patch(event._id, {
          status: "failed",
          detail: "retry-limit-reached",
          updatedAt: Date.now(),
        });
      }
      return null;
    }
    const attempts = event.attempts + 1;
    await ctx.db.patch(event._id, {
      status: "processing",
      attempts,
      detail: undefined,
      updatedAt: Date.now(),
    });
    return { attempts };
  },
});

export const recordDeliveryFailure = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    if (!event || event.status === "sent" || event.status === "failed") return "terminal" as const;
    const attempts = event.attempts;
    const terminal = attempts >= MAX_ATTEMPTS;
    const now = Date.now();
    await ctx.db.patch(event._id, {
      status: terminal ? "failed" : "pending",
      detail: args.reason.slice(0, 80),
      updatedAt: now,
    });
    if (!terminal) {
      await ctx.scheduler.runAfter(
        RETRY_DELAYS_MS[Math.min(Math.max(attempts - 1, 0), RETRY_DELAYS_MS.length - 1)],
        internal.automation.deliverEvent,
        { eventId: event._id },
      );
    }
    return terminal ? "failed" as const : "retrying" as const;
  },
});

export const retryIfUnacknowledged = internalMutation({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, args) => {
    const event = await ctx.db.get(args.eventId);
    if (!event || event.status !== "processing") return "already-acknowledged" as const;
    const terminal = event.attempts >= MAX_ATTEMPTS;
    await ctx.db.patch(event._id, {
      status: terminal ? "failed" : "pending",
      detail: terminal ? "acknowledgement-timeout" : "acknowledgement-pending",
      updatedAt: Date.now(),
    });
    if (!terminal) {
      await ctx.scheduler.runAfter(
        RETRY_DELAYS_MS[Math.min(Math.max(event.attempts - 1, 0), RETRY_DELAYS_MS.length - 1)],
        internal.automation.deliverEvent,
        { eventId: event._id },
      );
    }
    return terminal ? "failed" as const : "retrying" as const;
  },
});

export const acknowledge = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    attempt: v.number(),
    outcome: v.union(v.literal("sent"), v.literal("failed")),
    detail: v.optional(v.string()),
    receiptEventId: v.string(),
  },
  handler: async (ctx, args) => {
    const receipt = await ctx.db
      .query("integrationReceipts")
      .withIndex("by_source_and_event_id", (q) =>
        q.eq("source", "n8n-ack").eq("eventId", args.receiptEventId),
      )
      .unique();
    if (receipt) return { accepted: true, duplicate: true };

    const event = await ctx.db.get(args.eventId);
    if (!event) throw new ConvexError("Automation event not found");
    const now = Date.now();
    await ctx.db.insert("integrationReceipts", {
      source: "n8n-ack",
      eventId: args.receiptEventId,
      receivedAt: now,
      expiresAt: now + RECEIPT_TTL_MS,
    });

    if (event.status === "sent" || event.status === "failed" ||
        args.attempt !== event.attempts ||
        (event.status !== "processing" && event.status !== "pending")) {
      return { accepted: true, duplicate: true };
    }

    if (args.outcome === "sent") {
      await ctx.db.patch(event._id, {
        status: "sent",
        detail: undefined,
        sentAt: now,
        updatedAt: now,
      });
      return { accepted: true, duplicate: false };
    }

    const attempts = event.attempts;
    const terminal = attempts >= MAX_ATTEMPTS;
    await ctx.db.patch(event._id, {
      status: terminal ? "failed" : "pending",
      detail: (args.detail ?? "n8n-reported-failure").slice(0, 80),
      updatedAt: now,
    });
    if (!terminal) {
      await ctx.scheduler.runAfter(
        RETRY_DELAYS_MS[Math.min(Math.max(attempts - 1, 0), RETRY_DELAYS_MS.length - 1)],
        internal.automation.deliverEvent,
        { eventId: event._id },
      );
    }
    return { accepted: true, duplicate: false };
  },
});

export const claimOverdueBatch = internalMutation({
  args: {
    batchId: v.string(),
    today: v.string(),
  },
  handler: async (ctx, args) => {
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(args.today)
      ? new Date(`${args.today}T00:00:00.000Z`)
      : new Date(Number.NaN);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== args.today) {
      throw new ConvexError("Invalid batch date");
    }
    const prior = await ctx.db
      .query("integrationReceipts")
      .withIndex("by_source_and_event_id", (q) =>
        q.eq("source", "n8n-overdue").eq("eventId", args.batchId),
      )
      .unique();
    if (prior?.responseJson) {
      const cached = JSON.parse(prior.responseJson) as
        | Array<Record<string, unknown>>
        | { items: Array<Record<string, unknown>>; hasMore?: boolean };
      // Receipts written before `hasMore` existed hold a bare array.
      return Array.isArray(cached)
        ? { duplicate: true, items: cached, hasMore: false }
        : { duplicate: true, items: cached.items, hasMore: cached.hasMore ?? false };
    }

    const items: Array<{
      eventId: string;
      eventType: "overdue-reminder";
      loanId: string;
      recipientId: string;
      toolName: string;
      endDate: string;
    }> = [];

    // Walk the overdue loans in order, skipping any that already have today's
    // reminder, until the batch is full. A later batch on the same day (with
    // a new batch id) therefore picks up where this one stopped instead of
    // repeating the first loans.
    let hasMore = false;
    const overdue = ctx.db
      .query("borrowRequests")
      .withIndex("by_status_and_end_date", (q) =>
        q.eq("status", "approved").lt("endDate", args.today),
      );
    for await (const loan of overdue) {
      const eventKey = `overdue:${loan._id}:${args.today}:${loan.borrowerId}`;
      const existing = await ctx.db
        .query("automationEvents")
        .withIndex("by_event_key", (q) => q.eq("eventKey", eventKey))
        .unique();
      if (existing) continue;
      if (items.length >= MAX_OVERDUE_BATCH) {
        hasMore = true;
        break;
      }
      const eventId = await queueAutomationEvent(ctx, {
        eventKey,
        eventType: "overdue-reminder",
        loanId: loan._id,
        recipientId: loan.borrowerId,
        dispatch: false,
      });
      await ctx.scheduler.runAfter(60_000, internal.automation.deliverEvent, { eventId });
      const tool = await ctx.db.get(loan.toolId);
      items.push({
        eventId,
        eventType: "overdue-reminder",
        loanId: loan._id,
        recipientId: loan.borrowerId,
        toolName: tool?.name ?? "Removed listing",
        endDate: loan.endDate,
      });
    }

    const now = Date.now();
    await ctx.db.insert("integrationReceipts", {
      source: "n8n-overdue",
      eventId: args.batchId,
      receivedAt: now,
      expiresAt: now + RECEIPT_TTL_MS,
      responseJson: JSON.stringify({ items, hasMore }),
    });
    return { duplicate: false, items, hasMore };
  },
});

export const cleanupExpiredReceipts = internalMutation({
  args: { now: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const cutoff = args.now ?? Date.now();
    const expired = await ctx.db
      .query("integrationReceipts")
      .withIndex("by_expires_at", (q) => q.lt("expiresAt", cutoff))
      .take(500);
    for (const receipt of expired) {
      await ctx.db.delete(receipt._id);
    }
    return { deleted: expired.length, mayHaveMore: expired.length === 500 };
  },
});

export const requeueStaleDeliveries = internalMutation({
  args: { now: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const staleBefore = (args.now ?? Date.now()) - 120_000;
    const processing = await ctx.db
      .query("automationEvents")
      .withIndex("by_status", (q) => q.eq("status", "processing"))
      .take(500);
    let requeued = 0;
    let failed = 0;
    for (const event of processing) {
      if (event.updatedAt >= staleBefore) continue;
      if (event.attempts >= MAX_ATTEMPTS) {
        await ctx.db.patch(event._id, {
          status: "failed",
          detail: "stale-delivery-retry-limit",
          updatedAt: Date.now(),
        });
        failed += 1;
        continue;
      }
      await ctx.db.patch(event._id, {
        status: "pending",
        detail: "stale-delivery-requeued",
        updatedAt: Date.now(),
      });
      await ctx.scheduler.runAfter(0, internal.automation.deliverEvent, { eventId: event._id });
      requeued += 1;
    }
    return { requeued, failed, scanned: processing.length, mayHaveMore: processing.length === 500 };
  },
});

export const deliverEvent = internalAction({
  args: { eventId: v.id("automationEvents") },
  handler: async (ctx, args) => {
    const attempt = await ctx.runMutation(internal.automation.beginAttempt, args);
    if (!attempt) return;

    try {
      const payload = await ctx.runQuery(internal.automation.getDeliveryPayload, args);
      if (!payload) {
        await ctx.runMutation(internal.automation.recordDeliveryFailure, {
          eventId: args.eventId,
          reason: "event-payload-unavailable",
        });
        return;
      }

      const webhookUrl = process.env.N8N_WEBHOOK_URL;
      const secret = process.env.CONVEX_TO_N8N_HMAC_SECRET;
      if (!webhookUrl || !secret) {
        await ctx.runMutation(internal.automation.recordDeliveryFailure, {
          eventId: args.eventId,
          reason: "integration-not-configured",
        });
        return;
      }

      const body = JSON.stringify(payload);
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = await signWebhook(secret, timestamp, String(payload.eventId), body);
      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-lendloop-event-id": String(payload.eventId),
          "x-lendloop-timestamp": timestamp,
          "x-lendloop-signature": signature,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        await ctx.runMutation(internal.automation.recordDeliveryFailure, {
          eventId: args.eventId,
          reason: `webhook-http-${response.status}`,
        });
        return;
      }
      await ctx.scheduler.runAfter(30_000, internal.automation.retryIfUnacknowledged, args);
    } catch {
      await ctx.runMutation(internal.automation.recordDeliveryFailure, {
        eventId: args.eventId,
        reason: "webhook-delivery-error",
      });
    }
  },
});
