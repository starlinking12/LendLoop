import type { MutationCtx } from "../_generated/server";
import { internal } from "../_generated/api";

export type AutomationEventType =
  | "request-created"
  | "request-approved"
  | "request-declined"
  | "loan-returned"
  | "overdue-reminder";

export async function queueAutomationEvent(
  ctx: MutationCtx,
  args: {
    eventKey: string;
    eventType: AutomationEventType;
    loanId: import("../_generated/dataModel").Id<"borrowRequests">;
    recipientId: import("../_generated/dataModel").Id<"users">;
    dispatch?: boolean;
  },
) {
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_event_key", (q) => q.eq("eventKey", args.eventKey))
    .unique();
  if (existing) return existing._id;

  const kind = args.eventType === "overdue-reminder"
    ? "overdue-reminder" as const
    : "request-notification" as const;
  const now = Date.now();
  const eventId = await ctx.db.insert("automationEvents", {
    eventKey: args.eventKey,
    kind,
    eventType: args.eventType,
    loanId: args.loanId,
    recipientId: args.recipientId,
    status: "pending",
    attempts: 0,
    createdAt: now,
    updatedAt: now,
  });

  if (args.dispatch !== false) {
    await ctx.scheduler.runAfter(0, internal.automation.deliverEvent, { eventId });
  }
  return eventId;
}
