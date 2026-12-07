"use client";

import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("LendLoop application error:", error);
    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: error.message || "Unknown root application error",
        digest: error.digest,
      }),
      keepalive: true,
    }).catch(() => {
      // The recovery screen must remain usable when diagnostics are unavailable.
    });
  }, [error]);

  return (
    <html lang="en">
      <body>
        <main className="runtime-error" role="alert">
          <section className="runtime-error__content">
            <p className="runtime-error__brand">LENDLOOP</p>
            <h1 className="runtime-error__title">We hit an unexpected error.</h1>
            <p className="runtime-error__message">
              Something went wrong while loading LendLoop. Please try again.
            </p>
            <button type="button" className="button button--ink" onClick={() => reset()}>
              Reload LendLoop
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
