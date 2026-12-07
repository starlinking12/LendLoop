import { expect, test } from "@playwright/test";

test.describe("deferred Clerk", () => {
  test("a signed-out visitor gets an enabled Sign in button without Clerk having loaded", async ({ page }) => {
    const clerkRequests: string[] = [];
    page.on("request", (request) => {
      if (/clerk/i.test(new URL(request.url()).hostname)) clerkRequests.push(request.url());
    });

    await page.goto("/", { waitUntil: "load" });
    const signIn = page.getByRole("button", { name: "Sign in to lend or borrow" });
    await expect(signIn).toBeVisible();
    await expect(signIn).toBeEnabled();
    await page.waitForTimeout(3500);
    expect(clerkRequests).toEqual([]);
  });

  test("session pages still ask for sign-in straight away", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page.getByTestId("sign-in-prompt").or(page.getByText("Checking your session"))).toBeVisible();
  });

  test("the speed check page renders and reports", async ({ page }) => {
    await page.goto("/speed");
    await expect(page.getByRole("heading", { name: "Speed check" })).toBeVisible();
    await expect(page.getByTestId("rate")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("edge")).toContainText("ms");
  });
});
