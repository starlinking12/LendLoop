"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import Image from "next/image";
import { useMemo, useState, type FormEvent } from "react";
import { api } from "../convex/_generated/api";
import type { Id } from "../convex/_generated/dataModel";
import {
  useUserSession,
  type UserSessionStatus,
} from "./user-provisioner";

const categories = [
  ["all", "All tools"],
  ["power-tools", "Power tools"],
  ["garden", "Garden"],
  ["kitchen", "Kitchen"],
  ["camping", "Camping"],
  ["diy", "DIY"],
  ["other", "Other"],
] as const;

const conditions = [
  ["new", "New"],
  ["excellent", "Excellent"],
  ["good", "Good"],
  ["well-used", "Well used"],
] as const;

const categoryImages: Record<string, string> = {
  "power-tools": "/images/category-power.webp",
  garden: "/images/category-garden.webp",
  kitchen: "/images/category-kitchen.webp",
  camping: "/images/category-camping.webp",
  diy: "/images/category-diy.webp",
  other: "/images/category-other.webp",
};

const fallbackImage = "/images/bench-work.webp";

type Category = (typeof categories)[number][0];
type Condition = (typeof conditions)[number][0];
type Section = "browse" | "listings" | "requests" | "incoming" | "admin";

const categoryName = (value: string) =>
  categories.find(([key]) => key === value)?.[1] ?? value;
const conditionName = (value: string) =>
  conditions.find(([key]) => key === value)?.[1] ?? value;
const dateToday = () => new Date().toISOString().slice(0, 10);
const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message.replace(/^Uncaught Error: /, "")
    : "Something went wrong. Please try again.";

