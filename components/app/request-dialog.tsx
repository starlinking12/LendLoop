"use client";

import { useMutation } from "convex/react";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { dateToday, Feedback, useAction } from "./shared";

export function RequestDialog({
  toolId,
  onClose,
  onSent,
}: {
  toolId: Id<"tools">;
  onClose: () => void;
  onSent?: () => void;
}) {
  const createRequest = useMutation(api.borrowRequests.create);
  const [startDate, setStartDate] = useState(dateToday());
  const [endDate, setEndDate] = useState(dateToday());
  const { busy, notice, error, run, clear } = useAction();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ok = await run(
      () => createRequest({ toolId, startDate, endDate }),
      "Your borrowing request has been sent to the lender.",
    );
    if (ok) {
      onSent?.();
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="request-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-title"
      >
        <button
          className="request-dialog__close"
          type="button"
          aria-label="Close request form"
          onClick={onClose}
        >
          ×
        </button>
        <p className="label">( Borrow from a neighbor )</p>
        <h3 id="request-title">Choose your dates</h3>
        <p>Pick the dates you need this tool. The lender will receive your request.</p>
        <Feedback notice={notice} error={error} onDismiss={clear} />
        <form onSubmit={submit}>
          <div className="field-row">
            <label className="field">
              <span>Start date</span>
              <input
                required
                autoFocus
                type="date"
                min={dateToday()}
                value={startDate}
                onChange={(event) => {
                  const next = event.target.value;
                  setStartDate(next);
                  if (endDate < next) setEndDate(next);
                }}
              />
            </label>
            <label className="field">
              <span>End date</span>
              <input
                required
                type="date"
                min={startDate}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </label>
          </div>
          <button className="button button--ink" type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send request"}
          </button>
        </form>
      </section>
    </div>
  );
}
