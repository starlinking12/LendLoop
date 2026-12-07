"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { collectVitals, sendReport } from "./web-vitals";

type Result = {
  id: string;
  edgeRtt: number;
  originRtt: number;
  convexRtt: number | null;
  clerkRtt: number | null;
  kbps: number;
  ttfb?: number;
  fcp?: number;
  load?: number;
  effectiveType?: string;
};

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function timeRequests(url: () => string, init: RequestInit, runs = 3) {
  const samples: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    try {
      await fetch(url(), { cache: "no-store", ...init });
      samples.push(performance.now() - start);
    } catch {
      // unreachable host: leave it out
    }
  }
  return samples.length ? median(samples) : null;
}

function clerkHost(key: string | undefined) {
  if (!key) return null;
  try {
    const decoded = atob(key.split("_").slice(2).join("_"));
    return decoded.replace(/\$$/, "") || null;
  } catch {
    return null;
  }
}

async function downloadRate() {
  const start = performance.now();
  const response = await fetch(`/api/speedtest?bytes=300000&r=${Math.random()}`, { cache: "no-store" });
  const reader = response.body?.getReader();
  if (!reader) return 0;
  let first = 0;
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!first) first = performance.now();
    bytes += value?.length ?? 0;
  }
  const seconds = Math.max((performance.now() - (first || start)) / 1000, 0.001);
  return bytes / 1024 / seconds;
}

export function SpeedCheck() {
  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const running = useRef(false);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setState("running");
    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
    const host = clerkHost(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
    const edgeRtt = (await timeRequests(() => `/icon.svg?r=${Math.random()}`, {})) ?? 0;
    const originRtt = (await timeRequests(() => `/api/ping?r=${Math.random()}`, {})) ?? 0;
    const convexRtt = convexUrl
      ? await timeRequests(() => `${convexUrl}/version?r=${Math.random()}`, { mode: "no-cors" })
      : null;
    const clerkRtt = host
      ? await timeRequests(() => `https://${host}/v1/environment?r=${Math.random()}`, { mode: "no-cors" })
      : null;
    const kbps = await downloadRate().catch(() => 0);
    const vitals = collectVitals();
    const next: Result = {
      id: vitals.id,
      edgeRtt,
      originRtt,
      convexRtt,
      clerkRtt,
      kbps,
      ttfb: vitals.ttfb,
      fcp: vitals.fcp,
      load: vitals.load,
      effectiveType: vitals.effectiveType,
    };
    sendReport({
      kind: "speedtest",
      id: vitals.id,
      page: "/speed",
      device: vitals.device,
      edgeRtt,
      originRtt,
      convexRtt: convexRtt ?? undefined,
      clerkRtt: clerkRtt ?? undefined,
      kbps,
      ttfb: vitals.ttfb,
      fcp: vitals.fcp,
      load: vitals.load,
      effectiveType: vitals.effectiveType,
    });
    setResult(next);
    setState("done");
    running.current = false;
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const ms = (value: number | null | undefined) => (value == null ? "unreachable" : `${Math.round(value)} ms`);

  return (
    <section aria-live="polite">
      <h1 style={{ fontSize: 28, margin: "0 0 8px" }}>Speed check</h1>
      <p style={{ margin: "0 0 24px", color: "#6e6b64" }}>
        Measures the connection between this device and LendLoop. It sends only these
        numbers and your country, nothing else.
      </p>
      {state === "running" && <p role="status">Measuring… about 10 seconds.</p>}
      {result && (
        <dl style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "8px 16px", margin: 0 }}>
          <dt>Reach the site (edge)</dt>
          <dd data-testid="edge">{ms(result.edgeRtt)}</dd>
          <dt>Reach the server (London)</dt>
          <dd data-testid="origin">{ms(result.originRtt)}</dd>
          <dt>Reach the database (Ireland)</dt>
          <dd data-testid="convex">{ms(result.convexRtt)}</dd>
          <dt>Reach sign-in (Clerk)</dt>
          <dd data-testid="clerk">{ms(result.clerkRtt)}</dd>
          <dt>Download speed</dt>
          <dd data-testid="rate">{result.kbps ? `${Math.round(result.kbps)} KB/s` : "unknown"}</dd>
          <dt>This page: first byte / first paint / loaded</dt>
          <dd>
            {ms(result.ttfb)} / {ms(result.fcp)} / {ms(result.load)}
          </dd>
          <dt>Connection type</dt>
          <dd>{result.effectiveType ?? "unknown"}</dd>
          <dt>Report code</dt>
          <dd>{result.id}</dd>
        </dl>
      )}
      {state === "done" && (
        <button type="button" className="button button--ink" style={{ marginTop: 24 }} onClick={() => void run()}>
          Run again
        </button>
      )}
    </section>
  );
}
