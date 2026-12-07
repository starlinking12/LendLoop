"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type { ReactNode } from "react";
import { UserProvisioner } from "./user-provisioner";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const clerkPublishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

const missingVariable = !convexUrl
  ? "NEXT_PUBLIC_CONVEX_URL"
  : !clerkPublishableKey
    ? "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"
    : null;

// Fail the production build (server render) when the deployment is
// misconfigured. In the browser we render a readable setup message instead of
// throwing at module scope, because React error boundaries cannot catch a
// module-evaluation error and the result would be a blank screen.
if (missingVariable && typeof window === "undefined") {
  throw new Error(`${missingVariable} is required`);
}

const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

function ConfigurationError({ variable }: { variable: string }) {
  return (
    <main className="runtime-error" role="alert" data-testid="configuration-error">
      <section className="runtime-error__content">
        <p className="runtime-error__brand">LENDLOOP</p>
        <h1 className="runtime-error__title">This deployment isn’t configured.</h1>
        <p className="runtime-error__message">
          LendLoop is missing a required public setting
          {variable ? ` (${variable})` : ""}. An administrator needs to finish
          the deployment configuration before the app can load.
        </p>
      </section>
    </main>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  if (missingVariable || !convex || !clerkPublishableKey) {
    return <ConfigurationError variable={missingVariable ?? "public settings"} />;
  }

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      // The sign-in UI bundle (~45 KB) is only needed when the modal opens.
      prefetchUI={false}
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      appearance={{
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
      }}
    >
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <UserProvisioner>{children}</UserProvisioner>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
