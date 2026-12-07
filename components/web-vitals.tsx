"use client";

import { useEffect } from "react";

type Vitals = {
  kind: "vitals";
  id: string;
  page: string;
  device: string;
  ttfb?: number;
  fcp?: number;
  lcp?: number;
  cls?: number;
  inp?: number;
  load?: number;
  clerkReady?: number;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
};

type NetworkInfo = { effectiveType?: string; downlink?: number; rtt?: number };

export function collectVitals(): Vitals {
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const connection = (navigator as Navigator & { connection?: NetworkInfo }).connection;
  const clerkMark = performance.getEntriesByName("ll-clerk-ready")[0];
  return {
    kind: "vitals",
    id: Math.random().toString(36).slice(2, 10),
    page: window.location.pathname.replace(/\/[0-9a-z]{20,}$/i, "/:id"),
    device: window.matchMedia("(max-width: 700px)").matches ? "mobile" : "desktop",
    ttfb: nav?.responseStart,
    fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
    load: nav?.loadEventEnd || undefined,
    clerkReady: clerkMark?.startTime,
    effectiveType: connection?.effectiveType,
    downlink: connection?.downlink,
    rtt: connection?.rtt,
  };
}

export function sendReport(report: object) {
  const payload = JSON.stringify(report);
  try {
    if (navigator.sendBeacon?.("/api/vitals", new Blob([payload], { type: "application/json" }))) {
      return;
    }
  } catch {
    // fall through to fetch
  }
  void fetch("/api/vitals", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}

/**
 * Real-user timing, privacy-safe: a handful of numbers per page view, no
 * identifiers, sent once when the page is hidden or closed.
 */
export function WebVitals() {
  useEffect(() => {
    let lcp: number | undefined;
    let cls = 0;
    let inp: number | undefined;
    const observers: PerformanceObserver[] = [];
    const observe = (type: string, handler: (entries: PerformanceEntryList) => void, extra?: object) => {
      try {
        const observer = new PerformanceObserver((list) => handler(list.getEntries()));
        observer.observe({ type, buffered: true, ...extra } as PerformanceObserverInit);
        observers.push(observer);
      } catch {
        // unsupported entry type in this browser
      }
    };
    observe("largest-contentful-paint", (entries) => {
      lcp = entries[entries.length - 1]?.startTime;
    });
    observe("layout-shift", (entries) => {
      for (const entry of entries as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>) {
        if (!entry.hadRecentInput) cls += entry.value;
      }
    });
    observe(
      "event",
      (entries) => {
        for (const entry of entries) inp = Math.max(inp ?? 0, entry.duration);
      },
      { durationThreshold: 40 },
    );

    let sent = false;
    const flush = () => {
      if (sent || document.visibilityState !== "hidden") return;
      sent = true;
      sendReport({ ...collectVitals(), lcp, cls, inp });
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", flush);
      observers.forEach((observer) => observer.disconnect());
    };
  }, []);

  return null;
}
