import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "./page";

vi.mock("convex/react", () => ({\n  useQuery: () => [],\n  useMutation: () => vi.fn(async () => "ok"),\n}));\n\nvi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false }),
  SignInButton: ({ children }: { children: React.ReactNode }) => children,
  UserButton: () => <div data-testid="user-button" />,
}));

describe("public application shell", () => {
  it("introduces LendLoop and offers Clerk sign-in", () => {
    render(<Home />);

    expect(
      screen.getByRole("link", { name: "LendLoop home" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Borrow what you need." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Lend what you don’t, with neighbors nearby."),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /sign in/i }).length,
    ).toBeGreaterThan(0);
  });

  it("renders the live marketplace and its category filter", () => {
    render(<Home />);

    expect(screen.getByRole("heading", { name: "Available tools" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Category" })).toBeInTheDocument();
    expect(screen.getByText("The shelf is waiting for its first tool.")).toBeInTheDocument();
    expect(screen.queryByText("Cordless drill")).not.toBeInTheDocument();
  });t { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "./page";

vi.mock("convex/react", () => ({\n  useQuery: () => [],\n  useMutation: () => vi.fn(async () => "ok"),\n}));\n\nvi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false }),
  SignInButton: ({ children }: { children: React.ReactNode }) => children,
  UserButton: () => <div data-testid="user-button" />,
}));

describe("public application shell", () => {
  it("introduces LendLoop and offers Clerk sign-in", () => {
    render(<Home />);

    expect(
      screen.getByRole("link", { name: "LendLoop home" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Borrow what you need." }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Lend what you don’t, with neighbors nearby."),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /sign in/i }).length,
    ).toBeGreaterThan(0);
  });

  it("shows example tool names and categories without owner details", () => {
    render(<Home />);

    expect(screen.getByText("Cordless drill")).toBeInTheDocument();
    expect(screen.getByText("Power tools")).toBeInTheDocument();
    expect(screen.getByText("Garden fork")).toBeInTheDocument();
    expect(screen.getByText("Garden")).toBeInTheDocument();
    expect(screen.queryByText(/owner/i)).not.toBeInTheDocument();
  });
});
