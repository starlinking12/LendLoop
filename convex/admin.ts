import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./lib/domain";

export const listUsers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const users = await ctx.db.query("users").collect();
    return users.map((user) => ({
      userId: user._id,
      displayName: user.displayName ?? "Neighbor",
      role: user.role,
      trustedLender: user.trustedLender,
    }));
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get(args.userId);
    if (!user) throw new ConvexError("User not found");
    await ctx.db.patch(user._id, { trustedLender: args.trusted, updatedAt: Date.now() });
    return { userId: user._id, trustedLender: args.trusted };
  },
});
