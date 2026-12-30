"use client";

import { useAuth } from "../auth";
import { useQuery } from "convex/react";
import Image from "next/image";
import { blurFor } from "../image-blur";
import Link from "next/link";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { AuthControls } from "../auth-controls";
import { useUserSession } from "../user-provisioner";
import { RequestDialog } from "./request-dialog";
import {
  categoryImages,
  categoryName,
  fallbackImage,
  isSampleTool,
  sampleToolName,
  Loading,
} from "./shared";

export function ToolDetailView({ toolId }: { toolId: string }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { isReady } = useUserSession();
  const signedIn = Boolean(isLoaded && isSignedIn);
  const tool = useQuery(api.tools.getPublic, { toolId });
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);

  if (tool === undefined) return <Loading />;

  if (tool === null) {
    return (
      <div className="panel" data-testid="tool-not-found">
        <div className="panel__heading">
          <p className="label">( Not on the shelf )</p>
          <h1 className="panel__title">This tool isn’t available.</h1>
        </div>
        <p>
          It may have been removed by its owner, or the link is wrong. The
          shelf has plenty of other things to borrow.
        </p>
        <Link className="button button--ink" href="/marketplace">
          Back to the marketplace
        </Link>
      </div>
    );
  }

  const sample = isSampleTool(tool.name);
  const displayName = sample ? sampleToolName(tool.name) : tool.name;

  return (
    <>
      <p className="breadcrumb">
        <Link href="/marketplace">Marketplace</Link>
        <span aria-hidden="true"> / </span>
        <span>{displayName}</span>
      </p>
      <article className="tool-detail">
        <div className="tool-detail__media">
          <Image
            src={categoryImages[tool.category] ?? fallbackImage}
            alt=""
            fill
            priority
            placeholder="blur"
            blurDataURL={blurFor(categoryImages[tool.category] ?? fallbackImage)}
            sizes="(max-width: 900px) 100vw, 50vw"
          />
        </div>
        <div className="tool-detail__body">
          <p className="label">
            ( {categoryName(tool.category)}{sample ? " · Sample" : ""} )
          </p>
          <h1 className="page-head__title">{displayName}</h1>
          <p className="page-head__lede">
            {sample
              ? "Sample listing only — not a real item, and cannot be borrowed."
              : "Shared by a neighbor. Lender details stay private until a request is made."}
          </p>
          {sent && (
            <div className="marketplace__feedback" role="status">
              <span>Your borrowing request has been sent to the lender.</span>
            </div>
          )}
          {sample ? (
            <p className="tool-card__signin">Sample only — not requestable.</p>
          ) : signedIn ? (
            isReady ? (
              <button className="button button--ink" type="button" onClick={() => setOpen(true)}>
                Request this tool
              </button>
            ) : (
              <p className="tool-card__signin">Setting up your account…</p>
            )
          ) : (
            <div className="tool-detail__signin">
              <p>Sign in to request a loan.</p>
              <AuthControls
                label="Sign in"
                ariaLabel="Sign in to request this tool"
                className="button button--ink"
                redirectUrl={`/tools/${tool.toolId}`}
              />
            </div>
          )}
        </div>
      </article>
      {open && (
        <RequestDialog
          toolId={tool.toolId}
          onClose={() => setOpen(false)}
          onSent={() => setSent(true)}
        />
      )}
    </>
  );
}
