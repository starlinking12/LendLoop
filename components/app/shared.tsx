"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useCallback, useState, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { blurFor } from "../image-blur";
import type { Id } from "../../convex/_generated/dataModel";
import type { UserSessionStatus } from "../user-provisioner";

export const categories = [
  ["all", "All tools"],
  ["power-tools", "Power tools"],
  ["garden", "Garden"],
  ["kitchen", "Kitchen"],
  ["camping", "Camping"],
  ["diy", "DIY"],
  ["other", "Other"],
] as const;

export const conditions = [
  ["new", "New"],
  ["excellent", "Excellent"],
  ["good", "Good"],
  ["well-used", "Well used"],
] as const;

export const categoryImages: Record<string, string> = {
  "power-tools": "/images/category-power.webp",
  garden: "/images/category-garden.webp",
  kitchen: "/images/category-kitchen.webp",
  camping: "/images/category-camping.webp",
  diy: "/images/category-diy.webp",
  other: "/images/category-other.webp",
};

export const fallbackImage = "/images/bench-work.webp";
export { blurFor };

export type Category = (typeof categories)[number][0];
export type ToolCategory = Exclude<Category, "all">;
export type Condition = (typeof conditions)[number][0];

export const SAMPLE_PREFIX = "[Demo] ";
export const isSampleTool = (name: string) => name.startsWith(SAMPLE_PREFIX);
export const sampleToolName = (name: string) => name.replace(/^\[Demo\]\s*/, "");
export const categoryName = (value: string) =>
  categories.find(([key]) => key === value)?.[1] ?? value;
export const conditionName = (value: string) =>
  conditions.find(([key]) => key === value)?.[1] ?? value;
export const isCategory = (value: string | null): value is Category =>
  categories.some(([key]) => key === value);
// The neighbor's own calendar day, not UTC's: the date picker and the server
// both treat these as plain calendar dates.
export const dateToday = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * Turns a caught error into a message safe to show a neighbor. Convex
 * delivers user-facing `ConvexError` text on the error's `data` field; its
 * `message` is a diagnostic wrapper like
 * "[CONVEX M(borrowRequests:create)] Uncaught ConvexError: ... Called by
 * client" that must never reach the UI. Anything that still looks internal
 * falls back to the generic message.
 */
export const errorMessage = (error: unknown) => {
  if (error instanceof Error) {
    const data = (error as { data?: unknown }).data;
    if (typeof data === "string" && data.trim().length > 0) {
      return data;
    }
    const cleaned = error.message
      .replace(/\[CONVEX [^\]]*\]\s*/g, "")
      .replace(/Uncaught (ConvexError|Error): /, "")
      .replace(/\s*Called by client\s*$/, "")
      .trim();
    if (cleaned.length > 0 && !/server error|request id/i.test(cleaned)) {
      return cleaned;
    }
  }
  return GENERIC_ERROR;
};

/** Shared busy/notice/error handling for Convex mutations. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const clear = useCallback(() => {
    setError("");
    setNotice("");
  }, []);

  const run = useCallback(
    async (action: () => Promise<unknown>, success: string) => {
      setBusy(true);
      setError("");
      setNotice("");
      try {
        await action();
        setNotice(success);
        return true;
      } catch (cause) {
        setError(errorMessage(cause));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return { busy, notice, error, run, clear };
}

export function Feedback({
  notice,
  error,
  onDismiss,
}: {
  notice: string;
  error: string;
  onDismiss: () => void;
}) {
  if (!notice && !error) return null;
  return (
    <div
      className={error ? "marketplace__feedback is-error" : "marketplace__feedback"}
      role={error ? "alert" : "status"}
    >
      <span>{error || notice}</span>
      <button type="button" onClick={onDismiss} aria-label="Dismiss message">
        ×
      </button>
    </div>
  );
}

export function PageHead({
  label,
  title,
  lede,
  actions,
}: {
  label: string;
  title: string;
  lede?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div className="page-head__copy">
        <p className="label">{label}</p>
        <h1 className="page-head__title">{title}</h1>
        {lede && <p className="page-head__lede">{lede}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
    </header>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <p className="empty-state" role="status">
      {label}
    </p>
  );
}

/** Shimmering placeholder rows shown while list data is on its way. */
export function ListSkeleton({
  rows = 3,
  label = "Loading…",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div className="skeleton-list" role="status" aria-label={label}>
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, row) => (
        <span className="skeleton-row" key={row} aria-hidden="true">
          <span className="skeleton skeleton-thumb" />
          <span className="skeleton-lines">
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line skeleton-line--short" />
          </span>
        </span>
      ))}
    </div>
  );
}

