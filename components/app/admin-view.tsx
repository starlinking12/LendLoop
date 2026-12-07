"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import {
  categoryName,
  conditionName,
  Empty,
  Feedback,
  LoanRecord,
  Loading,
  PageHead,
  useAction,
} from "./shared";

export function AdminView() {
  const viewer = useQuery(api.users.viewer, {});
  const isAdmin = viewer?.role === "admin";
  const adminLoans = useQuery(api.borrowRequests.allForAdmin, isAdmin ? {} : "skip");
  const adminUsers = useQuery(api.admin.listUsers, isAdmin ? {} : "skip");
  const adminTools = useQuery(api.tools.listAllForAdmin, isAdmin ? {} : "skip");
  const setTrustedLender = useMutation(api.admin.setTrustedLender);
  const adminRemoveTool = useMutation(api.tools.adminRemove);
  const markReturned = useMutation(api.borrowRequests.markReturned);
  const { busy, notice, error, run, clear } = useAction();

  if (viewer === undefined) return <Loading />;
  // Convex enforces admin access on every query; this only avoids showing a
  // page that would be empty for non-admins.
  if (!isAdmin) {
    return (
      <div className="panel" data-testid="admin-denied">
        <div className="panel__heading"><h1 className="panel__title">Admins only.</h1></div>
        <p>This area is limited to LendLoop administrators.</p>
      </div>
    );
  }
  const activeTools = adminTools?.filter((tool) => tool.removedAt === undefined);

  return (
    <>
      <PageHead label="( Administration )" title="Admin" lede="Members, listings and loan activity." />
      <Feedback notice={notice} error={error} onDismiss={clear} />
      <div className="admin-grid admin-grid--flush">
        <div className="panel">
          <div className="panel__heading"><p className="label">( Members )</p><h2 className="panel__title">Trusted lenders</h2></div>
          {adminUsers === undefined ? <Loading /> : adminUsers.length === 0 ? <Empty title="No members yet." detail="Registered neighbors will appear here." /> : (
            <div className="record-list">
              {adminUsers.map((member) => (
                <article className="record" key={member.userId}>
                  <div className="record__copy">
                    <h3 className="record__title">{member.displayName}</h3>
                    <p>{member.role === "admin" ? "Administrator" : "Community member"}</p>
                    <span>{member.trustedLender ? "Trusted lender" : "Not yet trusted"}</span>
                  </div>
                  {member.role !== "admin" && (
                    <button className="text-action" type="button" disabled={busy} onClick={() => void run(() => setTrustedLender({ userId: member.userId, trusted: !member.trustedLender }), member.trustedLender ? "Trusted status removed." : "Neighbor marked as a trusted lender.")}>
                      {member.trustedLender ? "Remove trust" : "Mark trusted"}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
        <div className="panel">
          <div className="panel__heading"><p className="label">( Public shelf )</p><h2 className="panel__title">Manage listings</h2></div>
          {activeTools === undefined ? <Loading /> : activeTools.length === 0 ? <Empty title="No active listings." detail="New community listings will appear here." /> : (
            <div className="record-list">
              {activeTools.map((tool) => (
                <article className="record" key={tool._id}>
                  <div className="record__copy"><h3 className="record__title">{tool.name}</h3><p>{categoryName(tool.category)} · {conditionName(tool.condition)}</p></div>
                  <button className="text-action text-action--danger" type="button" disabled={busy} onClick={() => { if (window.confirm("Remove this listing from the public shelf? Pending or approved loans must be resolved first.")) void run(() => adminRemoveTool({ toolId: tool._id }), "Listing removed from the public shelf."); }}>Remove</button>
                </article>
              ))}
            </div>
          )}
        </div>
        <div className="panel admin-grid__loans">
          <div className="panel__heading"><p className="label">( Platform activity )</p><h2 className="panel__title">All loans</h2></div>
          {adminLoans === undefined ? <Loading /> : adminLoans.length === 0 ? <Empty title="No loan activity yet." detail="All requests will be visible here for authorized admins." /> : (
            <div className="record-list">
              {adminLoans.map((request) => (
                <LoanRecord key={request._id} request={request} role="admin" busy={busy} onReturn={() => run(() => markReturned({ requestId: request._id }), "Loan marked as returned.")} />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
