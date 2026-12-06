import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

describe("admin-only operations", () => {
  it("allows only admins to mark a lender trusted", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) => ctx.db.insert("users", {
      clerkId: "neighbor", role: "user", trustedLender: false, createdAt: 1, updatedAt: 1,
    }));
    await t.run((ctx) => ctx.db.insert("users", {
      clerkId: "administrator", role: "admin", trustedLender: false, createdAt: 1, updatedAt: 1,
    }));

    await expect(t.withIdentity({ subject: "neighbor" }).mutation(
      api.admin.setTrustedLender, { userId, trusted: true },
    )).rejects.toThrow("Admin");
    await expect(t.withIdentity({ subject: "administrator" }).mutation(
      api.admin.setTrustedLender, { userId, trusted: true },
    )).resolves.toMatchObject({ userId, trustedLender: true });

    const updated = await t.run((ctx) => ctx.db.get(userId));
    expect(updated?.trustedLender).toBe(true);
  });

  it("rejects a missing target user", async () => {
    const t = convexTest(schema, modules);
    await t.run((ctx) => ctx.db.insert("users", {
      clerkId: "administrator", role: "admin", trustedLender: false, createdAt: 1, updatedAt: 1,
    }));
    const missingId = await t.run(async (ctx) => {
      const id = await ctx.db.insert("users", {
        clerkId: "temporary", role: "user", trustedLender: false, createdAt: 1, updatedAt: 1,
      });
      await ctx.db.delete(id);
      return id;
    });
    await expect(t.withIdentity({ subject: "administrator" }).mutation(
      api.admin.setTrustedLender, { userId: missingId, trusted: true },
    )).rejects.toThrow("User not found");
  });

  it("does not let an admin change their own role through the trusted-lender operation", async () => {
    const t = convexTest(schema, modules);
    const adminId = await t.run((ctx) => ctx.db.insert("users", {
      clerkId: "administrator", role: "admin", trustedLender: false, createdAt: 1, updatedAt: 1,
    }));
    await t.withIdentity({ subject: "administrator" }).mutation(
      api.admin.setTrustedLender, { userId: adminId, trusted: true },
    );
    const updated = await t.run((ctx) => ctx.db.get(adminId));
    expect(updated?.role).toBe("admin");
    expect(updated?.trustedLender).toBe(true);
  });
});
