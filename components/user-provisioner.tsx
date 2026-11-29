"use client";

import { useAuth } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../convex/_generated/api";

export function UserProvisioner() {
  const { isLoaded, isSignedIn } = useAuth();
  const ensureCurrentUser = useMutation(api.users.ensureCurrentUser);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const provisioned = useRef(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn) {
      provisioned.current = false;
      inFlight.current = false;
      return;
    }

    if (provisioned.current || inFlight.current) {
      return;
    }

    let active = true;
    inFlight.current = true;

    ensureCurrentUser({})
      .then(() => {
        if (active) {
          provisioned.current = true;
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) {
          setFailed(true);
        }
      })
      .finally(() => {
        inFlight.current = false;
      });

    return () => {
      active = false;
    };
  }, [attempt, ensureCurrentUser, isLoaded, isSignedIn]);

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
