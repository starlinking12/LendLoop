"use client";

import { useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { blurFor, categories, categoryImages, categoryName, conditionName, Empty, fallbackImage, ListSkeleton, type LoanRequest } from "./shared";

type Activity = LoanRequest & { updatedAt: number; side: "borrower" | "lender" };

function activityLine(item: Activity) {
  const who = item.side === "borrower" ? "You asked to borrow" : "A neighbor asked to borrow";
  switch (item.status) {
    case "pending":
      return `${who} ${item.toolName}`;
    case "approved":
      return item.side === "borrower"
        ? `Your request for ${item.toolName} was approved`
        : `You approved a loan of ${item.toolName}`;
    case "declined":
      return item.side === "borrower"
        ? `Your request for ${item.toolName} was declined`
        : `You declined a request for ${item.toolName}`;
    default:
      return `${item.toolName} was returned`;
  }
}

export function DashboardView() {
  const viewer = useQuery(api.users.viewer, {});
  const myTools = useQuery(api.tools.listMine, {});
  const myRequests = useQuery(api.borrowRequests.mine, {});
  const incoming = useQuery(api.borrowRequests.incoming, {});

  const firstName = viewer?.displayName?.trim().split(/\s+/)[0];
  const loaded = myTools !== undefined && myRequests !== undefined && incoming !== undefined;
  const myPending = myRequests?.filter((r) => r.status === "pending") ?? [];
  const incomingPending = incoming?.filter((r) => r.status === "pending") ?? [];
  const activity: Activity[] = loaded
    ? [
        ...myRequests.map((r) => ({ ...r, side: "borrower" as const })),
        ...incoming.map((r) => ({ ...r, side: "lender" as const })),
      ]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 5)
    : [];

  return (
    <>
      <section className="dash-hero" aria-labelledby="dash-title">
        <Image className="dash-hero__img" src="/images/hero-workshop.webp" alt="" fill priority placeholder="blur" blurDataURL={blurFor("/images/hero-workshop.webp")} sizes="(max-width: 1200px) 100vw, 1200px" />
        <div className="dash-hero__copy">
          <p className="label">( Your workspace )</p>
          <h1 id="dash-title" className="dash-hero__title">{firstName ? `Welcome back, ${firstName}.` : "Welcome back."}</h1>
          <p className="dash-hero__lede">What you have listed, what you have asked for, and who is asking you.</p>
          <div className="dash-hero__actions">
            <Link className="button button--ink" href="/list-tool">List a tool</Link>
            <Link className="button dash-hero__ghost" href="/marketplace">Browse the marketplace</Link>
          </div>
        </div>
      </section>

      <div className="stat-row" role="group" aria-label="Your numbers">
        <Stat label="Active listings" value={myTools?.length} href="/my-tools" />
        <Stat label="Requests waiting" value={loaded ? myPending.length : undefined} href="/requests" />
        <Stat label="Incoming to answer" value={loaded ? incomingPending.length : undefined} href="/incoming" />
      </div>

      {loaded && myTools.length === 0 && myRequests.length === 0 && incoming.length === 0 && (
        <section className="panel first-run" aria-labelledby="first-run-title">
          <h2 className="panel__title" id="first-run-title">Get started in three steps</h2>
          <ol className="first-run__steps">
            <li><strong>List a tool.</strong> Add one thing you rarely use.</li>
            <li><strong>Browse the shelf.</strong> See what neighbors are lending.</li>
            <li><strong>Send a request.</strong> Pick your dates and wait for the yes.</li>
          </ol>
        </section>
      )}

      <nav className="quick-tiles" aria-label="Quick actions">
        {[
          ["/list-tool", "List a tool", "Put something useful on the shelf", "/images/wrench-hand.webp"],
          ["/marketplace", "Browse the marketplace", "See what neighbors are lending", "/images/neighbors.webp"],
          ["/requests", "Your requests", "Follow what you have asked for", "/images/bench-work.webp"],
        ].map(([href, title, sub, img]) => (
          <Link className="quick-tile" href={href} key={href}>
            <Image src={img} alt="" fill placeholder="blur" blurDataURL={blurFor(img)} sizes="(max-width: 760px) 100vw, 33vw" />
            <span className="quick-tile__text">
              <span className="quick-tile__title">{title}</span>
              <span className="quick-tile__sub">{sub}</span>
            </span>
          </Link>
        ))}
      </nav>

      <section className="dash-cats" aria-labelledby="dash-cats-title">
        <h2 className="panel__title" id="dash-cats-title">Browse by category</h2>
        <div className="dash-cats__row">
          {categories.filter(([key]) => key !== "all").map(([key, label]) => (
            <Link className="dash-cat" key={key} href={`/marketplace?category=${key}`}>
              <Image src={categoryImages[key] ?? fallbackImage} alt="" fill placeholder="blur" blurDataURL={blurFor(categoryImages[key] ?? fallbackImage)} sizes="(max-width: 760px) 40vw, 180px" />
              <span className="dash-cat__name">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="dash-grid">
        <section className="panel" aria-labelledby="dash-listings">
          <div className="panel__heading panel__heading--row">
            <h2 className="panel__title" id="dash-listings">My active listings</h2>
            <Link className="text-action" href="/my-tools">Manage</Link>
          </div>
          {myTools === undefined ? <ListSkeleton /> : myTools.length === 0 ? (
            <Empty title="Your shelf is empty." detail="List one useful tool. It might be exactly what a neighbor needs." action={{ href: "/list-tool", label: "List a tool" }} />
          ) : (
            <div className="record-list">
              {myTools.slice(0, 4).map((tool) => (
                <article className="record record--thumb" key={tool._id}>
                  <span className="record__thumb">
                    <Image src={categoryImages[tool.category] ?? fallbackImage} alt="" fill placeholder="blur" blurDataURL={blurFor(categoryImages[tool.category] ?? fallbackImage)} sizes="64px" />
                  </span>
                  <div className="record__copy">
                    <h3 className="record__title"><Link href={`/tools/${tool._id}`}>{tool.name}</Link></h3>
                    <p>{categoryName(tool.category)} · {conditionName(tool.condition)}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="dash-incoming">
          <div className="panel__heading panel__heading--row">
            <h2 className="panel__title" id="dash-incoming">Incoming requests</h2>
            <Link className="text-action" href="/incoming">Open</Link>
          </div>
          {incoming === undefined ? <ListSkeleton /> : incomingPending.length === 0 ? (
            <Empty title="Nothing waiting for you." detail="New requests for your listings will show up here." />
          ) : (
            <div className="record-list">
              {incomingPending.slice(0, 4).map((r) => (
                <article className="record" key={r._id}>
                  <div className="record__copy">
                    <h3 className="record__title">{r.toolName}</h3>
                    <p>{r.startDate} <span aria-hidden="true">→</span> {r.endDate}</p>
                  </div>
                  <Link className="button button--ink button--small" href="/incoming">Review</Link>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="dash-requests">
          <div className="panel__heading panel__heading--row">
            <h2 className="panel__title" id="dash-requests">My pending requests</h2>
            <Link className="text-action" href="/requests">All requests</Link>
          </div>
          {myRequests === undefined ? <ListSkeleton /> : myPending.length === 0 ? (
            <Empty title="No requests waiting." detail="Browse the shelf and ask to borrow something." action={{ href: "/marketplace", label: "Browse the marketplace" }} />
          ) : (
            <div className="record-list">
              {myPending.slice(0, 4).map((r) => (
                <article className="record" key={r._id}>
                  <div className="record__copy">
                    <h3 className="record__title">{r.toolName}</h3>
                    <p>{r.startDate} <span aria-hidden="true">→</span> {r.endDate}</p>
                  </div>
                  <span className="status-pill status-pill--pending">Pending</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="dash-activity">
          <div className="panel__heading"><h2 className="panel__title" id="dash-activity">Recent activity</h2></div>
          {!loaded ? <ListSkeleton rows={4} /> : activity.length === 0 ? (
            <Empty title="No activity yet." detail="Requests you send or receive will be listed here." />
          ) : (
            <ul className="activity-list">
              {activity.map((item) => (
                <li key={`${item.side}-${item._id}`}>
                  <span>{activityLine(item)}</span>
                  <time dateTime={new Date(item.updatedAt).toISOString()}>
                    {new Date(item.updatedAt).toISOString().slice(0, 10)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Stat({ label, value, href }: { label: string; value: number | undefined; href: string }) {
  return (
    <Link className="stat" href={href}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value === undefined ? <span className="skeleton skeleton-stat" aria-hidden="true" /> : value}</span>
    </Link>
  );
}
