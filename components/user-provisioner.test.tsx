import { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UserProvisioner, useUserSession } from "./user-provisioner";

const state = vi.hoisted(() => ({
  clerk: {
    isLoaded: true,
    isSignedIn: false as boolean | undefined,
    userId: null as string | null,
  },
  convex: { isLoading: false, isAuthenticated: false },
  ensure: vi.fn(),
}));

vi.mock("@/components/auth", () => ({
  useAuth: () => state.clerk,
}));

vi.mock("convex/react", () => ({
  useConvexAuth: () => state.convex,
  useMutation: () => state.ensure,
}));

function Status() {
  const session = useUserSession();
  return (
    <>
      <span data-testid="status">{session.status}</span>
      <span data-testid="ready">{String(session.isReady)}</span>
      <span data-testid="stalled">{String(session.stalled)}</span>
    </>
  );
}

function renderProvider() {
  return render(
    <UserProvisioner>
      <Status />
    </UserProvisioner>,
  );
}

function signedIn(userId = "user_123") {
  state.clerk = { isLoaded: true, isSignedIn: true, userId };
  state.convex = { isLoading: false, isAuthenticated: true };
}

describe("UserProvisioner", () => {
  beforeEach(() => {
    state.clerk = { isLoaded: true, isSignedIn: false, userId: null };
    state.convex = { isLoading: false, isAuthenticated: false };
    state.ensure.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not provision while Clerk is loading or signed out", async () => {
    state.clerk = { isLoaded: false, isSignedIn: undefined, userId: null };
    const { rerender } = renderProvider();

    expect(screen.getByTestId("status")).toHaveTextContent("signed-out");

    state.clerk = { isLoaded: true, isSignedIn: false, userId: null };
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );

    await waitFor(() => expect(state.ensure).not.toHaveBeenCalled());
  });

  it("waits for Convex auth before creating the user record", async () => {
    signedIn();
    state.convex = { isLoading: true, isAuthenticated: false };
    state.ensure.mockResolvedValue({ role: "user" });

    const { rerender } = renderProvider();

    expect(screen.getByTestId("status")).toHaveTextContent("connecting");
    expect(state.ensure).not.toHaveBeenCalled();

    state.convex = { isLoading: false, isAuthenticated: true };
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );

    await waitFor(() => expect(state.ensure).toHaveBeenCalledTimes(1));
    expect(state.ensure).toHaveBeenCalledWith({});
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));
    expect(screen.getByTestId("ready")).toHaveTextContent("true");
  });

  it("provisions once under React Strict Mode", async () => {
    signedIn();
    state.ensure.mockResolvedValue({ role: "user" });

    render(
      <StrictMode>
        <UserProvisioner>
          <Status />
        </UserProvisioner>
      </StrictMode>,
    );

    await waitFor(() => expect(state.ensure).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));
  });

  it("surfaces provisioning failure and retries successfully", async () => {
    signedIn();
    state.ensure
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce({ role: "user" });

    renderProvider();

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("error"));
    expect(screen.getByRole("alert")).toHaveTextContent("setup didn’t finish");

    await userEvent.click(screen.getByRole("button", { name: "Retry setup" }));

    await waitFor(() => expect(state.ensure).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));
  });

  it("resets and provisions the next user after sign-out", async () => {
    signedIn("user_first");
    state.ensure.mockResolvedValue({ role: "user" });

    const { rerender } = renderProvider();
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));

    state.clerk = { isLoaded: true, isSignedIn: false, userId: null };
    state.convex = { isLoading: false, isAuthenticated: false };
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signed-out"));
    expect(screen.getByTestId("ready")).toHaveTextContent("false");

    signedIn("user_second");
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );
    await waitFor(() => expect(state.ensure).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));
  });

  it("does not report ready after re-sign-in until Convex auth returns", async () => {
    signedIn("user_same");
    state.ensure.mockResolvedValue({ role: "user" });

    const { rerender } = renderProvider();
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));

    state.clerk = { isLoaded: true, isSignedIn: false, userId: null };
    state.convex = { isLoading: false, isAuthenticated: false };
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );
    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("signed-out"));

    state.clerk = { isLoaded: true, isSignedIn: true, userId: "user_same" };
    state.convex = { isLoading: true, isAuthenticated: false };
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );

    expect(screen.getByTestId("status")).toHaveTextContent("connecting");
    expect(screen.getByTestId("ready")).toHaveTextContent("false");

    state.convex = { isLoading: false, isAuthenticated: true };
    rerender(
      <UserProvisioner>
        <Status />
      </UserProvisioner>,
    );

    await waitFor(() => expect(screen.getByTestId("status")).toHaveTextContent("ready"));
    expect(state.ensure).toHaveBeenCalledTimes(1);
  });

  it("marks a stuck connection as stalled instead of loading forever", async () => {
    vi.useFakeTimers();
    signedIn();
    state.convex = { isLoading: true, isAuthenticated: false };

    renderProvider();
    expect(screen.getByTestId("stalled")).toHaveTextContent("false");

    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByTestId("stalled")).toHaveTextContent("true");
    expect(state.ensure).not.toHaveBeenCalled();
  });
});
