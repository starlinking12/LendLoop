"use client";

import { SignInButton, useAuth, UserButton } from "@clerk/nextjs";

type AuthControlsProps = {
  label?: string;
  /** Accessible name when the visible label is shortened for layout. */
  ariaLabel?: string;
  className?: string;
  /** Where Clerk sends the user after sign-in or sign-up. */
  redirectUrl?: string;
};

export function AuthControls({
  label = "Sign in",
  ariaLabel,
  className = "button button--quiet",
  redirectUrl = "/dashboard",
}: AuthControlsProps) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <button
        type="button"
        className={className}
        aria-label={ariaLabel}
        disabled
        aria-busy="true"
      >
        {label}
      </button>
    );
  }

  if (isSignedIn) {
    return <UserButton />;
  }

  return (
    <SignInButton
      mode="modal"
      forceRedirectUrl={redirectUrl}
      signUpForceRedirectUrl={redirectUrl}
    >
      <button type="button" className={className} aria-label={ariaLabel}>
        {label}
      </button>
    </SignInButton>
  );
}
