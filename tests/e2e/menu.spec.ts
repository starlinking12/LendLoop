import { expect, test } from "@playwright/test";

// The compact header menu only renders on small viewports.
test.skip(({ isMobile }) => !isMobile, "compact menu is mobile-only");

test("compact menu closes on Escape, outside press, and link activation", async ({
  page,
}) => {
  await page.goto("/");

  const menu = page.locator("details.site-menu");
  const toggle = menu.locator("summary");

  await toggle.click();
  await expect(menu).toHaveAttribute("open", "");

  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");

  await toggle.click();
  await expect(menu).toHaveAttribute("open", "");
  await page.mouse.click(20, 500);
  await expect(menu).not.toHaveAttribute("open", "");

  await toggle.click();
  await menu.getByRole("link", { name: "How it works" }).click();
  await expect(menu).not.toHaveAttribute("open", "");
});
