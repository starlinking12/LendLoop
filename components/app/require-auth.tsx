"use client";

import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AuthControls } from "../auth-controls";
import { useUserSession } from "../user-provisioner";
import { AccountSetup, Loading } from "./shared";

/**
 * Gates a page on a signed-in, provisioned user. It never redirects, so it
 * cannot create a redirect loop: a signed-out visitor sees a sign-in prompt
 * in place, and private queries below it only mount once the Convex user
 * record is confirmed to exist.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { status, isReady, stalled, retry } = useUserSession();
  const pathname = usePathname();

  if (!isLoaded) return <Loading label="Checking your session…" />;

  if (!isSignedIn) {
    return (
      <div className="panel sign-in-prompt" data-testid="sign-in-prompt">
        <div className="panel__heading">
          <p className="label">( Members only )</p>
          <h3>Sign in to continue.</h3>
        </div>
        <p>
          This part of LendLoop is for signed-in neighbors. Browsing the shelf
          is open to everyone.
        </p>
        <AuthControls
          label="Sign in"
          ariaLabel="Sign in to continue"
          className="button button--ink"
          redirectUrl={pathname || "/dashboard"}
        />
      </div>
    );
  }

  if (!isReady) {
    return <AccountSetup status={status} stalled={stalled} onRetry={retry} />;
  }

  return <>{children}</>;
}
