import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const range = { startDate: "2099-04-10", endDate: "2099-04-12" };

async function seedUser(t: ReturnType<typeof convexTest>, clerkId: string, role: "user" | "admin" = "user") {
  return t.run((ctx) => ctx.db.insert("users", {
    clerkId, role, trustedLender: false, createdAt: 1, updatedAt: 1,
  }));
}

async function seedTool(t: ReturnType<typeof convexTest>, ownerId: Awaited<ReturnType<typeof seedUser>>) {
  return t.run((ctx) => ctx.db.insert("tools", {
    ownerId, name: "Cordless drill", category: "power-tools",
    condition: "good", description: "", createdAt: 1, updatedAt: 1,
  }));
}

describe("borrow request lifecycle and authorization", () => {
  it("queues a lender notification in the same transaction as request creation and approval", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const borrower = t.withIdentity({ subject: "borrower" });
    const lender = t.withIdentity({ subject: "lender" });
    const requestId = await borrower.mutation(api.borrowRequests.create, { toolId, ...range });
    let events = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    expect(events).toMatchObject([{ eventKey: `${requestId}:request-created:${lenderId}`, eventType: "request-created", recipientId: lenderId, status: "pending" }]);

    await lender.mutation(api.borrowRequests.approve, { requestId });
    events = await t.run((ctx) => ctx.db.query("automationEvents").collect());
    expect(events.map((event) => event.eventType).sort()).toEqual(["request-approved", "request-created"]);
  });

  it("rejects anonymous requests and self-borrowing", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    const toolId = await seedTool(t, lenderId);
    await expect(t.mutation(api.borrowRequests.create, { toolId, ...range })).rejects.toThrow("Authentication required");
    await expect(t.withIdentity({ subject: "lender" }).mutation(api.borrowRequests.create, { toolId, ...range })).rejects.toThrow("own tool");
  });

  it("validates real ISO dates and date ordering", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const borrower = t.withIdentity({ subject: "borrower" });
    await expect(borrower.mutation(api.borrowRequests.create, { toolId, startDate: "2099-02-30", endDate: "2099-03-01" })).rejects.toThrow("valid calendar date");
    await expect(borrower.mutation(api.borrowRequests.create, { toolId, startDate: "2099-04-13", endDate: "2099-04-12" })).rejects.toThrow("End date");
    await expect(borrower.mutation(api.borrowRequests.create, { toolId, startDate: "2000-01-01", endDate: "2000-01-02" })).rejects.toThrow("cannot be in the past");
  });

  it("does not approve a request whose dates have already passed", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    const borrowerId = await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const requestId = await t.run((ctx) => ctx.db.insert("borrowRequests", {
      toolId, borrowerId, lenderId, startDate: "2000-01-01", endDate: "2000-01-03",
      status: "pending", createdAt: 1, updatedAt: 1,
    }));
    const lender = t.withIdentity({ subject: "lender" });
    await expect(lender.mutation(api.borrowRequests.approve, { requestId })).rejects.toThrow("already passed");
    const stored = await t.run((ctx) => ctx.db.get(requestId));
    expect(stored?.status).toBe("pending");
  });

  it("accepts a start date that is yesterday in UTC, which can still be today for a neighbor west of UTC", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const borrower = t.withIdentity({ subject: "borrower" });
    await expect(borrower.mutation(api.borrowRequests.create, { toolId, startDate: twoDaysAgo, endDate: yesterday })).rejects.toThrow("cannot be in the past");
    await expect(borrower.mutation(api.borrowRequests.create, { toolId, startDate: yesterday, endDate: yesterday })).resolves.toBeTruthy();
  });

  it("prevents overlapping pending or approved requests for the same tool", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower-a");
    await seedUser(t, "borrower-b");
    const toolId = await seedTool(t, lenderId);
    const first = await t.withIdentity({ subject: "borrower-a" }).mutation(api.borrowRequests.create, { toolId, ...range });
    await expect(t.withIdentity({ subject: "borrower-b" }).mutation(api.borrowRequests.create, {
      toolId, startDate: "2099-04-12", endDate: "2099-04-14",
    })).rejects.toThrow("overlaps");
    expect(first).toBeDefined();
  });

  it("allows only the lender to approve or decline a pending request", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const requestId = await t.withIdentity({ subject: "borrower" }).mutation(api.borrowRequests.create, { toolId, ...range });
    await expect(t.withIdentity({ subject: "borrower" }).mutation(api.borrowRequests.approve, { requestId })).rejects.toThrow("Not authorized");
    await expect(t.withIdentity({ subject: "lender" }).mutation(api.borrowRequests.approve, { requestId })).resolves.toBe("approved");
    await expect(t.withIdentity({ subject: "lender" }).mutation(api.borrowRequests.decline, { requestId })).rejects.toThrow("pending");
  });

  it("allows borrower, lender, or admin to mark an approved loan returned", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const borrower = t.withIdentity({ subject: "borrower" });
    const lender = t.withIdentity({ subject: "lender" });
    const requestId = await borrower.mutation(api.borrowRequests.create, { toolId, ...range });
    await lender.mutation(api.borrowRequests.approve, { requestId });
    await expect(borrower.mutation(api.borrowRequests.markReturned, { requestId })).resolves.toBe("returned");
    await expect(lender.mutation(api.borrowRequests.markReturned, { requestId })).rejects.toThrow("approved");
  });

  it("allows adjacent date ranges and rejects removed tools", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower-a");
    await seedUser(t, "borrower-b");
    const toolId = await seedTool(t, lenderId);
    await t.withIdentity({ subject: "borrower-a" }).mutation(api.borrowRequests.create, {
      toolId, startDate: "2099-04-10", endDate: "2099-04-12",
    });
    await expect(t.withIdentity({ subject: "borrower-b" }).mutation(api.borrowRequests.create, {
      toolId, startDate: "2099-04-13", endDate: "2099-04-14",
    })).resolves.toBeDefined();

    const removedToolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId: lenderId, name: "Removed", category: "garden", condition: "good",
      description: "", removedAt: 2, createdAt: 1, updatedAt: 2,
    }));
    await expect(t.withIdentity({ subject: "borrower-a" }).mutation(api.borrowRequests.create, {
      toolId: removedToolId, ...range,
    })).rejects.toThrow("not available");
  });

  it("rejects requests for deleted tools and unauthorized decline or return actions", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    const borrowerId = await seedUser(t, "borrower");
    await seedUser(t, "stranger");
    const toolId = await seedTool(t, lenderId);
    const removedToolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId: lenderId, name: "Retired", category: "garden", condition: "good",
      description: "", removedAt: 2, createdAt: 1, updatedAt: 2,
    }));
    const borrower = t.withIdentity({ subject: "borrower" });
    const stranger = t.withIdentity({ subject: "stranger" });
    const lender = t.withIdentity({ subject: "lender" });
    await expect(borrower.mutation(api.borrowRequests.create, { toolId: removedToolId, ...range }))
      .rejects.toThrow("not available");

    const requestId = await borrower.mutation(api.borrowRequests.create, { toolId, ...range });
    await expect(stranger.mutation(api.borrowRequests.decline, { requestId }))
      .rejects.toThrow("Not authorized");
    await lender.mutation(api.borrowRequests.approve, { requestId });
    await expect(stranger.mutation(api.borrowRequests.markReturned, { requestId }))
      .rejects.toThrow("Not authorized");
    expect(borrowerId).toBeDefined();
  });

  it("does not approve a request for a removed tool", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    const borrowerId = await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const requestId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("borrowRequests", {
        toolId, borrowerId, lenderId, startDate: range.startDate, endDate: range.endDate,
        status: "pending", createdAt: 1, updatedAt: 1,
      });
      await ctx.db.patch(toolId, { removedAt: 2 });
      return id;
    });
    await expect(t.withIdentity({ subject: "lender" }).mutation(
      api.borrowRequests.approve, { requestId },
    )).rejects.toThrow("no longer available");
  });

  it("allows the lender to decline and prevents a second transition", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const borrower = t.withIdentity({ subject: "borrower" });
    const lender = t.withIdentity({ subject: "lender" });
    const requestId = await borrower.mutation(api.borrowRequests.create, { toolId, ...range });
    await expect(lender.mutation(api.borrowRequests.decline, { requestId })).resolves.toBe("declined");
    await expect(lender.mutation(api.borrowRequests.approve, { requestId })).rejects.toThrow("pending");
  });

  it("allows an admin to mark a participant's approved loan returned", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    await seedUser(t, "administrator", "admin");
    const toolId = await seedTool(t, lenderId);
    const requestId = await t.withIdentity({ subject: "borrower" }).mutation(api.borrowRequests.create, { toolId, ...range });
    await t.withIdentity({ subject: "lender" }).mutation(api.borrowRequests.approve, { requestId });
    await expect(t.withIdentity({ subject: "administrator" }).mutation(
      api.borrowRequests.markReturned, { requestId },
    )).resolves.toBe("returned");
  });

  it("rejects missing requests and prevents approval when an approved overlap exists", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    const borrowerId = await seedUser(t, "borrower");
    const toolId = await seedTool(t, lenderId);
    const missingId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("borrowRequests", {
        toolId, borrowerId, lenderId, startDate: range.startDate, endDate: range.endDate,
        status: "pending", createdAt: 1, updatedAt: 1,
      });
      await ctx.db.delete(id);
      return id;
    });
    await expect(t.withIdentity({ subject: "lender" }).mutation(
      api.borrowRequests.approve, { requestId: missingId },
    )).rejects.toThrow("Request not found");

    const pendingId = await t.run((ctx) => ctx.db.insert("borrowRequests", {
      toolId, borrowerId, lenderId, startDate: range.startDate, endDate: range.endDate,
      status: "pending", createdAt: 1, updatedAt: 1,
    }));
    await t.run((ctx) => ctx.db.insert("borrowRequests", {
      toolId, borrowerId, lenderId, startDate: range.startDate, endDate: range.endDate,
      status: "approved", createdAt: 1, updatedAt: 1,
    }));
    await expect(t.withIdentity({ subject: "lender" }).mutation(
      api.borrowRequests.approve, { requestId: pendingId },
    )).rejects.toThrow("already overlaps");
  });

  it("restricts incoming, outgoing, and admin loan queries", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    await seedUser(t, "borrower");
    await seedUser(t, "stranger");
    await seedUser(t, "admin", "admin");
    const toolId = await seedTool(t, lenderId);
    const requestId = await t.withIdentity({ subject: "borrower" }).mutation(api.borrowRequests.create, { toolId, ...range });
    await expect(t.withIdentity({ subject: "stranger" }).query(api.borrowRequests.mine, {})).resolves.toHaveLength(0);
    await expect(t.withIdentity({ subject: "lender" }).query(api.borrowRequests.incoming, {})).resolves.toHaveLength(1);
    await expect(t.withIdentity({ subject: "borrower" }).query(api.borrowRequests.mine, {})).resolves.toHaveLength(1);
    await expect(t.withIdentity({ subject: "stranger" }).query(api.borrowRequests.allForAdmin, {})).rejects.toThrow("Admin");
    await expect(t.withIdentity({ subject: "admin" }).query(api.borrowRequests.allForAdmin, {})).resolves.toMatchObject([{ _id: requestId }]);
  });

  it("caps open pending requests per borrower", async () => {
    const t = convexTest(schema, modules);
    const lenderId = await seedUser(t, "lender");
    const borrowerId = await seedUser(t, "borrower");
    await t.run(async (ctx) => {
      for (let index = 0; index < 20; index += 1) {
        const toolId = await ctx.db.insert("tools", {
          ownerId: lenderId, name: `Tool ${index}`, category: "diy",
          condition: "good", description: "", createdAt: index, updatedAt: index,
        });
        await ctx.db.insert("borrowRequests", {
          toolId, borrowerId, lenderId, startDate: "2099-05-01",
          endDate: "2099-05-02", status: "pending", createdAt: index, updatedAt: index,
        });
      }
    });
    const toolId = await seedTool(t, lenderId);
    await expect(t.withIdentity({ subject: "borrower" }).mutation(api.borrowRequests.create, { toolId, ...range }))
      .rejects.toThrow("Too many open requests");
  });
});
