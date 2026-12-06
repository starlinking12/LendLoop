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
});
