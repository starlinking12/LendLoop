import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Marketplace } from "./marketplace";

const clerk = vi.hoisted(() => ({
  current: { isLoaded: true, isSignedIn: false },
}));

const session = vi.hoisted(() => ({
  current: {
    status: "signed-out" as string,
    isReady: false,
    stalled: false,
    retry: vi.fn(),
  },
}));

const queryCalls = vi.hoisted(() => [] as Array<{ name: string; args: unknown }>);
const publicTools = vi.hoisted(() => ({
  current: [] as Array<{ toolId: string; name: string; category: string }>,
}));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => clerk.current,
}));

vi.mock("./user-provisioner", () => ({
  useUserSession: () => session.current,
}));

vi.mock("convex/react", async () => {
  const { getFunctionName } = await import("convex/server");
  return {
    useQuery: (reference: never, args: unknown) => {
      const name = getFunctionName(reference);
      queryCalls.push({ name, args });
      if (name === "tools:listPublic") return publicTools.current;
      if (name === "tools:listMine") return args === "skip" ? undefined : [];
      if (
        name === "borrowRequests:mine" ||
        name === "borrowRequests:incoming"
      ) {
        return args === "skip" ? undefined : [];
      }
      if (name === "users:viewer") {
        return args === "skip"
          ? undefined
          : { role: "user", trustedLender: false };
      }
      return undefined;
    },
    useMutation: () => vi.fn(),
  };
});

function signedIn() {
  clerk.current = { isLoaded: true, isSignedIn: true };
}

function sessionState(
  status: string,
  isReady: boolean,
  stalled = false,
) {
  session.current = { status, isReady, stalled, retry: vi.fn() };
}

function privateQueryArgs(name: string) {
  const calls = queryCalls.filter((call) => call.name === name);
  return calls.map((call) => call.args);
}

describe("Marketplace authentication gate", () => {
  beforeEach(() => {
    queryCalls.length = 0;
    publicTools.current = [];
    clerk.current = { isLoaded: true, isSignedIn: false };
    sessionState("signed-out", false);
  });

  it("skips user-scoped queries before provisioning completes", () => {
    signedIn();
    sessionState("connecting", false);

    render(<Marketplace />);

    for (const name of [
      "tools:listMine",
      "borrowRequests:mine",
      "borrowRequests:incoming",
    ]) {
      const args = privateQueryArgs(name);
      expect(args.length).toBeGreaterThan(0);
      expect(args.every((value) => value === "skip")).toBe(true);
    }
    expect(privateQueryArgs("tools:listPublic").every((value) => value !== "skip")).toBe(true);
  });

  it("shows an account setup state instead of an infinite loading list", async () => {
    signedIn();
    sessionState("provisioning", false);

    render(<Marketplace />);
    await userEvent.click(screen.getByRole("button", { name: /my listings/i }));

    expect(screen.getByTestId("account-setup")).toBeInTheDocument();
    expect(screen.getByText("Setting up your account…")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });

  it("enables user-scoped queries only after the user is ready", () => {
    signedIn();
    sessionState("ready", true);

    render(<Marketplace />);

    for (const name of [
      "tools:listMine",
      "borrowRequests:mine",
      "borrowRequests:incoming",
    ]) {
      const args = privateQueryArgs(name);
      expect(args.length).toBeGreaterThan(0);
      expect(args.every((value) => value === "skip")).toBe(false);
    }
  });

  it("shows a retryable error when provisioning fails", async () => {
    signedIn();
    sessionState("error", false);

    render(<Marketplace />);
    await userEvent.click(screen.getByRole("button", { name: /my listings/i }));

    expect(
      screen.getByText("We couldn’t finish setting up your account."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("does not expose the request action before the user is ready", () => {
    signedIn();
    sessionState("connecting", false);
    publicTools.current = [
      { toolId: "tool_1", name: "Cordless drill", category: "power-tools" },
    ];

    render(<Marketplace />);

    expect(screen.getByText("Setting up your account…")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /request this tool/i }),
    ).not.toBeInTheDocument();
  });

  it("returns to browse after sign-out instead of leaving an empty panel", async () => {
    signedIn();
    sessionState("ready", true);

    const { rerender } = render(<Marketplace />);
    await userEvent.click(screen.getByRole("button", { name: /my listings/i }));
    expect(screen.getByText("Your shelf is empty.")).toBeInTheDocument();

    clerk.current = { isLoaded: true, isSignedIn: false };
    sessionState("signed-out", false);
    rerender(<Marketplace />);

    expect(
      screen.getByRole("heading", { name: "Available tools" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("account-setup")).not.toBeInTheDocument();
  });
});
