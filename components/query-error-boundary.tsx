"use client";

import { Component, type ReactNode } from "react";

type QueryErrorBoundaryProps = {
  children: ReactNode;
  /** Short, user-facing summary of what failed. */
  title: string;
  /** User-facing guidance; must not contain internal error details. */
  detail: string;
  /** Stable label used for diagnostics (never user data). */
  context: string;
};

type QueryErrorBoundaryState = {
  failed: boolean;
};

/**
 * Keeps a failed data region (for example, a Convex query that throws during
 * render) from unmounting the whole application. The rest of the page stays
 * usable, and the failed region offers an explicit retry.
 */
export class QueryErrorBoundary extends Component<
  QueryErrorBoundaryProps,
  QueryErrorBoundaryState
> {
  state: QueryErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): QueryErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    // Diagnostics stay sanitized: a message, a digest, and a fixed context.
    console.error(`[LendLoop] ${this.props.context} failed:`, error);
    try {
      void fetch("/api/client-errors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: (error.message || "Unknown section error").slice(0, 500),
          digest:
            typeof (error as Error & { digest?: string }).digest === "string"
              ? (error as Error & { digest?: string }).digest
              : undefined,
          context: this.props.context,
        }),
        keepalive: true,
      }).catch(() => {
        // Error reporting is best-effort and must never break recovery.
      });
    } catch {
      // Ignore reporting failures.
    }
  }

  reset = () => {
    this.setState({ failed: false });
  };

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }

    return (
      <section
        className="shelf"
        aria-labelledby="marketplace-error-title"
        role="alert"
        data-testid="marketplace-error"
      >
        <div className="container">
          <div className="panel panel--wide">
            <div className="panel__heading">
              <p className="label">( The neighborhood shelf )</p>
              <h2 id="marketplace-error-title">{this.props.title}</h2>
            </div>
            <div className="empty-state">
              <p>{this.props.detail}</p>
              <button
                type="button"
                className="button button--ink"
                onClick={this.reset}
              >
                Try again
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }
}
