"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Empty, Feedback, LoanRecord, Loading, PageHead, useAction } from "./shared";

export function RequestsView() {
  const myRequests = useQuery(api.borrowRequests.mine, {});
  const markReturned = useMutation(api.borrowRequests.markReturned);
  const { busy, notice, error, run, clear } = useAction();

  return (
    <>
      <PageHead label="( Your borrowing history )" title="My requests" lede="Tools you have asked to borrow." />
      <Feedback notice={notice} error={error} onDismiss={clear} />
      <div className="panel">
        {myRequests === undefined ? (
          <Loading />
        ) : myRequests.length === 0 ? (
          <Empty
            title="No requests yet."
            detail="Browse the shelf and request a tool when you need one."
            action={{ href: "/marketplace", label: "Browse the marketplace" }}
          />
        ) : (
          <div className="record-list">
            {myRequests.map((request) => (
              <LoanRecord
                key={request._id}
                request={request}
                role="borrower"
                busy={busy}
                onReturn={() => run(() => markReturned({ requestId: request._id }), "Loan marked as returned.")}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
