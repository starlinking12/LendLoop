"use client";

import { useAuth } from "../auth";
import { useQuery } from "convex/react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { useUserSession } from "../user-provisioner";
import { RequestDialog } from "./request-dialog";
import {
  blurFor,
  categories,
  categoryImages,
  categoryName,
  fallbackImage,
  isCategory,
  isSampleTool,
  sampleToolName,
  GridSkeleton,
  PageHead,
  type Category,
} from "./shared";

type PublicTool = {
  toolId: Id<"tools">;
  name: string;
  category: Exclude<Category, "all">;
};

/**
 * `initialTools` is the public shelf rendered on the server (refreshed every
 * minute). It paints the cards immediately; the live Convex query takes over
 * once its connection is up, so far-away visitors don't stare at a skeleton
 * while the websocket and auth handshakes finish.
 */
export function MarketplaceView({ initialTools }: { initialTools?: PublicTool[] }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { isReady } = useUserSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get("category");
  const category: Category = isCategory(requested) ? requested : "all";
  const signedIn = Boolean(isLoaded && isSignedIn);
  const [requestTool, setRequestTool] = useState<Id<"tools"> | null>(null);
  const [sent, setSent] = useState(false);

  const liveTools = useQuery(
    api.tools.listPublic,
    category === "all" ? {} : { category },
  );
  const publicTools =
    liveTools ??
    (initialTools && category === "all"
      ? initialTools
      : initialTools?.filter((tool) => tool.category === category));

  const hrefFor = (next: Category) =>
    next === "all" ? pathname : `${pathname}?category=${next}`;

  return (
    <>
      <PageHead
        label="( The live shelf )"
        title="Good tools, close to home."
        lede="Find what you need for the next project, or put a useful tool back into circulation."
        actions={
          <span className="live-pill">
            <i aria-hidden="true" />
            {publicTools === undefined
              ? "Live catalog"
              : `${publicTools.length} on the shelf`}
          </span>
        }
      />

      <nav className="category-grid" aria-label="Browse by category">
        {categories
          .filter(([key]) => key !== "all")
          .map(([key, label], index) => (
            <Link
              className="category-card"
              key={key}
              href={hrefFor(category === key ? "all" : key)}
              aria-current={category === key ? "true" : undefined}
              scroll={false}
            >
              <Image
                src={categoryImages[key] ?? fallbackImage}
                alt=""
                fill
                placeholder="blur"
                blurDataURL={blurFor(categoryImages[key] ?? fallbackImage)}
                sizes="(max-width: 760px) 50vw, 33vw"
              />
              <span className="category-card__index">(0{index + 1})</span>
              <span className="category-card__name">
                {label}
                <span aria-hidden="true">↗</span>
              </span>
            </Link>
          ))}
      </nav>

      {sent && (
        <div className="marketplace__feedback" role="status">
          <span>Your borrowing request has been sent to the lender.</span>
          <button type="button" onClick={() => setSent(false)} aria-label="Dismiss message">
            ×
          </button>
        </div>
      )}

      <div className="marketplace__content">
        <div className="shelf__toolbar">
          <div>
            <h2>Available tools</h2>
            <p>Browse the public shelf. Lender details stay private until a request is made.</p>
          </div>
          <label className="field field--filter">
            <span>Category</span>
            <select
              value={category}
              onChange={(event) => {
                const next = event.target.value as Category;
                router.replace(hrefFor(next), { scroll: false });
              }}
            >
              {categories.map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {publicTools === undefined ? (
          <GridSkeleton />
        ) : publicTools.length === 0 ? (
          <div className="empty-shelf">
            <div className="empty-shelf__media">
              <Image
                src="/images/bench-work.webp"
                alt=""
                fill
                placeholder="blur"
                blurDataURL={blurFor("/images/bench-work.webp")}
                sizes="(max-width: 640px) 100vw, 40vw"
              />
            </div>
            <div className="empty-shelf__body">
              <p className="label">( Nothing here yet )</p>
              <h3>
                {category === "all"
                  ? "The shelf is waiting for its first tool."
                  : `No listings in ${categoryName(category).toLowerCase()} yet.`}
              </h3>
              <p>
                When neighbors list something, it will appear here. A ladder, a
                drill, a tent: the useful things we rarely need twice.
              </p>
              <Link className="button button--ink button--small" href="/list-tool">
                List the first tool
              </Link>
            </div>
          </div>
        ) : (
          <div className="tool-grid">
            {publicTools.map((tool) => {
              const sample = isSampleTool(tool.name);
              return (
                <article className="tool-card" key={tool.toolId}>
                  <div className="tool-card__media">
                    <Image
                      src={categoryImages[tool.category] ?? fallbackImage}
                      alt=""
                      fill
                      placeholder="blur"
                      blurDataURL={blurFor(categoryImages[tool.category] ?? fallbackImage)}
                      sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw"
                    />
                  </div>
                  <div className="tool-card__topline">
                    <span>{categoryName(tool.category)}</span>
                    <span>{sample ? "Sample" : "Loanable"}</span>
                  </div>
                  <div className="tool-card__body">
                    <h3>
                      <Link href={`/tools/${tool.toolId}`}>
                        {sample ? sampleToolName(tool.name) : tool.name}
                      </Link>
                    </h3>
                    <p>
                      {sample
                        ? "Sample listing — not real, and cannot be borrowed."
                        : "Shared by a neighbor"}
                    </p>
                    {sample ? (
                      <p className="tool-card__signin">Sample only — not requestable.</p>
                    ) : signedIn ? (
                      isReady ? (
                        <button
                          className="button button--ink tool-card__action"
                          type="button"
                          onClick={() => setRequestTool(tool.toolId)}
                        >
                          Request this tool <span aria-hidden="true">↗</span>
                        </button>
                      ) : (
                        <p className="tool-card__signin">Setting up your account…</p>
                      )
                    ) : (
                      <p className="tool-card__signin">Sign in to request a loan.</p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {requestTool && (
        <RequestDialog
          toolId={requestTool}
          onClose={() => setRequestTool(null)}
          onSent={() => setSent(true)}
        />
      )}
    </>
  );
}
