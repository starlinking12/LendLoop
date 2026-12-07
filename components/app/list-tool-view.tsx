"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  categories,
  conditions,
  Feedback,
  Loading,
  PageHead,
  useAction,
  type Condition,
  type ToolCategory,
} from "./shared";

export function ListToolView() {
  const router = useRouter();
  const editParam = useSearchParams().get("edit");
  const myTools = useQuery(api.tools.listMine, editParam ? {} : "skip");
  const editing =
    editParam && myTools
      ? myTools.find((tool) => tool._id === editParam)
      : undefined;

  if (editParam && myTools === undefined) return <Loading />;

  return (
    <>
      <PageHead
        label={editing ? "( Edit your listing )" : "( Give a tool a second life )"}
        title={editing ? "Update listing" : "List a tool"}
        lede="Only the name and category are shown publicly. Your details stay private."
      />
      {editParam && !editing ? (
        <div className="panel" data-testid="listing-not-found">
          <div className="panel__heading">
            <h3>We couldn’t find that listing.</h3>
          </div>
          <p>It may have been removed, or it isn’t yours to edit.</p>
          <Link className="button button--ink" href="/my-tools">
            Back to my tools
          </Link>
        </div>
      ) : (
        <ToolForm
          key={editing?._id ?? "new"}
          editing={editing}
          onDone={() => router.push("/my-tools")}
        />
      )}
    </>
  );
}

type Editing = {
  _id: Id<"tools">;
  name: string;
  category: ToolCategory;
  condition: Condition;
  description: string;
};

function ToolForm({
  editing,
  onDone,
}: {
  editing?: Editing;
  onDone: () => void;
}) {
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const { busy, notice, error, run, clear } = useAction();
  const [name, setName] = useState(editing?.name ?? "");
  const [category, setCategory] = useState<ToolCategory>(editing?.category ?? "other");
  const [condition, setCondition] = useState<Condition>(editing?.condition ?? "good");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (done && editing) onDone();
  }, [done, editing, onDone]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = { name, category, condition, description };
    const ok = await run(
      () => (editing ? updateTool({ toolId: editing._id, ...input }) : createTool(input)),
      editing ? "Your listing has been updated." : "Your tool is now listed.",
    );
    if (!ok) return;
    if (editing) {
      setDone(true);
    } else {
      setName("");
      setCategory("other");
      setCondition("good");
      setDescription("");
    }
  };

  return (
    <div className="narrow">
      <Feedback notice={notice} error={error} onDismiss={clear} />
      <form className="panel listing-form" onSubmit={submit}>
        <label className="field">
          <span>Tool name</span>
          <input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cordless drill" />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as ToolCategory)}>
              {categories.filter(([key]) => key !== "all").map(([key, label]) => (
                <option value={key} key={key}>{label}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Condition</span>
            <select value={condition} onChange={(e) => setCondition(e.target.value as Condition)}>
              {conditions.map(([key, label]) => (
                <option value={key} key={key}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          <span>Description <small>Optional</small></span>
          <textarea maxLength={500} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="A few helpful details about the tool…" />
        </label>
        <div className="listing-form__actions">
          <button className="button button--ink" type="submit" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Publish listing"}
          </button>
          {editing ? (
            <Link className="button button--text" href="/my-tools">Cancel</Link>
          ) : (
            notice && <Link className="button button--text" href="/my-tools">View my tools</Link>
          )}
        </div>
      </form>
    </div>
  );
}
