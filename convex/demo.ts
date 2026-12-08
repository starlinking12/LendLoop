import { ConvexError } from "convex/values";
import { internalMutation } from "./_generated/server";

// Sample listings so a fresh marketplace is not empty. Everything here is
// owned by one clearly named demo account and every name starts with
// DEMO_PREFIX. No real person's data is involved.
//
//   seed:   npx convex run --prod demo:seed
//   remove: npx convex run --prod demo:clear
export const DEMO_CLERK_ID = "lendloop-demo-account";
export const DEMO_PREFIX = "[Demo] ";
const DEMO_NOTE = "Sample listing for demonstration only. Not a real item and cannot be borrowed.";

const DEMO_TOOLS = [
  { name: "Cordless drill and bit set", category: "power-tools", condition: "excellent" },
  { name: "Garden hedge trimmer", category: "garden", condition: "good" },
  { name: "Two-person camping tent", category: "camping", condition: "good" },
] as const;

export const seed = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let demo = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", DEMO_CLERK_ID))
      .unique();
    const demoId =
      demo?._id ??
      (await ctx.db.insert("users", {
        clerkId: DEMO_CLERK_ID,
        role: "user",
        displayName: "LendLoop Demo",
        trustedLender: false,
        createdAt: now,
        updatedAt: now,
      }));
    demo = await ctx.db.get(demoId);
    const existing = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", demoId))
      .collect();
    let created = 0;
    for (const tool of DEMO_TOOLS) {
      const name = DEMO_PREFIX + tool.name;
      if (existing.some((row) => row.name === name && row.removedAt === undefined)) continue;
      await ctx.db.insert("tools", {
        ownerId: demoId,
        name,
        category: tool.category,
        condition: tool.condition,
        description: DEMO_NOTE,
        createdAt: now + created,
        updatedAt: now,
      });
      created += 1;
    }
    return { created };
  },
});

export const clear = internalMutation({
  args: {},
  handler: async (ctx) => {
    const demo = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", DEMO_CLERK_ID))
      .unique();
    if (!demo) return { removedTools: 0 };
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", demo._id))
      .collect();
    for (const tool of tools) {
      const requests = await ctx.db
        .query("borrowRequests")
        .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
        .collect();
      for (const request of requests) await ctx.db.delete(request._id);
      await ctx.db.delete(tool._id);
    }
    await ctx.db.delete(demo._id);
    return { removedTools: tools.length };
  },
});

export function assertNotDemoOwner(ownerClerkId: string) {
  if (ownerClerkId === DEMO_CLERK_ID) {
    throw new ConvexError("This is a sample listing and cannot be requested");
  }
}
