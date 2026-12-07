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
    <main className="runtime-error" role="alert">
      <section className="runtime-error__content">
        <p className="runtime-error__brand">LENDLOOP</p>
        <h1 className="runtime-error__title">This page hit a snag.</h1>
        <p className="runtime-error__message">
          Something went wrong while loading this page. Please try again.
        </p>
        <button type="button" className="button button--ink" onClick={() => reset()}>
          Try again
        </button>
      </section>
    </main>
  );
}
