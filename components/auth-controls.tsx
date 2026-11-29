"use client";

import { SignInButton, useAuth, UserButton } from "@clerk/nextjs";

type AuthControlsProps = {
  label?: string;
  className?: string;
};

export function AuthControls({
  label = "Sign in",
  className = "button button--quiet",
}: AuthControlsProps) {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <button type="button" className={className} disabled aria-busy="true">
        {label}
      </button>
    );
  }

  if (isSignedIn) {
    return <UserButton />;
  }

  return (
    <SignInButton mode="modal">
      <button type="button" className={className}>
        {label}
      </button>
    </SignInButton>
  );
}
