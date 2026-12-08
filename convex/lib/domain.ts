import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { requireIdentity } from "./auth";

type DbContext = Pick<QueryCtx, "auth" | "db"> | Pick<MutationCtx, "auth" | "db">;

export async function requireCurrentUser(ctx: DbContext) {
  const identity = await requireIdentity(ctx);
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();

  if (!user) {
    throw new ConvexError("Account setup required");
  }

  return user;
}

export async function requireAdmin(ctx: DbContext) {
  const user = await requireCurrentUser(ctx);
  if (user.role !== "admin") {
    throw new ConvexError("Admin access required");
  }
  return user;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Dates are plain calendar strings picked in the neighbor's own time zone, but
 * the server clock is UTC. Local "today" is never more than a day behind UTC
 * today, so anything earlier than UTC today minus one day is certainly in the
 * past everywhere, while a neighbor west of UTC is not wrongly rejected for
 * picking their own today.
 */
export function earliestValidToday(now = Date.now()) {
  return new Date(now - DAY_MS).toISOString().slice(0, 10);
}

/** True once a date range has certainly ended in every time zone. */
export function hasEnded(endDate: string, now = Date.now()) {
  return endDate < earliestValidToday(now);
}

export function validateDateRange(startDate: string, endDate: string) {
  const isRealDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };

  if (!isRealDate(startDate) || !isRealDate(endDate)) {
    throw new ConvexError("Dates must be valid calendar date strings (YYYY-MM-DD)");
  }
  if (endDate < startDate) {
    throw new ConvexError("End date must be on or after the start date");
  }
  if (startDate < earliestValidToday()) {
    throw new ConvexError("Start date cannot be in the past");
  }
}

export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
) {
  return aStart <= bEnd && aEnd >= bStart;
}
