import { mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { isInitialAdmin } from "./lib/admin";
import { requireIdentity } from "./lib/auth";

type Viewer = {
  role: "admin" | "user";
  displayName?: string;
  trustedLender: boolean;
};

function toViewer(user: Doc<"users">): Viewer {
  return {
    role: user.role,
    displayName: user.displayName,
    trustedLender: user.trustedLender,
  };
}

function normalizeDisplayName(name: string | undefined): string | undefined {
  const displayName = name?.trim().slice(0, 80);
  return displayName || undefined;
}

export const ensureCurrentUser = mutation({
  args: {},
  handler: async (ctx): Promise<Viewer> => {
    const identity = await requireIdentity(ctx);
    const now = Date.now();
    const displayName = normalizeDisplayName(identity.name);
    const role = isInitialAdmin(identity.subject) ? "admin" : "user";
    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (!existing) {
      const userId = await ctx.db.insert("users", {
        clerkId: identity.subject,
        role,
        displayName,
        trustedLender: false,
        createdAt: now,
        updatedAt: now,
      });
      const created = await ctx.db.get(userId);
      if (!created) {
        throw new Error("Failed to provision user");
      }
      return toViewer(created);
    }

    // A missing identity name must not wipe a name stored earlier: patching
    // `displayName: undefined` would delete the field.
    const displayNameChanged =
      displayName !== undefined && existing.displayName !== displayName;
    if (existing.role !== role || displayNameChanged) {
      await ctx.db.patch(existing._id, {
        role,
        ...(displayNameChanged ? { displayName } : {}),
        updatedAt: now,
      });
      const updated = await ctx.db.get(existing._id);
      if (!updated) {
        throw new Error("Failed to update user");
      }
      return toViewer(updated);
    }

    return toViewer(existing);
  },
});

export const viewer = query({
  args: {},
  handler: async (ctx): Promise<Viewer | null> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      return null;
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();
    return user ? toViewer(user) : null;
  },
});
