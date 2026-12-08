import { assertNotDemoOwner } from "./demo";
import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { datesOverlap, hasEnded, requireAdmin, requireCurrentUser, validateDateRange } from "./lib/domain";
import { queueAutomationEvent } from "./lib/automation";

// Abuse guard: a borrower can only have this many open requests at once, so
// one account cannot spam every lender on the shelf.
export const MAX_PENDING_REQUESTS_PER_BORROWER = 20;

export const create = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const borrower = await requireCurrentUser(ctx);
    validateDateRange(args.startDate, args.endDate);

    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt !== undefined) {
      throw new ConvexError("Tool is not available");
    }
    if (tool.ownerId === borrower._id) {
      throw new ConvexError("You cannot request your own tool");
    }
    const owner = await ctx.db.get(tool.ownerId);
    if (owner) assertNotDemoOwner(owner.clerkId);

    const myRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", borrower._id))
      .collect();
    const pending = myRequests.filter((request) => request.status === "pending").length;
    if (pending >= MAX_PENDING_REQUESTS_PER_BORROWER) {
      throw new ConvexError(`Too many open requests (${MAX_PENDING_REQUESTS_PER_BORROWER} pending). Wait for answers before sending more.`);
    }

    const existing = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
      .collect();
    const overlaps = existing.some((request) =>
      (request.status === "pending" || request.status === "approved") &&
      datesOverlap(args.startDate, args.endDate, request.startDate, request.endDate),
    );
    if (overlaps) {
      throw new ConvexError("Requested date range overlaps an existing pending or approved request");
    }

    const now = Date.now();
    const requestId = await ctx.db.insert("borrowRequests", {
      toolId: tool._id,
      borrowerId: borrower._id,
      lenderId: tool.ownerId,
      startDate: args.startDate,
      endDate: args.endDate,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    await queueAutomationEvent(ctx, {
      eventKey: `${requestId}:request-created:${tool.ownerId}`,
      eventType: "request-created",
      loanId: requestId,
      recipientId: tool.ownerId,
    });
    return requestId;
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .collect();
    return Promise.all(requests.map(async (request) => {
      const tool = await ctx.db.get(request.toolId);
      return { ...request, toolName: tool?.name ?? "Removed listing" };
    }));
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    const requests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_lender", (q) => q.eq("lenderId", user._id))
      .order("desc")
      .collect();
    return Promise.all(requests.map(async (request) => {
      const tool = await ctx.db.get(request.toolId);
      return { ...request, toolName: tool?.name ?? "Removed listing" };
    }));
  },
});

export const approve = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found");
    if (request.lenderId !== user._id) {
      throw new ConvexError("Not authorized to approve this request");
    }
    if (request.status !== "pending") {
      throw new ConvexError("Only pending requests can be approved");
    }
    if (hasEnded(request.endDate)) {
      throw new ConvexError("These dates have already passed. Ask the borrower to send a new request.");
    }
    const tool = await ctx.db.get(request.toolId);
    if (!tool || tool.removedAt !== undefined) {
      throw new ConvexError("Tool is no longer available");
    }

    const otherRequests = await ctx.db
      .query("borrowRequests")
      .withIndex("by_tool", (q) => q.eq("toolId", request.toolId))
      .collect();
    const conflict = otherRequests.some((other) =>
      other._id !== request._id &&
      other.status === "approved" &&
      datesOverlap(request.startDate, request.endDate, other.startDate, other.endDate),
    );
    if (conflict) {
      throw new ConvexError("An approved loan already overlaps this date range");
    }

    await ctx.db.patch(request._id, { status: "approved", updatedAt: Date.now() });
    await queueAutomationEvent(ctx, {
      eventKey: `${request._id}:request-approved:${request.borrowerId}`,
      eventType: "request-approved",
      loanId: request._id,
      recipientId: request.borrowerId,
    });
    return "approved" as const;
  },
});

export const decline = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found");
    if (request.lenderId !== user._id) {
      throw new ConvexError("Not authorized to decline this request");
    }
    if (request.status !== "pending") {
      throw new ConvexError("Only pending requests can be declined");
    }
    await ctx.db.patch(request._id, { status: "declined", updatedAt: Date.now() });
    await queueAutomationEvent(ctx, {
      eventKey: `${request._id}:request-declined:${request.borrowerId}`,
      eventType: "request-declined",
      loanId: request._id,
      recipientId: request.borrowerId,
    });
    return "declined" as const;
  },
});

export const markReturned = mutation({
  args: { requestId: v.id("borrowRequests") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const request = await ctx.db.get(args.requestId);
    if (!request) throw new ConvexError("Request not found");
    const isParticipant = request.borrowerId === user._id || request.lenderId === user._id;
    if (!isParticipant && user.role !== "admin") {
      throw new ConvexError("Not authorized to mark this loan returned");
    }
    if (request.status !== "approved") {
      throw new ConvexError("Only approved loans can be marked returned");
    }
    const now = Date.now();
    await ctx.db.patch(request._id, {
      status: "returned",
      returnedAt: now,
      updatedAt: now,
    });
    for (const recipientId of new Set([request.borrowerId, request.lenderId])) {
      if (recipientId === user._id) continue;
      await queueAutomationEvent(ctx, {
        eventKey: `${request._id}:loan-returned:${recipientId}`,
        eventType: "loan-returned",
        loanId: request._id,
        recipientId,
      });
    }
    return "returned" as const;
  },
});

export const allForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const requests = await ctx.db.query("borrowRequests").order("desc").collect();
    return Promise.all(requests.map(async (request) => {
      const tool = await ctx.db.get(request.toolId);
      return { ...request, toolName: tool?.name ?? "Removed listing" };
    }));
  },
});
