import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

describe("demo listings", () => {
  it("seeds idempotently, labels every tool, blocks requests, and clears cleanly", async () => {
    const t = convexTest(schema, modules);
    expect(await t.mutation(internal.demo.seed, {})).toEqual({ created: 3 });
    expect(await t.mutation(internal.demo.seed, {})).toEqual({ created: 0 });

    const tools = await t.query(api.tools.listPublic, {});
    expect(tools).toHaveLength(3);
    expect(tools.every((tool) => tool.name.startsWith("[Demo] "))).toBe(true);

    const borrower = t.withIdentity({ subject: "borrower" });
    await t.run(async (ctx) => {
      await ctx.db.insert("users", {
        clerkId: "borrower", role: "user", displayName: "b",
        trustedLender: false, createdAt: 1, updatedAt: 1,
      });
    });
    await expect(
      borrower.mutation(api.borrowRequests.create, {
        toolId: tools[0].toolId, startDate: "2099-01-01", endDate: "2099-01-02",
      }),
    ).rejects.toThrow(/sample listing/);

    expect(await t.mutation(internal.demo.clear, {})).toEqual({ removedTools: 3 });
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });
});
