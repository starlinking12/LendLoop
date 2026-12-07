"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Empty, Feedback, LoanRecord, Loading, PageHead, useAction } from "./shared";

export function IncomingView() {
  const incoming = useQuery(api.borrowRequests.incoming, {});
  const approve = useMutation(api.borrowRequests.approve);
  const decline = useMutation(api.borrowRequests.decline);
  const markReturned = useMutation(api.borrowRequests.markReturned);
  const { busy, notice, error, run, clear } = useAction();

  return (
    <>
      <PageHead label="( Neighbors need your tools )" title="Incoming requests" lede="People asking to borrow what you have listed." />
      <Feedback notice={notice} error={error} onDismiss={clear} />
      <div className="panel">
        {incoming === undefined ? (
          <Loading />
        ) : incoming.length === 0 ? (
          <Empty
            title="Nothing waiting for you."
            detail="New borrowing requests for your listings will appear here."
            action={{ href: "/list-tool", label: "List a tool" }}
          />
        ) : (
          <div className="record-list">
            {incoming.map((request) => (
              <LoanRecord
                key={request._id}
                request={request}
                role="lender"
                busy={busy}
                onApprove={() => run(() => approve({ requestId: request._id }), "Request approved.")}
                onDecline={() => run(() => decline({ requestId: request._id }), "Request declined.")}
                onReturn={() => run(() => markReturned({ requestId: request._id }), "Loan marked as returned.")}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
