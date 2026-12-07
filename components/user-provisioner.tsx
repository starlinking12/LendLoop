"use client";

import { useAuth } from "@clerk/nextjs";
import { useConvexAuth, useMutation } from "convex/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "../convex/_generated/api";

export type UserSessionStatus =
  | "signed-out"
  | "connecting"
  | "provisioning"
  | "ready"
  | "error";

type UserSessionValue = {
  status: UserSessionStatus;
  /** True only when the Convex user record is confirmed to exist. */
  isReady: boolean;
  /** True when sign-in/provisioning took longer than expected. */
  stalled: boolean;
  retry: () => void;
};

const UserSessionContext = createContext<UserSessionValue>({
  status: "signed-out",
  isReady: false,
  stalled: false,
  retry: () => {},
});

const CONNECT_TIMEOUT_MS = 15_000;

export function useUserSession() {
  return useContext(UserSessionContext);
}

/**
 * Owns the Clerk -> Convex authentication lifecycle.
 *
 * A Clerk session is not enough to call user-scoped Convex queries: the
 * Convex client must have a validated JWT and the `users` row must exist.
 * This provider makes that readiness explicit so the marketplace can skip
 * private queries instead of throwing "Account setup required" during the
 * sign-in transition.
 */
export function UserProvisioner({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { isLoading: convexAuthLoading, isAuthenticated } = useConvexAuth();
  const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);

  const [attempt, setAttempt] = useState(0);
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [stalledKey, setStalledKey] = useState<string | null>(null);
  const pending = useRef<{
    key: string;
    promise: Promise<unknown>;
  } | null>(null);

  const signedIn = Boolean(isLoaded && isSignedIn && userId);
  const sessionKey = `${userId ?? "anonymous"}:${attempt}`;

  let status: UserSessionStatus;
  if (!signedIn || !userId) {
    status = "signed-out";
  } else if (convexAuthLoading || !isAuthenticated) {
    // Even a previously provisioned user must wait for a validated Convex
    // token after signing in again; a Clerk session alone is not enough.
    status = "connecting";
  } else if (readyFor === userId) {
    status = "ready";
  } else if (failedFor === userId) {
    status = "error";
  } else {
    status = "provisioning";
  }

  const stalled =
    stalledKey === sessionKey &&
    (status === "connecting" || status === "provisioning");

  useEffect(() => {
    if (!signedIn || !userId) return;
    if (readyFor === userId) return;
    if (convexAuthLoading || !isAuthenticated) return;

    const key = `${userId}:${attempt}`;
    let active = true;

    let request = pending.current?.key === key ? pending.current.promise : null;
    if (!request) {
      request = ensureCurrentUser({});
      pending.current = { key, promise: request };
    }

    request
      .then(() => {
        if (!active) return;
        setReadyFor(userId);
        setFailedFor(null);
      })
      .catch((cause) => {
        if (!active) return;
        // Keep the raw error out of the UI; it may contain request IDs.
        console.error("[LendLoop] account provisioning failed:", cause);
        setFailedFor(userId);
      })
      .finally(() => {
        if (pending.current?.promise === request) {
          pending.current = null;
        }
      });

    return () => {
      active = false;
    };
  }, [
    attempt,
    convexAuthLoading,
    ensureCurrentUser,
    isAuthenticated,
    readyFor,
    signedIn,
    userId,
  ]);

  useEffect(() => {
    if (status !== "connecting" && status !== "provisioning") {
      return;
    }

    const timer = setTimeout(() => setStalledKey(sessionKey), CONNECT_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [sessionKey, status]);

  const retry = useCallback(() => {
    setFailedFor(null);
    setAttempt((current) => current + 1);
  }, []);

  const value = useMemo<UserSessionValue>(
    () => ({
      status,
      isReady: status === "ready",
      stalled,
      retry,
    }),
    [retry, stalled, status],
  );

  return (
    <UserSessionContext.Provider value={value}>
      {status === "error" && (
        <div className="account-error" role="alert">
          <span>Your account is signed in, but setup didn’t finish.</span>
          <button type="button" className="account-error__retry" onClick={retry}>
            Retry setup
          </button>
        </div>
      )}
      {children}
    </UserSessionContext.Provider>
  );
}
