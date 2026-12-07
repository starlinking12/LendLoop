"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import {
  categoryName,
  conditionName,
  Empty,
  Feedback,
  Loading,
  PageHead,
  useAction,
} from "./shared";

export function MyToolsView() {
  const myTools = useQuery(api.tools.listMine, {});
  const removeTool = useMutation(api.tools.remove);
  const { busy, notice, error, run, clear } = useAction();

  return (
    <>
      <PageHead
        label="( Your contribution )"
        title="My tools"
        lede="Everything you have put on the shelf."
        actions={<Link className="button button--ink" href="/list-tool">List a tool</Link>}
      />
      <Feedback notice={notice} error={error} onDismiss={clear} />
      <div className="panel panel--list">
        <div className="panel__heading">
          <h2 className="panel__title">
            Active listings <span className="heading-count">{myTools?.length ?? 0}</span>
          </h2>
        </div>
        {myTools === undefined ? (
          <Loading />
        ) : myTools.length === 0 ? (
          <Empty
            title="Your shelf is empty."
            detail="List a tool to let someone nearby borrow it."
            action={{ href: "/list-tool", label: "List your first tool" }}
          />
        ) : (
          <div className="record-list">
            {myTools.map((tool) => (
              <article className="record" key={tool._id}>
                <div className="record__copy">
                  <h3 className="record__title">
                    <Link href={`/tools/${tool._id}`}>{tool.name}</Link>
                  </h3>
                  <p>{categoryName(tool.category)} · {conditionName(tool.condition)}</p>
                  <span>{tool.description || "No description added"}</span>
                </div>
                <div className="record__actions">
                  <Link className="text-action" href={`/list-tool?edit=${tool._id}`}>Edit</Link>
                  <button
                    className="text-action text-action--danger"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Remove this listing? It cannot be removed while a request is pending or a loan is approved.")) {
                        void run(() => removeTool({ toolId: tool._id }), "Listing removed from the public shelf.");
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
