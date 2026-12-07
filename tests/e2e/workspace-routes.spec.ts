import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const routes = [
  "/marketplace",
  "/marketplace?category=camping",
  "/tools/not-a-real-id",
  "/dashboard",
  "/list-tool",
  "/my-tools",
  "/requests",
  "/incoming",
  "/profile",
];

for (const route of routes) {
  test(`${route} renders the workspace without crashing, overflowing or redirecting`, async ({
    page,
  }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("navigation", { name: "Workspace" })).toBeVisible();
    await expect(page.getByRole("link", { name: "LendLoop home" })).toBeVisible();

    // No redirect loops: the URL stays where the visitor put it.
    expect(new URL(page.url()).pathname).toBe(new URL(route, "http://x").pathname);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);
  });
}

test("the marketplace is public and keeps the category filter", async ({ page }) => {
  await page.goto("/marketplace?category=garden");
  await expect(page.getByRole("heading", { name: "Good tools, close to home." })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Category" })).toHaveValue("garden");
});

test("workspace pages have no automatically detectable accessibility violations", async ({
  page,
}) => {
  for (const route of ["/marketplace", "/dashboard"]) {
    await page.goto(route);
    await expect(page.getByRole("navigation", { name: "Workspace" })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations, route).toEqual([]);
  }
});
