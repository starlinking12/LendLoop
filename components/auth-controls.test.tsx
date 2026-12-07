import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthControls } from "./auth-controls";

const authState = vi.hoisted(() => ({
  current: {
    isLoaded: true,
    isSignedIn: false as boolean | undefined,
  },
}));

vi.mock("@/components/auth", () => ({
  useAuth: () => authState.current,
  SignInButton: ({
    children,
    forceRedirectUrl,
    signUpForceRedirectUrl,
  }: {
    children: React.ReactNode;
    forceRedirectUrl?: string;
    signUpForceRedirectUrl?: string;
  }) => (
    <span data-in={forceRedirectUrl} data-up={signUpForceRedirectUrl}>
      {children}
    </span>
  ),
  UserButton: () => <div>Account menu</div>,
}));

describe("AuthControls", () => {
  beforeEach(() => {
    authState.current = { isLoaded: true, isSignedIn: false };
  });

  it("keeps the action stable but noninteractive while Clerk loads", () => {
    authState.current = { isLoaded: false, isSignedIn: undefined };
    render(<AuthControls label="Sign in to lend or borrow" />);

    const button = screen.getByRole("button", {
      name: "Sign in to lend or borrow",
    });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("enables Clerk sign-in for a loaded signed-out user", () => {
    render(<AuthControls label="Sign in to lend or borrow" />);

    expect(
      screen.getByRole("button", { name: "Sign in to lend or borrow" }),
    ).toBeEnabled();
  });

  it("shows the account menu for a loaded signed-in user", () => {
    authState.current = { isLoaded: true, isSignedIn: true };
    render(<AuthControls />);

    expect(screen.getByText("Account menu")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign in" })).toBeNull();
  });

  it("sends users to the dashboard after sign-in or sign-up by default", () => {
    render(<AuthControls />);

    const wrapper = screen.getByRole("button", { name: "Sign in" }).parentElement;
    expect(wrapper).toHaveAttribute("data-in", "/dashboard");
    expect(wrapper).toHaveAttribute("data-up", "/dashboard");
  });

  it("can return the user to a specific page", () => {
    render(<AuthControls redirectUrl="/requests" />);

    expect(screen.getByRole("button", { name: "Sign in" }).parentElement)
      .toHaveAttribute("data-in", "/requests");
  });
});
