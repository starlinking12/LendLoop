import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

const convexState = vi.hoisted(() => ({ throwQueries: false }));

vi.mock("convex/react", () => ({
  useQuery: () => {
    if (convexState.throwQueries) {
      throw new Error("Could not find public function for 'users:viewer'.");
    }
    return [];
  },
  useMutation: () => vi.fn(async () => "ok"),
}));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false }),
  SignInButton: ({ children }: { children: React.ReactNode }) => children,
  UserButton: () => <div data-testid="user-button" />,
}));

describe("public application shell", () => {
  beforeEach(() => {
    convexState.throwQueries = false;
  });

  it("introduces LendLoop and offers Clerk sign-in", () => {
    render(<Home />);

    expect(screen.getByRole("link", { name: "LendLoop home" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Borrow what you need." })).toBeInTheDocument();
    expect(screen.getByText("Lend what you don’t, with neighbors nearby.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /sign in/i }).length).toBeGreaterThan(0);
  });

  it("renders the live marketplace and its category filter", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { name: "Available tools" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Category" })).toBeInTheDocument();
    expect(screen.getByText("The shelf is waiting for its first tool.")).toBeInTheDocument();
    expect(screen.queryByText("Cordless drill")).not.toBeInTheDocument();
  });

  it("keeps the page usable when the marketplace query crashes", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    convexState.throwQueries = true;

    render(<Home />);

    // The original bug unmounted the entire app, leaving a blank screen.
    expect(
      screen.getByRole("heading", { name: "Borrow what you need." }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("marketplace-error")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Available tools" }),
    ).not.toBeInTheDocument();

    consoleError.mockRestore();
  });
});
