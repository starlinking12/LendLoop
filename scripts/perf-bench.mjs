import { chromium } from "@playwright/test";
// Usage: node scripts/perf-bench.mjs <base-url> [routes,comma,separated] [runs]
// Needs @playwright/test and Chrome at /usr/bin/google-chrome (override with CHROME_PATH).
const base = process.argv[2];
const routes = (process.argv[3] ?? "/,/marketplace").split(",");
const runs = Number(process.argv[4] ?? 3);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const route of routes) {
  const rows = [];
  for (let i = 0; i < runs; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: "Mozilla/5.0 (Linux; Android 12; Pixel 4) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36", isMobile: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.clearBrowserCache");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 200 * 1024, uploadThroughput: 100 * 1024 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    let bytes = 0, reqs = 0; const big = [];
    cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; reqs++; big.push([e.encodedDataLength, e.requestId]); });
    const urls = {}; cdp.on("Network.requestWillBeSent", (e) => (urls[e.requestId] = e.request.url));
    await page.addInitScript(() => {
      window.__m = { lcp: 0, cls: 0 };
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    });
    const t0 = Date.now();
    await page.goto(base + route, { waitUntil: "load", timeout: 180000 });
    const tLoad = Date.now() - t0;
    // sign-in button ready
    let signin = null;
    try { await page.waitForFunction(() => { const b=[...document.querySelectorAll("button")].find(x=>/sign in/i.test(x.textContent||"")); return b && !b.disabled; }, null, { timeout: 90000 }); signin = Date.now() - t0; } catch {}
    await page.waitForTimeout(1500);
    if (process.env.REPEAT) { bytes = 0; reqs = 0; big.length = 0; const t1 = Date.now(); await page.goto(base + route, { waitUntil: "load", timeout: 180000 }); console.log("   repeat view: load " + (Date.now() - t1) + "ms, network " + (bytes / 1024).toFixed(0) + "KB in " + reqs + " requests"); }
    const m = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; const f = performance.getEntriesByName("first-contentful-paint")[0]; return { ttfb: n.responseStart, fcp: f?.startTime, ...window.__m }; });
    const top = big.filter(([l,id])=>!(urls[id]||"").startsWith("data:")).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([l, id]) => `${(l / 1024).toFixed(0)}KB ${(urls[id] || "").slice(0, 90)}`);
    rows.push({ ...m, load: tLoad, signin, kb: bytes / 1024, reqs, top });
    await ctx.close();
  }
  const g = (k) => med(rows.map((r) => r[k] ?? 1e9));
  console.log(`${route} median of ${runs}: TTFB ${g("ttfb").toFixed(0)}ms FCP ${g("fcp").toFixed(0)}ms LCP ${g("lcp").toFixed(0)}ms load ${g("load")}ms signinReady ${g("signin")}ms CLS ${g("cls").toFixed(3)} transfer ${g("kb").toFixed(0)}KB reqs ${g("reqs")}`);
  console.log("  top:\n   " + rows[0].top.join("\n   "));
}
await browser.close();
