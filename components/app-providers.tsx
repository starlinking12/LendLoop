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
    <ClerkProvider publishableKey={clerkPublishableKey}>
      <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
        <UserProvisioner>{children}</UserProvisioner>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
