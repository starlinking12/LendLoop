"use client";

import { ClerkProvider, useAuth, useClerk, useUser } from "@clerk/nextjs";
import { memo, useCallback, useEffect, useRef } from "react";
import type { ClerkSnapshot } from "./auth";

// Loaded on demand by components/auth.tsx. Everything that needs the Clerk
// React SDK lives here so signed-out visitors on public pages do not download
// or run it until they actually need it.

const appearance = {
  variables: {
    colorPrimary: "#cc2b1d",
    colorPrimaryForeground: "#ffffff",
    colorForeground: "#111110",
    colorMutedForeground: "#6e6b64",
    colorBackground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#111110",
    colorBorder: "#d2cec5",
    colorRing: "#cc2b1d",
    colorModalBackdrop: "rgba(8, 8, 7, 0.55)",
    borderRadius: "14px",
    fontFamily:
      'var(--font-general-sans), "General Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
    fontFamilyButtons:
      'var(--font-general-sans), "General Sans", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  elements: {
    cardBox: {
      backgroundColor: "#ffffff",
      border: "1px solid #e4e1da",
      borderRadius: "24px",
      boxShadow: "0 28px 60px -30px rgba(17, 17, 16, 0.45)",
      overflow: "hidden",
    },
    card: {
      backgroundColor: "transparent",
      boxShadow: "none",
    },
    headerTitle: {
      fontWeight: "500",
      letterSpacing: "-0.03em",
    },
    headerSubtitle: {
      color: "#6e6b64",
    },
    socialButtonsBlockButton: {
      borderColor: "#d2cec5",
    },
    formFieldInput: {
      borderColor: "#d2cec5",
      borderRadius: "12px",
    },
    formButtonPrimary: {
      backgroundColor: "#cc2b1d",
      boxShadow: "none",
      fontSize: "0.94rem",
      fontWeight: "500",
    },
    footerActionLink: {
      color: "#cc2b1d",
    },
  },
};

function Bridge({ onState }: { onState: (snapshot: ClerkSnapshot) => void }) {
  const auth = useAuth();
  const { user } = useUser();
  const clerk = useClerk();

  const { isLoaded, isSignedIn, userId, orgId, orgRole, sessionId, getToken, sessionClaims } = auth;
  const aud = (sessionClaims as { aud?: string } | null | undefined)?.aud ?? null;

  // Clerk may hand back a new getToken identity on re-render; consumers get a
  // stable function that always calls the latest one.
  const latest = useRef(getToken);
  useEffect(() => {
    latest.current = getToken;
  }, [getToken]);
  const stableGetToken = useCallback<ClerkSnapshot["getToken"]>(
    (options) => latest.current(options) as Promise<string | null>,
    [],
  );

  useEffect(() => {
    onState({
      loaded: isLoaded,
      signedIn: Boolean(isSignedIn),
      userId: userId ?? null,
      orgId: orgId ?? null,
      orgRole: orgRole ?? null,
      sessionId: sessionId ?? null,
      sessionClaims: aud ? { aud } : null,
      getToken: stableGetToken,
      user: (user as unknown as ClerkSnapshot["user"]) ?? null,
      clerk: isLoaded ? (clerk as unknown as ClerkSnapshot["clerk"]) : null,
    });
  }, [onState, isLoaded, isSignedIn, userId, orgId, orgRole, sessionId, aud, stableGetToken, user, clerk]);

  return null;
}

function ClerkRuntime({
  publishableKey,
  onState,
}: {
  publishableKey: string;
  onState: (snapshot: ClerkSnapshot) => void;
}) {
  return (
    <ClerkProvider
      publishableKey={publishableKey}
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      appearance={appearance}
    >
      <Bridge onState={onState} />
    </ClerkProvider>
  );
}

export default memo(ClerkRuntime);
