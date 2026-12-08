import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireCurrentUser, requireAdmin } from "./lib/domain";

const toolFields = {
  name: v.string(),
  category: v.union(
    v.literal("power-tools"), v.literal("garden"), v.literal("kitchen"),
    v.literal("camping"), v.literal("diy"), v.literal("other"),
  ),
  condition: v.union(
    v.literal("new"), v.literal("excellent"), v.literal("good"), v.literal("well-used"),
  ),
  description: v.string(),
};

// Abuse guards: bound what one account can write so a compromised or
// scripted account cannot flood the catalog or a lender's inbox.
export const MAX_ACTIVE_LISTINGS_PER_OWNER = 50;

function normalizeTool(input: {
  name: string;
  description: string;
}) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80) {
    throw new ConvexError("Tool name must be between 2 and 80 characters");
  }
  if (description.length > 500) {
    throw new ConvexError("Description must be 500 characters or fewer");
  }
  return { name, description };
}

async function assertNoUnresolvedLoans(ctx: Parameters<typeof requireCurrentUser>[0], toolId: import("./_generated/dataModel").Id<"tools">) {
  const requests = await ctx.db
    .query("borrowRequests")
    .withIndex("by_tool", (q) => q.eq("toolId", toolId))
    .collect();
  if (requests.some((request) => request.status === "pending" || request.status === "approved")) {
    throw new ConvexError("Resolve pending or approved requests before removing this listing");
  }
}

export const listPublic = query({
  args: { category: v.optional(v.union(
    v.literal("power-tools"), v.literal("garden"), v.literal("kitchen"),
    v.literal("camping"), v.literal("diy"), v.literal("other"),
  )) },
  handler: async (ctx, args) => {
    const tools = args.category
      ? await ctx.db.query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .collect()
      : await ctx.db.query("tools").collect();

    return tools
      .filter((tool) => tool.removedAt === undefined)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((tool) => ({
        toolId: tool._id,
        name: tool.name,
        category: tool.category,
      }));
  },
});

export const getPublic = query({
  args: { toolId: v.string() },
  handler: async (ctx, args) => {
    // Accept any string so a malformed URL segment resolves to "not found"
    // instead of a validation error. Same minimal projection as listPublic.
    const id = ctx.db.normalizeId("tools", args.toolId);
    if (!id) return null;
    const tool = await ctx.db.get(id);
    if (!tool || tool.removedAt !== undefined) return null;
    return {
      toolId: tool._id,
      name: tool.name,
      category: tool.category,
    };
  },
});

export const listAllForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return ctx.db.query("tools").order("desc").collect();
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
    return tools
      .filter((tool) => tool.removedAt === undefined)
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const create = mutation({
  args: toolFields,
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const owned = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();
    const active = owned.filter((tool) => tool.removedAt === undefined).length;
    if (active >= MAX_ACTIVE_LISTINGS_PER_OWNER) {
      throw new ConvexError(`Listing limit reached (${MAX_ACTIVE_LISTINGS_PER_OWNER} active listings)`);
    }
    const normalized = normalizeTool(args);
    const now = Date.now();
    return ctx.db.insert("tools", {
      ownerId: user._id,
      ...normalized,
      category: args.category,
      condition: args.condition,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt !== undefined) {
      throw new ConvexError("Tool not found");
    }
    if (tool.ownerId !== user._id) {
      throw new ConvexError("Not authorized to edit this listing");
    }
    const normalized = normalizeTool(args);
    await ctx.db.patch(tool._id, {
      ...normalized,
      category: args.category,
      condition: args.condition,
      updatedAt: Date.now(),
    });
    return tool._id;
  },
});

export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt !== undefined) {
      throw new ConvexError("Tool not found");
    }
    if (tool.ownerId !== user._id) {
      throw new ConvexError("Not authorized to remove this listing");
    }
    await assertNoUnresolvedLoans(ctx, tool._id);
    await ctx.db.patch(tool._id, { removedAt: Date.now(), updatedAt: Date.now() });
    return tool._id;
  },
});

export const adminRemove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool || tool.removedAt !== undefined) {
      throw new ConvexError("Tool not found");
    }
    await assertNoUnresolvedLoans(ctx, tool._id);
    await ctx.db.patch(tool._id, { removedAt: Date.now(), updatedAt: Date.now() });
    return tool._id;
  },
});
