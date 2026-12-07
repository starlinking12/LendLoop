import { chromium } from "@playwright/test";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
async function measure(base, route, dpr) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr });
  const imgs = [];
  page.on("response", async (res) => {
    if (res.url().includes("/_next/image")) {
      try {
        const u = new URL(res.url());
        imgs.push([(await res.body()).length, u.searchParams.get("url"), u.searchParams.get("w")]);
      } catch {}
    }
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
  return imgs;
}
for (const [label, base] of [["main", "http://127.0.0.1:3301"], ["branch", "http://127.0.0.1:3300"]]) {
  const imgs = await measure(base, "/dashboard", 3);
  console.log(`--- ${label} (${imgs.length} images)`);
  for (const [len, url, w] of imgs.sort((a, b) => b[0] - a[0])) console.log(`  ${(len/1024).toFixed(1).padStart(7)} KB ${url} @${w}`);
}
await browser.close();