export function Marketplace() {
  const { isLoaded, isSignedIn } = useAuth();
  const {
    status: sessionStatus,
    isReady,
    stalled,
    retry,
  } = useUserSession();
  const [section, setSection] = useState<Section>("browse");
  const [category, setCategory] = useState<Category>("all");
  const [toolName, setToolName] = useState("");
  const [toolCategory, setToolCategory] = useState<Exclude<Category, "all">>("other");
  const [condition, setCondition] = useState<Condition>("good");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<Id<"tools"> | null>(null);
  const [requestTool, setRequestTool] = useState<Id<"tools"> | null>(null);
  const [startDate, setStartDate] = useState(dateToday());
  const [endDate, setEndDate] = useState(dateToday());
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const viewer = useQuery(api.users.viewer, isSignedIn ? {} : "skip");
  const publicTools = useQuery(
    api.tools.listPublic,
    category === "all" ? {} : { category },
  );
  const signedIn = Boolean(isLoaded && isSignedIn);
  // User-scoped functions throw "Account setup required" until the Convex
  // user row exists. Skip them until provisioning confirms it, instead of
  // subscribing during the sign-in transition.
  const privateQueriesReady = signedIn && isReady;
  const myTools = useQuery(
    api.tools.listMine,
    privateQueriesReady ? {} : "skip",
  );
  const myRequests = useQuery(
    api.borrowRequests.mine,
    privateQueriesReady ? {} : "skip",
  );
  const incoming = useQuery(
    api.borrowRequests.incoming,
    privateQueriesReady ? {} : "skip",
  );
  const isAdmin = privateQueriesReady && viewer?.role === "admin";
  const adminLoans = useQuery(api.borrowRequests.allForAdmin, isAdmin ? {} : "skip");
  const adminUsers = useQuery(api.admin.listUsers, isAdmin ? {} : "skip");
  const adminTools = useQuery(api.tools.listAllForAdmin, isAdmin ? {} : "skip");

  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);
  const createRequest = useMutation(api.borrowRequests.create);
  const approveRequest = useMutation(api.borrowRequests.approve);
  const declineRequest = useMutation(api.borrowRequests.decline);
  const markReturned = useMutation(api.borrowRequests.markReturned);
  const setTrustedLender = useMutation(api.admin.setTrustedLender);
  const adminRemoveTool = useMutation(api.tools.adminRemove);

  const counts = useMemo(() => ({
    listings: myTools?.length ?? 0,
    requests: myRequests?.length ?? 0,
    incoming: incoming?.filter((item) => item.status === "pending").length ?? 0,
  }), [myTools, myRequests, incoming]);

  const resetForm = () => {
    setToolName("");
    setToolCategory("other");
    setCondition("good");
    setDescription("");
    setEditingId(null);
  };

  const runAction = async (action: () => Promise<unknown>, success: string) => {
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
  };

  const submitTool = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = { name: toolName, category: toolCategory, condition, description };
    const ok = await runAction(
      () => editingId
        ? updateTool({ toolId: editingId, ...input })
        : createTool(input),
      editingId ? "Your listing has been updated." : "Your tool is now listed.",
    );
    if (ok) resetForm();
  };

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!requestTool) return;
    const ok = await runAction(
      () => createRequest({ toolId: requestTool, startDate, endDate }),
      "Your borrowing request has been sent to the lender.",
    );
    if (ok) setRequestTool(null);
  };

  const editTool = (tool: NonNullable<typeof myTools>[number]) => {
    setEditingId(tool._id);
    setToolName(tool.name);
    setToolCategory(tool.category);
    setCondition(tool.condition);
    setDescription(tool.description);
    setSection("listings");
    setError("");
    setNotice("");
  };

  const performLoanAction = (
    action: (args: { requestId: Id<"borrowRequests"> }) => Promise<unknown>,
    requestId: Id<"borrowRequests">,
    message: string,
  ) => runAction(() => action({ requestId }), message);

  // Signing out (or losing admin access) must not leave the content area
  // empty on a tab that is no longer available.
  const activeSection: Section =
    !signedIn && section !== "browse"
      ? "browse"
      : section === "admin" && !isAdmin
        ? "browse"
        : section;
  const tabs: { id: Section; label: string; count?: number }[] = [
    { id: "browse", label: "Browse" },
    ...(signedIn ? [
      { id: "listings" as const, label: "My listings", count: counts.listings },
      { id: "requests" as const, label: "My requests", count: counts.requests },
      { id: "incoming" as const, label: "Incoming", count: counts.incoming },
    ] : []),
    ...(viewer?.role === "admin" ? [{ id: "admin" as const, label: "Admin" }] : []),
  ];

  return (
    <section className="shelf" id="shelf" aria-label="LendLoop marketplace">
      <div className="container">
        <header className="shelf__head">
          <p className="label">( The live shelf )</p>
          <div className="shelf__title-row">
            <h2 className="shelf__title">
              Good tools,
              <br />
              <span className="dim">close to home.</span>
            </h2>
            <div>
              <p className="shelf__lede">
                Find what you need for the next project — or put a useful tool
                back into circulation.
              </p>
              <span className="live-pill" style={{ marginTop: 14 }}>
                <i aria-hidden="true" />
                {publicTools === undefined
                  ? "Live catalog"
                  : `${publicTools.length} on the shelf`}
              </span>
            </div>
          </div>
        </header>

        {activeSection === "browse" && (
          <div className="category-grid" aria-label="Browse by category">
            {categories
              .filter(([key]) => key !== "all")
              .map(([key, label], index) => (
                <button
                  className="category-card"
                  key={key}
                  type="button"
                  aria-pressed={category === key}
                  onClick={() =>
                    setCategory(category === key ? "all" : key)
                  }
                >
                  <Image
                    src={categoryImages[key] ?? fallbackImage}
                    alt=""
                    fill
                    sizes="(max-width: 760px) 50vw, 33vw"
                  />
                  <span className="category-card__index">
                    (0{index + 1})
                  </span>
                  <span className="category-card__name">
                    {label}
                    <span aria-hidden="true">↗</span>
                  </span>
                </button>
              ))}
          </div>
        )}

        {(signedIn || viewer?.role === "admin") && (
          <nav className="marketplace__tabs" aria-label="Marketplace sections">
            {tabs.map((tab) => (
              <button
                className={activeSection === tab.id ? "marketplace__tab is-active" : "marketplace__tab"}
                key={tab.id}
                type="button"
                aria-current={activeSection === tab.id ? "page" : undefined}
                onClick={() => { setSection(tab.id); setError(""); setNotice(""); }}
              >
                {tab.label}
                {tab.count !== undefined && <span className="marketplace__count">{tab.count}</span>}
              </button>
            ))}
          </nav>
        )}

        {(notice || error) && (
          <div className={error ? "marketplace__feedback is-error" : "marketplace__feedback"} role={error ? "alert" : "status"}>
            <span>{error || notice}</span>
            <button type="button" onClick={() => { setError(""); setNotice(""); }} aria-label="Dismiss message">×</button>
          </div>
        )}

        {activeSection !== "browse" && signedIn && !isReady && (
          <AccountSetup status={sessionStatus} stalled={stalled} onRetry={retry} />
        )}

        {activeSection === "browse" && (
          <div className="marketplace__content">
            <div className="shelf__toolbar">
              <div>
                <h3>Available tools</h3>
                <p>Browse the public shelf. Lender details stay private until a request is made.</p>
              </div>
              <label className="field field--filter">
                <span>Category</span>
                <select value={category} onChange={(event) => setCategory(event.target.value as Category)}>
                  {categories.map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                </select>
              </label>
            </div>
            {publicTools === undefined ? <Loading /> : publicTools.length === 0 ? (
              <div className="empty-shelf">
                <div className="empty-shelf__media">
                  <Image
                    src="/images/bench-work.webp"
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, 40vw"
                  />
                </div>
                <div className="empty-shelf__body">
                  <p className="label">( Nothing here yet )</p>
                  <h3>The shelf is waiting for its first tool.</h3>
                  <p>
                    When neighbors list something, it will appear here. A
                    ladder, a drill, a tent — the useful things we rarely need
                    twice.
                  </p>
                </div>
              </div>
            ) : (
              <div className="tool-grid">
                {publicTools.map((tool) => (
                  <article className="tool-card" key={tool.toolId}>
                    <div className="tool-card__media">
                      <Image
                        src={categoryImages[tool.category] ?? fallbackImage}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw"
                      />
                    </div>
                    <div className="tool-card__topline"><span>{categoryName(tool.category)}</span><span>Loanable</span></div>
                    <div className="tool-card__body">
                      <h4>{tool.name}</h4>
                      <p>Shared by a neighbor</p>
                      {signedIn ? (
                        isReady ? (
                          <button className="button button--ink tool-card__action" type="button" onClick={() => { setRequestTool(tool.toolId); setStartDate(dateToday()); setEndDate(dateToday()); }}>
                            Request this tool <span aria-hidden="true">↗</span>
                          </button>
                        ) : (
                          <p className="tool-card__signin">Setting up your account…</p>
                        )
                      ) : <p className="tool-card__signin">Sign in to request a loan.</p>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {activeSection === "listings" && signedIn && isReady && (
          <div className="marketplace__split">
            <form className="panel listing-form" onSubmit={submitTool}>
              <div className="panel__heading"><p className="label">{editingId ? "( Edit your listing )" : "( Give a tool a second life )"}</p><h3>{editingId ? "Update listing" : "List a tool"}</h3></div>
              <label className="field"><span>Tool name</span><input required minLength={2} maxLength={80} value={toolName} onChange={(event) => setToolName(event.target.value)} placeholder="e.g. Cordless drill" /></label>
              <div className="field-row">
                <label className="field"><span>Category</span><select value={toolCategory} onChange={(event) => setToolCategory(event.target.value as Exclude<Category, "all">)}>{categories.filter(([key]) => key !== "all").map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
                <label className="field"><span>Condition</span><select value={condition} onChange={(event) => setCondition(event.target.value as Condition)}>{conditions.map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
              </div>
              <label className="field"><span>Description <small>Optional</small></span><textarea maxLength={500} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A few helpful details about the tool…" /></label>
              <div className="listing-form__actions">
                <button className="button button--ink" type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Publish listing"}</button>
                {editingId && <button className="button button--text" type="button" onClick={resetForm}>Cancel edit</button>}
              </div>
            </form>
            <div className="panel panel--list">
              <div className="panel__heading"><p className="label">( Your contribution )</p><h3>My listings <span className="heading-count">{myTools?.length ?? 0}</span></h3></div>
              {myTools === undefined ? <Loading /> : myTools.length === 0 ? <Empty title="Your shelf is empty." detail="List a tool to let someone nearby borrow it." /> : (
                <div className="record-list">
                  {myTools.map((tool) => <article className="record" key={tool._id}>
                    <div className="record__copy"><h4>{tool.name}</h4><p>{categoryName(tool.category)} · {conditionName(tool.condition)}</p><span>{tool.description || "No description added"}</span></div>
                    <div className="record__actions">
                      <button className="text-action" type="button" onClick={() => editTool(tool)}>Edit</button>
                      <button className="text-action text-action--danger" type="button" disabled={busy} onClick={() => { if (window.confirm("Remove this listing? It cannot be removed while a request is pending or a loan is approved.")) void runAction(() => removeTool({ toolId: tool._id }), "Listing removed from the public shelf."); }}>Remove</button>
                    </div>
                  </article>)}
                </div>
              )}
            </div>
          </div>
        )}

        {activeSection === "requests" && signedIn && isReady && (
          <div className="panel panel--wide">
            <div className="panel__heading"><p className="label">( Your borrowing history )</p><h3>My requests</h3></div>
            {myRequests === undefined ? <Loading /> : myRequests.length === 0 ? <Empty title="No requests yet." detail="Browse the shelf and request a tool when you need one." /> : (
              <div className="record-list">{myRequests.map((request) => <LoanRecord key={request._id} request={request} role="borrower" onReturn={() => performLoanAction(markReturned, request._id, "Loan marked as returned.")} busy={busy} />)}</div>
            )}
          </div>
        )}

        {activeSection === "incoming" && signedIn && isReady && (
          <div className="panel panel--wide">
            <div className="panel__heading"><p className="label">( Neighbors need your tools )</p><h3>Incoming requests</h3></div>
            {incoming === undefined ? <Loading /> : incoming.length === 0 ? <Empty title="Nothing waiting for you." detail="New borrowing requests for your listings will appear here." /> : (
              <div className="record-list">{incoming.map((request) => <LoanRecord key={request._id} request={request} role="lender" busy={busy} onApprove={() => performLoanAction(approveRequest, request._id, "Request approved.")} onDecline={() => performLoanAction(declineRequest, request._id, "Request declined.")} onReturn={() => performLoanAction(markReturned, request._id, "Loan marked as returned.")} />)}</div>
            )}
          </div>
        )}

        {activeSection === "admin" && isAdmin && (
          <div className="admin-grid">
            <div className="panel">
              <div className="panel__heading"><p className="label">( Members )</p><h3>Trusted lenders</h3></div>
              {adminUsers === undefined ? <Loading /> : adminUsers.length === 0 ? <Empty title="No members yet." detail="Registered neighbors will appear here." /> : (
                <div className="record-list">{adminUsers.map((member) => (
                  <article className="record" key={member.userId}>
                    <div className="record__copy"><h4>{member.displayName}</h4><p>{member.role === "admin" ? "Administrator" : "Community member"}</p><span>{member.trustedLender ? "Trusted lender" : "Not yet trusted"}</span></div>
                    {member.role !== "admin" && <button className="text-action" type="button" disabled={busy} onClick={() => void runAction(() => setTrustedLender({ userId: member.userId, trusted: !member.trustedLender }), member.trustedLender ? "Trusted status removed." : "Neighbor marked as a trusted lender.")}>{member.trustedLender ? "Remove trust" : "Mark trusted"}</button>}
                  </article>
                ))}</div>
              )}
            </div>
            <div className="panel">
              <div className="panel__heading"><p className="label">( Public shelf )</p><h3>Manage listings</h3></div>
              {adminTools === undefined ? <Loading /> : adminTools.filter((tool) => tool.removedAt === undefined).length === 0 ? <Empty title="No active listings." detail="New community listings will appear here." /> : (
                <div className="record-list">{adminTools.filter((tool) => tool.removedAt === undefined).map((tool) => (
                  <article className="record" key={tool._id}>
                    <div className="record__copy"><h4>{tool.name}</h4><p>{categoryName(tool.category)} · {conditionName(tool.condition)}</p></div>
                    <button className="text-action text-action--danger" type="button" disabled={busy} onClick={() => { if (window.confirm("Remove this listing from the public shelf? Pending or approved loans must be resolved first.")) void runAction(() => adminRemoveTool({ toolId: tool._id }), "Listing removed from the public shelf."); }}>Remove</button>
                  </article>
                ))}</div>
              )}
            </div>
            <div className="panel panel--wide admin-grid__loans">
              <div className="panel__heading"><p className="label">( Platform activity )</p><h3>All loans</h3></div>
              {adminLoans === undefined ? <Loading /> : adminLoans.length === 0 ? <Empty title="No loan activity yet." detail="All requests will be visible here for authorized admins." /> : (
                <div className="record-list">{adminLoans.map((request) => <LoanRecord key={request._id} request={request} role="admin" busy={busy} onReturn={() => performLoanAction(markReturned, request._id, "Loan marked as returned.")} />)}</div>
              )}
            </div>
          </div>
        )}

        {!signedIn && <p className="marketplace__guest-note">Want to share a tool or request a loan? Sign in to join the neighborhood shelf.</p>}

        {requestTool && (
          <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setRequestTool(null); }}>
            <section className="request-dialog" role="dialog" aria-modal="true" aria-labelledby="request-title">
              <button className="request-dialog__close" type="button" aria-label="Close request form" onClick={() => setRequestTool(null)}>×</button>
              <p className="label">( Borrow from a neighbor )</p>
              <h3 id="request-title">Choose your dates</h3>
              <p>Pick the dates you need this tool. The lender will receive your request.</p>
              <form onSubmit={submitRequest}>
                <div className="field-row">
                  <label className="field"><span>Start date</span><input required type="date" min={dateToday()} value={startDate} onChange={(event) => { const next = event.target.value; setStartDate(next); if (endDate < next) setEndDate(next); }} /></label>
                  <label className="field"><span>End date</span><input required type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
                </div>
                <button className="button button--ink" type="submit" disabled={busy}>{busy ? "Sending…" : "Send request"}</button>
              </form>
            </section>
          </div>
        )}
      </div>
    </section>
  );
}

function AccountSetup({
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
      <div className="panel panel--wide" role="alert" data-testid="account-setup">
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
      className="panel panel--wide"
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

function Loading() {
  return <p className="empty-state" role="status">Loading…</p>;
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><h4>{title}</h4><p>{detail}</p></div>;
}

type LoanRecordProps = {
  request: {
    _id: Id<"borrowRequests">;
    startDate: string;
    endDate: string;
    status: "pending" | "approved" | "declined" | "returned";
    toolId: Id<"tools">;
    toolName: string;
  };
  role: "borrower" | "lender" | "admin";
  busy: boolean;
  onApprove?: () => void;
  onDecline?: () => void;
  onReturn?: () => void;
};

function LoanRecord({ request, role, busy, onApprove, onDecline, onReturn }: LoanRecordProps) {
  const statusLabel = request.status.charAt(0).toUpperCase() + request.status.slice(1);
  const activity = useQuery(api.automation.forLoan, { loanId: request._id });
  const latestActivity = activity?.[0];
  return (
    <article className="record loan-record">
      <div className="record__copy">
        <h4>{request.toolName}</h4>
        <p>{request.startDate} <span aria-hidden="true">→</span> {request.endDate}</p>
        <span className={`status-pill status-pill--${request.status}`}>{statusLabel}</span>
        <div className="loan-record__activity" aria-label="Notification activity">
          {activity === undefined ? "Checking notification status…" : latestActivity
            ? <span>Notifications: {latestActivity.eventType.replaceAll("-", " ")} · {latestActivity.status}{latestActivity.status === "failed" ? " — needs attention" : ""}</span>
            : <span>No notifications yet</span>}
        </div>
      </div>
      <div className="record__actions">
        {role === "lender" && request.status === "pending" && <>
          <button className="button button--ink button--small" type="button" disabled={busy} onClick={onApprove}>Approve</button>
          <button className="button button--text button--small" type="button" disabled={busy} onClick={onDecline}>Decline</button>
        </>}
        {request.status === "approved" && role !== "admin" && <button className="button button--ink button--small" type="button" disabled={busy} onClick={onReturn}>Mark returned</button>}
        {request.status === "approved" && role === "admin" && <button className="button button--ink button--small" type="button" disabled={busy} onClick={onReturn}>Admin return</button>}
      </div>
    </article>
  );
}
