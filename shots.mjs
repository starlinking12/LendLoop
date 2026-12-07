import { chromium } from "@playwright/test";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const jobs = [
  ["http://127.0.0.1:3300/dashboard", 390, "dashboard-390"],
  ["http://127.0.0.1:3300/dashboard", 1280, "dashboard-1280"],
  ["http://127.0.0.1:3300/marketplace", 390, "marketplace-390"],
];
for (const [url, width, name] of jobs) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => new Promise((resolve) => {
    let y = 0;
    const step = () => { y += 500; window.scrollTo(0, y); if (y < document.body.scrollHeight + 900) setTimeout(step, 150); else resolve(); };
    step();
  }));
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(400);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: `/tmp/shots/${name}.png`, fullPage: true });
  await page.close();
  console.log(name, "done");
}
await browser.close();
