"use client";

import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("LendLoop route error:", error);
  }, [error]);

  return (
    <main
      role="alert"
      style={{
        minHeight: "100svh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "#f5f2ed",
        color: "#211f1d",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <section style={{ width: "min(100%, 440px)" }}>
        <p style={{ margin: "0 0 12px", color: "#a64f45", letterSpacing: ".12em", fontSize: 12 }}>
          LENDLOOP
        </p>
        <h1 style={{ margin: "0 0 12px", fontSize: "clamp(28px, 7vw, 40px)", lineHeight: 1.08 }}>
          This page hit a snag.
        </h1>
        <p style={{ margin: "0 0 24px", lineHeight: 1.6, color: "#625d58" }}>
          Your account and listings have not been deleted. Try loading this page again.
        </p>
        <button
          type="button"
          onClick={() => reset()}
          style={{
            minHeight: 48,
            padding: "0 20px",
            border: 0,
            borderRadius: 8,
            background: "#292725",
            color: "#fff",
            font: "inherit",
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </section>
    </main>
  );
}
