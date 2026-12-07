"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("LendLoop application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100svh", background: "#f5f2ed", color: "#211f1d", fontFamily: "system-ui, sans-serif" }}>
        <main role="alert" style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: 24 }}>
          <section style={{ width: "min(100%, 440px)" }}>
            <p style={{ margin: "0 0 12px", color: "#a64f45", letterSpacing: ".12em", fontSize: 12 }}>LENDLOOP</p>
            <h1 style={{ margin: "0 0 12px", fontSize: "clamp(28px, 7vw, 40px)", lineHeight: 1.08 }}>We hit an unexpected error.</h1>
            <p style={{ margin: "0 0 24px", lineHeight: 1.6, color: "#625d58" }}>Please reload the page. Your account and saved listings are not affected.</p>
            <button type="button" onClick={() => reset()} style={{ minHeight: 48, padding: "0 20px", border: 0, borderRadius: 8, background: "#292725", color: "#fff", font: "inherit", cursor: "pointer" }}>Reload LendLoop</button>
          </section>
        </main>
      </body>
    </html>
  );
}
