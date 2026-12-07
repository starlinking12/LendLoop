import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Home from "./page";

const convexState = vi.hoisted(() => ({ throwQueries: false }));

vi.mock("convex/react", () => ({
  useQuery: () => {
    if (convexState.throwQueries) {
      throw new Error("Could not find public function for 'tools:listPublic'.");
    }
    return [];
  },
  useMutation: () => vi.fn(async () => "ok"),
}));

vi.mock("@/components/auth", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false }),
  SignInButton: ({ children }: { children: React.ReactNode }) => children,
  UserButton: () => <div data-testid="user-button" />,
}));

describe("public landing page", () => {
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

  it("points the shelf at the marketplace instead of embedding it", () => {
    render(<Home />);

    expect(screen.getByRole("link", { name: "Browse the marketplace" })).toHaveAttribute("href", "/marketplace");
    expect(screen.getByRole("link", { name: /camping/i })).toHaveAttribute("href", "/marketplace?category=camping");
    expect(screen.queryByRole("combobox", { name: "Category" })).not.toBeInTheDocument();
  });

  it("renders the public shelf without requiring a live Convex connection", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    convexState.throwQueries = true;

    render(<Home />);

    expect(screen.getByRole("heading", { name: "Borrow what you need." })).toBeInTheDocument();
    expect(screen.queryByTestId("marketplace-error")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the marketplace" })).toBeInTheDocument();

    consoleError.mockRestore();
  });
});
