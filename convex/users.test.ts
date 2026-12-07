import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("user provisioning", () => {
  it("rejects anonymous provisioning and returns an anonymous viewer as null", async () => {
    const t = convexTest(schema, modules);

    await expect(
      t.mutation(api.users.ensureCurrentUser, {}),
    ).rejects.toThrow("Authentication required");
    await expect(t.query(api.users.viewer, {})).resolves.toBeNull();
  });

  it("creates a least-privilege user without storing an email address", async () => {
    const t = convexTest(schema, modules);
    const asUser = t.withIdentity({
      subject: "user_neighbor_123",
      name: "  Neighborhood Resident  ",
      email: "not-stored@example.com",
    });

    const viewer = await asUser.mutation(api.users.ensureCurrentUser, {});

    expect(viewer).toEqual({
      role: "user",
      displayName: "Neighborhood Resident",
      trustedLender: false,
    });

    const storedUsers = await t.run(async (ctx) =>
      ctx.db.query("users").collect(),
    );
    expect(storedUsers).toHaveLength(1);
    expect(storedUsers[0]).not.toHaveProperty("email");
  });

  it("provisions the same Clerk identity only once", async () => {
    const t = convexTest(schema, modules);
    const asUser = t.withIdentity({ subject: "user_repeat_123", name: "Ada" });

    await asUser.mutation(api.users.ensureCurrentUser, {});
    await asUser.mutation(api.users.ensureCurrentUser, {});

    const storedUsers = await t.run(async (ctx) =>
      ctx.db.query("users").collect(),
    );
    expect(storedUsers).toHaveLength(1);
  });

  it("uses exact server-side allowlist matches for initial admins", async () => {
    const t = convexTest(schema, modules);
    vi.stubEnv(
      "ADMIN_CLERK_IDS",
      "user_admin_123, user_other_admin,user_admin_123",
    );

    const asAdmin = t.withIdentity({ subject: "user_admin_123" });
    const asLookalike = t.withIdentity({ subject: "user_admin_1234" });
    const asUser = t.withIdentity({ subject: "user_neighbor_123" });

    expect(
      await asAdmin.mutation(api.users.ensureCurrentUser, {}),
    ).toMatchObject({ role: "admin" });
    expect(
      await asLookalike.mutation(api.users.ensureCurrentUser, {}),
    ).toMatchObject({ role: "user" });
    expect(
      await asUser.mutation(api.users.ensureCurrentUser, {}),
    ).toMatchObject({ role: "user" });
  });

  it("returns only the safe viewer projection after provisioning", async () => {
    const t = convexTest(schema, modules);
    const asUser = t.withIdentity({ subject: "user_viewer_123", name: "Ada" });

    await asUser.mutation(api.users.ensureCurrentUser, {});
    const viewer = await asUser.query(api.users.viewer, {});

    expect(viewer).toEqual({
      role: "user",
      displayName: "Ada",
      trustedLender: false,
    });
    expect(viewer).not.toHaveProperty("clerkId");
  });

  it("keeps the stored display name when the identity no longer carries one", async () => {
    const t = convexTest(schema, modules);
    const named = t.withIdentity({ subject: "user_named_123", name: "Ada" });
    await named.mutation(api.users.ensureCurrentUser, {});

    const withoutName = t.withIdentity({ subject: "user_named_123" });
    expect(
      await withoutName.mutation(api.users.ensureCurrentUser, {}),
    ).toMatchObject({ displayName: "Ada" });

    const stored = await t.run(async (ctx) =>
      ctx.db.query("users").collect(),
    );
    expect(stored).toHaveLength(1);
    expect(stored[0].displayName).toBe("Ada");
  });

  it("reconciles display name and allowlist role on later provisioning", async () => {
    const t = convexTest(schema, modules);
    const initialIdentity = t.withIdentity({
      subject: "user_reconcile_123",
      name: "Before",
    });

    await initialIdentity.mutation(api.users.ensureCurrentUser, {});
    vi.stubEnv("ADMIN_CLERK_IDS", "user_reconcile_123");
    const updatedIdentity = t.withIdentity({
      subject: "user_reconcile_123",
      name: "After",
    });

    expect(
      await updatedIdentity.mutation(api.users.ensureCurrentUser, {}),
    ).toMatchObject({ role: "admin", displayName: "After" });

    vi.stubEnv("ADMIN_CLERK_IDS", "");
    expect(
      await updatedIdentity.mutation(api.users.ensureCurrentUser, {}),
    ).toMatchObject({ role: "user", displayName: "After" });

    const storedUsers = await t.run(async (ctx) =>
      ctx.db.query("users").collect(),
    );
    expect(storedUsers).toHaveLength(1);
  });
});