/** Shimmering placeholder cards shown while grid data is on its way. */
export function GridSkeleton({
  cards = 6,
  label = "Loading…",
}: {
  cards?: number;
  label?: string;
}) {
  return (
    <div className="tool-grid" role="status" aria-label={label}>
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: cards }, (_, card) => (
        <span className="skeleton-card" key={card} aria-hidden="true">
          <span className="skeleton skeleton-card__media" />
          <span className="skeleton-lines skeleton-card__lines">
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line skeleton-line--short" />
          </span>
        </span>
      ))}
    </div>
  );
}

export function Empty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="empty-state">
      <h4>{title}</h4>
      <p>{detail}</p>
      {action && (
        <Link className="button button--ink button--small" href={action.href}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function AccountSetup({
  status,
  stalled,
  onRetry,
}: {
  status: UserSessionStatus;
  stalled: boolean;
  onRetry: () => void;
}) {
  if (status === "error") {
    return (
      <div className="panel" role="alert" data-testid="account-setup">
        <div className="panel__heading">
          <p className="label">( Your account )</p>
          <h3>We couldn’t finish setting up your account.</h3>
        </div>
        <div className="empty-state">
          <p>
            Your sign-in worked, but LendLoop couldn’t create your neighborhood
            profile. Nothing was changed.
          </p>
          <button type="button" className="button button--ink" onClick={onRetry}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="panel"
      role="status"
      aria-live="polite"
      data-testid="account-setup"
    >
      <div className="panel__heading">
        <p className="label">( Your account )</p>
        <h3>Setting up your account…</h3>
      </div>
      <div className="empty-state">
        <p>
          {stalled
            ? "This is taking longer than expected. Check your connection, then try again."
            : "Confirming your session and creating your neighborhood profile. This only takes a moment."}
        </p>
        {stalled && (
          <button type="button" className="button button--ink" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    </div>
  );
}

export type LoanRequest = {
  _id: Id<"borrowRequests">;
  startDate: string;
  endDate: string;
  status: "pending" | "approved" | "declined" | "returned";
  toolId: Id<"tools">;
  toolName: string;
};

type LoanRecordProps = {
  request: LoanRequest;
  role: "borrower" | "lender" | "admin";
  busy: boolean;
  onApprove?: () => void;
  onDecline?: () => void;
  onReturn?: () => void;
};

export function LoanRecord({
  request,
  role,
  busy,
  onApprove,
  onDecline,
  onReturn,
}: LoanRecordProps) {
  const statusLabel =
    request.status.charAt(0).toUpperCase() + request.status.slice(1);
  const activity = useQuery(api.automation.forLoan, { loanId: request._id });
  const latestActivity = activity?.[0];
  return (
    <article className="record loan-record">
      <div className="record__copy">
        <h4>{request.toolName}</h4>
        <p>
          {request.startDate} <span aria-hidden="true">→</span> {request.endDate}
        </p>
        <span className={`status-pill status-pill--${request.status}`}>
          {statusLabel}
        </span>
        <div className="loan-record__activity" aria-label="Notification activity">
          {activity === undefined ? (
            "Checking notification status…"
          ) : latestActivity ? (
            <span>
              Notifications: {latestActivity.eventType.replaceAll("-", " ")} ·{" "}
              {latestActivity.status}
              {latestActivity.status === "failed" ? " — needs attention" : ""}
            </span>
          ) : (
            <span>No notifications yet</span>
          )}
        </div>
      </div>
      <div className="record__actions">
        {role === "lender" && request.status === "pending" && (
          <>
            <button className="button button--ink button--small" type="button" disabled={busy} onClick={onApprove}>
              Approve
            </button>
            <button className="button button--text button--small" type="button" disabled={busy} onClick={onDecline}>
              Decline
            </button>
          </>
        )}
        {request.status === "approved" && role !== "admin" && (
          <button className="button button--ink button--small" type="button" disabled={busy} onClick={onReturn}>
            Mark returned
          </button>
        )}
        {request.status === "approved" && role === "admin" && (
          <button className="button button--ink button--small" type="button" disabled={busy} onClick={onReturn}>
            Admin return
          </button>
        )}
      </div>
    </article>
  );
}
