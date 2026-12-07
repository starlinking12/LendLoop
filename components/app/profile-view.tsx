"use client";

import { useClerk, useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Loading, PageHead } from "./shared";

export function ProfileView() {
  const viewer = useQuery(api.users.viewer, {});
  const myTools = useQuery(api.tools.listMine, {});
  const { user } = useUser();
  const { openUserProfile } = useClerk();

  if (viewer === undefined) return <Loading />;

  return (
    <>
      <PageHead label="( Your account )" title="Profile" lede="How you appear to LendLoop. Sign-in details are managed by Clerk." />
      <div className="panel narrow">
        <dl className="profile-list">
          <div><dt>Name</dt><dd>{viewer?.displayName ?? "Not set"}</dd></div>
          <div><dt>Email</dt><dd>{user?.primaryEmailAddress?.emailAddress ?? "Not available"}</dd></div>
          <div><dt>Role</dt><dd>{viewer?.role === "admin" ? "Administrator" : "Community member"}</dd></div>
          <div><dt>Trusted lender</dt><dd>{viewer?.trustedLender ? "Yes" : "Not yet"}</dd></div>
          <div><dt>Active listings</dt><dd>{myTools?.length ?? "–"}</dd></div>
        </dl>
        <button className="button button--text" type="button" onClick={() => openUserProfile()}>
          Manage sign-in and security
        </button>
      </div>
    </>
  );
}
