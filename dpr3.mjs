import { chromium } from "@playwright/test";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
async function measure(base, route, dpr) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr });
  let bytes = 0;
  page.on("response", async (res) => {
    if (res.url().includes("/_next/image")) { try { bytes += (await res.body()).length; } catch {} }
  });
  await page.goto(base + route, { waitUntil: "networkidle" });
  await page.evaluate(() => new Promise((resolve) => {
    let y = 0;
    const step = () => { y += 500; window.scrollTo(0, y); if (y < document.body.scrollHeight + 900) setTimeout(step, 150); else resolve(); };
    step();
  }));
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  await page.close();
  return bytes;
}
for (const dpr of [3, 1]) {
  for (const route of ["/dashboard", "/marketplace"]) {
    const m = await measure("http://127.0.0.1:3301", route, dpr);
    const b = await measure("http://127.0.0.1:3300", route, dpr);
    console.log(`DPR${dpr} ${route.padEnd(13)} main=${(m/1024).toFixed(0)} KB  branch=${(b/1024).toFixed(0)} KB  (-${(100*(m-b)/m).toFixed(0)}%)`);
  }
}
await browser.close();
