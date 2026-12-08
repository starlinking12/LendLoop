import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

afterEach(() => vi.unstubAllEnvs());

async function createUser(t: ReturnType<typeof convexTest>, clerkId: string, role: "user" | "admin" = "user") {
  const id = await t.run(async (ctx) =>
    ctx.db.insert("users", {
      clerkId,
      role,
      displayName: clerkId,
      trustedLender: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }),
  );
  return id;
}

describe("public tool catalog and listing ownership", () => {
  it("exposes only name and category for non-removed tools, including to anonymous visitors", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    await t.run(async (ctx) => {
      await ctx.db.insert("tools", {
        ownerId, name: "Cordless drill", category: "power-tools",
        condition: "good", description: "Private notes", createdAt: 1, updatedAt: 1,
      });
      await ctx.db.insert("tools", {
        ownerId, name: "Hidden drill", category: "power-tools",
        condition: "new", description: "Removed", removedAt: 2, createdAt: 1, updatedAt: 2,
      });
    });

    const publicTools = await t.query(api.tools.listPublic, {});
    expect(publicTools).toEqual([
      expect.objectContaining({ name: "Cordless drill", category: "power-tools" }),
    ]);
    expect(publicTools[0]).not.toHaveProperty("ownerId");
    expect(publicTools[0]).not.toHaveProperty("description");
    expect(publicTools[0]).not.toHaveProperty("condition");
  });

  it("returns a single public tool with the same minimal projection", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const { liveId, removedId } = await t.run(async (ctx) => ({
      liveId: await ctx.db.insert("tools", {
        ownerId, name: "Ladder", category: "diy", condition: "good",
        description: "Private notes", createdAt: 1, updatedAt: 1,
      }),
      removedId: await ctx.db.insert("tools", {
        ownerId, name: "Gone", category: "diy", condition: "good",
        description: "", removedAt: 2, createdAt: 1, updatedAt: 2,
      }),
    }));

    const tool = await t.query(api.tools.getPublic, { toolId: liveId });
    expect(tool).toEqual({ toolId: liveId, name: "Ladder", category: "diy" });
    await expect(t.query(api.tools.getPublic, { toolId: removedId })).resolves.toBeNull();
    await expect(t.query(api.tools.getPublic, { toolId: "not-a-real-id" })).resolves.toBeNull();
  });

  it("filters the public catalog by a validated category", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    await t.run(async (ctx) => {
      await ctx.db.insert("tools", { ownerId, name: "Drill", category: "power-tools", condition: "good", description: "", createdAt: 1, updatedAt: 1 });
      await ctx.db.insert("tools", { ownerId, name: "Spade", category: "garden", condition: "good", description: "", createdAt: 1, updatedAt: 1 });
    });
    await expect(t.query(api.tools.listPublic, { category: "garden" })).resolves.toMatchObject([{ name: "Spade" }]);
  });

  it("restricts the full tool inventory to admins", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    await t.run((ctx) => ctx.db.insert("tools", {
      ownerId, name: "Drill", category: "power-tools", condition: "good",
      description: "Private details", createdAt: 1, updatedAt: 1,
    }));
    await expect(t.query(api.tools.listAllForAdmin, {})).rejects.toThrow("Authentication required");
    await createUser(t, "neighbor");
    await expect(t.withIdentity({ subject: "neighbor" }).query(api.tools.listAllForAdmin, {}))
      .rejects.toThrow("Admin");
    await createUser(t, "administrator", "admin");
    await expect(t.withIdentity({ subject: "administrator" }).query(api.tools.listAllForAdmin, {}))
      .resolves.toMatchObject([{ name: "Drill", description: "Private details" }]);
  });

  it("requires authentication to create, edit, or delete listings", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const toolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId, name: "Drill", category: "power-tools", condition: "good",
      description: "Useful", createdAt: 1, updatedAt: 1,
    }));
    const args = { name: "Drill", category: "power-tools" as const, condition: "good" as const, description: "Useful" };
    await expect(t.mutation(api.tools.create, args)).rejects.toThrow("Authentication required");
    await expect(t.mutation(api.tools.update, { toolId, ...args })).rejects.toThrow("Authentication required");
    await expect(t.mutation(api.tools.remove, { toolId })).rejects.toThrow("Authentication required");
  });

  it("prevents one user from editing or removing another user's listing", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const toolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId, name: "Drill", category: "power-tools", condition: "good", description: "", createdAt: 1, updatedAt: 1,
    }));
    const intruder = t.withIdentity({ subject: "intruder" });
    await createUser(t, "intruder");
    await expect(intruder.mutation(api.tools.update, {
      toolId, name: "Stolen", category: "power-tools", condition: "good", description: "",
    })).rejects.toThrow("Not authorized");
    await expect(intruder.mutation(api.tools.remove, { toolId })).rejects.toThrow("Not authorized");
  });

  it("validates listing fields and creates a normalized listing", async () => {
    const t = convexTest(schema, modules);
    await createUser(t, "owner");
    const owner = t.withIdentity({ subject: "owner" });
    await expect(owner.mutation(api.tools.create, {
      name: " D ", category: "garden", condition: "good", description: "",
    })).rejects.toThrow("between 2 and 80");
    await expect(owner.mutation(api.tools.create, {
      name: "Drill", category: "garden", condition: "good", description: "x".repeat(501),
    })).rejects.toThrow("500 characters");
    const toolId = await owner.mutation(api.tools.create, {
      name: "  Cordless drill  ", category: "power-tools", condition: "good", description: "  Kept tidy  ",
    });
    const stored = await t.run((ctx) => ctx.db.get(toolId));
    expect(stored).toMatchObject({ name: "Cordless drill", description: "Kept tidy", ownerId: expect.any(String) });
  });

  it("lets an owner remove a listing when no request is unresolved", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const toolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId, name: "Drill", category: "power-tools", condition: "good", description: "", createdAt: 1, updatedAt: 1,
    }));
    await expect(t.withIdentity({ subject: "owner" }).mutation(api.tools.remove, { toolId })).resolves.toBe(toolId);
    await expect(t.query(api.tools.listPublic, {})).resolves.toHaveLength(0);
  });

  it("returns only the current user's active listings", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const otherId = await createUser(t, "other");
    await t.run(async (ctx) => {
      await ctx.db.insert("tools", { ownerId, name: "Mine", category: "garden", condition: "good", description: "", createdAt: 1, updatedAt: 1 });
      await ctx.db.insert("tools", { ownerId: otherId, name: "Not mine", category: "garden", condition: "good", description: "", createdAt: 1, updatedAt: 1 });
    });
    await expect(t.withIdentity({ subject: "owner" }).query(api.tools.listMine, {}))
      .resolves.toMatchObject([{ name: "Mine" }]);
  });

  it("rejects user-scoped queries until the authenticated user is provisioned", async () => {
    const t = convexTest(schema, modules);
    const identity = t.withIdentity({ subject: "pending_user" });

    // This is the server contract the client provisioning gate must respect:
    // a valid Clerk identity is not enough until the users row exists.
    await expect(identity.query(api.tools.listMine, {}))
      .rejects.toThrow("Account setup required");
    await expect(identity.query(api.borrowRequests.mine, {}))
      .rejects.toThrow("Account setup required");

    await identity.mutation(api.users.ensureCurrentUser, {});

    await expect(identity.query(api.tools.listMine, {})).resolves.toEqual([]);
    await expect(identity.query(api.borrowRequests.mine, {})).resolves.toEqual([]);
  });

  it("blocks listing removal while a request is pending or a loan is approved", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const borrowerId = await createUser(t, "borrower");
    const toolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId, name: "Drill", category: "power-tools", condition: "good", description: "", createdAt: 1, updatedAt: 1,
    }));
    await t.run((ctx) => ctx.db.insert("borrowRequests", {
      toolId, borrowerId, lenderId: ownerId, startDate: "2099-01-01", endDate: "2099-01-02",
      status: "pending", createdAt: 1, updatedAt: 1,
    }));
    await expect(t.withIdentity({ subject: "owner" }).mutation(api.tools.remove, { toolId }))
      .rejects.toThrow("Resolve pending or approved");
  });

  it("allows only owners to edit and only admins to remove another user's listing", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    const toolId = await t.run((ctx) => ctx.db.insert("tools", {
      ownerId, name: "Drill", category: "power-tools", condition: "good", description: "", createdAt: 1, updatedAt: 1,
    }));
    const owner = t.withIdentity({ subject: "owner" });
    const adminId = await createUser(t, "admin", "admin");
    const admin = t.withIdentity({ subject: "admin" });
    await owner.mutation(api.tools.update, { toolId, name: "Updated drill", category: "power-tools", condition: "excellent", description: "Updated" });
    await admin.mutation(api.tools.adminRemove, { toolId });
    const result = await t.run((ctx) => ctx.db.get(toolId));
    expect(result?.name).toBe("Updated drill");
    expect(result?.removedAt).toBeTypeOf("number");
    expect(adminId).toBeDefined();
  });

  it("caps active listings per owner at the abuse limit", async () => {
    const t = convexTest(schema, modules);
    const ownerId = await createUser(t, "owner");
    await t.run(async (ctx) => {
      for (let index = 0; index < 50; index += 1) {
        await ctx.db.insert("tools", {
          ownerId, name: `Tool ${index}`, category: "diy", condition: "good",
          description: "", createdAt: index, updatedAt: index,
        });
      }
    });
    await expect(t.withIdentity({ subject: "owner" }).mutation(api.tools.create, {
      name: "One too many", category: "diy", condition: "good", description: "",
    })).rejects.toThrow("Listing limit reached");
    // A removed listing must not count against the cap.
    const anyTool = await t.run(async (ctx) => (await ctx.db.query("tools").first())!._id);
    await t.run((ctx) => ctx.db.patch(anyTool, { removedAt: 999 }));
    await expect(t.withIdentity({ subject: "owner" }).mutation(api.tools.create, {
      name: "Replacement", category: "diy", condition: "good", description: "",
    })).resolves.toBeDefined();
  });
});
