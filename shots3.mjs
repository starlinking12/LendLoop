import { chromium } from "@playwright/test";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
for (const [url, width, name] of [
  ["http://127.0.0.1:3300/dashboard", 390, "skeleton-dashboard-390"],
  ["http://127.0.0.1:3300/marketplace", 390, "skeleton-marketplace-390"],
]) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `/tmp/shots/${name}.png`, fullPage: true });
  await page.close();
  console.log(name, "done");
}
await browser.close();
