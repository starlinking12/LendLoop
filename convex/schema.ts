import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const toolCategoryValidator = v.union(
  v.literal("power-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("diy"),
  v.literal("other"),
);

export const toolConditionValidator = v.union(
  v.literal("new"),
  v.literal("excellent"),
  v.literal("good"),
  v.literal("well-used"),
);

export const userRoleValidator = v.union(
  v.literal("admin"),
  v.literal("user"),
);

export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
);

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    role: userRoleValidator,
    displayName: v.optional(v.string()),
    trustedLender: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_clerk_id", ["clerkId"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category: toolCategoryValidator,
    condition: toolConditionValidator,
    description: v.string(),
    removedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"]),

  borrowRequests: defineTable({
    toolId: v.id("tools"),
    borrowerId: v.id("users"),
    lenderId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatusValidator,
    returnedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tool", ["toolId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_lender", ["lenderId"])
    .index("by_status_and_end_date", ["status", "endDate"]),

  automationEvents: defineTable({
    eventKey: v.string(),
    kind: v.union(
      v.literal("request-notification"),
      v.literal("overdue-reminder"),
      v.literal("automation-failure"),
    ),
    eventType: v.union(
      v.literal("request-created"),
      v.literal("request-approved"),
      v.literal("request-declined"),
      v.literal("loan-returned"),
      v.literal("overdue-reminder"),
    ),
    loanId: v.id("borrowRequests"),
    recipientId: v.id("users"),
    status: v.union(
      v.literal("pending"),
      v.literal("processing"),
      v.literal("sent"),
      v.literal("failed"),
    ),
    attempts: v.number(),
    detail: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_event_key", ["eventKey"])
    .index("by_loan", ["loanId"])
    .index("by_status", ["status"]),

  integrationReceipts: defineTable({
    source: v.string(),
    eventId: v.string(),
    receivedAt: v.number(),
    expiresAt: v.number(),
    responseJson: v.optional(v.string()),
  })
    .index("by_source_and_event_id", ["source", "eventId"])
    .index("by_expires_at", ["expiresAt"]),
});
