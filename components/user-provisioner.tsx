"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";

export function UserProvisioner() {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const provisionedFor = useRef<string | null>(null);
  const pending = useRef<{
    userId: string;
    promise: Promise<unknown>;
  } | null>(null);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn || !userId) {
      provisionedFor.current = null;
      setFailed(false);
      return;
    }

    if (provisionedFor.current === userId) {
      return;
    }

    let active = true;
    let request =
      pending.current?.userId === userId ? pending.current.promise : null;

    if (!request) {
      request = ensureCurrentUser({});
      pending.current = { userId, promise: request };
    }

    request
      .then(() => {
        if (active) {
          provisionedFor.current = userId;
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      })
      .finally(() => {
        if (pending.current?.promise === request) {
          pending.current = null;
        }
      });

    return () => {
      active = false;
    };
  }, [attempt, ensureCurrentUser, isLoaded, isSignedIn, userId]);

  if (!failed || !isSignedIn) {
    return null;
  }

  return (
    <div className="account-error" role="alert">
      <span>Your account is signed in, but setup didn’t finish.</span>
      <button
        type="button"
        className="account-error__retry"
        onClick={() => {
          setFailed(false);
          setAttempt((current) => current + 1);
        }}
      >
        Retry setup
      </button>
    </div>
  );
}
