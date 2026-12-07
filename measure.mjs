import { chromium } from "@playwright/test";

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });

async function measure(base, route, width = 390) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 2 });
  let bytes = 0;
  const imgs = [];
  page.on("response", async (res) => {
    if (res.url().includes("/_next/image")) {
      try {
        const body = await res.body();
        bytes += body.length;
        const u = new URL(res.url());
        imgs.push([body.length, u.searchParams.get("url"), u.searchParams.get("w")]);
      } catch {}
    }
  });
  await page.goto(base + route, { waitUntil: "networkidle" });
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let y = 0;
        const step = () => {
          y += 500;
          window.scrollTo(0, y);
          if (y < document.body.scrollHeight + 900) setTimeout(step, 150);
          else resolve();
        };
        step();
      }),
  );
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  await page.close();
  return { bytes, imgs };
}

for (const route of ["/dashboard", "/marketplace", "/"]) {
  for (const [label, base] of [["main", "http://127.0.0.1:3301"], ["branch", "http://127.0.0.1:3300"]]) {
    const { bytes, imgs } = await measure(base, route);
    console.log(`${route.padEnd(13)} ${label.padEnd(7)} images=${String(imgs.length).padStart(2)} total=${(bytes / 1024).toFixed(0)} KB`);
    if (label === "branch") {
      const byName = {};
      for (const [len, url, w] of imgs) {
        const k = `${url} @${w}`;
        byName[k] = (byName[k] ?? 0) + len;
      }
      for (const [k, v] of Object.entries(byName).sort((a, b) => b[1] - a[1])) {
        console.log(`    ${(v / 1024).toFixed(1).padStart(7)} KB  ${k}`);
      }
    }
  }
}
await browser.close();
