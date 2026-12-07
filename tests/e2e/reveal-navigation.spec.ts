import { expect, test } from "@playwright/test";

// Regression: the root layout (and its reveal observer) never remounts on
// client-side navigation, so sections that mount when the visitor returns
// home must still be observed - otherwise they stay invisible forever.
test("marketing sections reveal after client-side navigation back home", async ({
  page,
}) => {
  await page.goto("/marketplace");
  await page.getByRole("link", { name: "LendLoop home" }).click();
  await expect(page).toHaveURL(/\/$/);

  const title = page.locator(".mission__title");
  await title.scrollIntoViewIfNeeded();
  await expect(title).toHaveClass(/is-in/);
});
