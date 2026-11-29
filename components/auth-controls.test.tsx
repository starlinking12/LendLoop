import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthControls } from "./auth-controls";

const authState = vi.hoisted(() => ({
  current: {
    isLoaded: true,
    isSignedIn: false as boolean | undefined,
  },
}));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => authState.current,
  SignInButton: ({ children }: { children: React.ReactNode }) => children,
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
});
