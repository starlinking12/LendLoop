import { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserProvisioner } from "./user-provisioner";

const { authState, ensureCurrentUser } = vi.hoisted(() => ({
  authState: {
    current: {
      isLoaded: true,
      isSignedIn: false as boolean | undefined,
      userId: null as string | null,
    },
  },
  ensureCurrentUser: vi.fn(),
}));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => authState.current,
}));

vi.mock("convex/react", () => ({
  useMutation: () => ensureCurrentUser,
}));

describe("UserProvisioner", () => {
  beforeEach(() => {
    authState.current = { isLoaded: true, isSignedIn: false, userId: null };
    ensureCurrentUser.mockReset();
  });

  it("does not provision while Clerk is loading or signed out", async () => {
    authState.current = { isLoaded: false, isSignedIn: undefined, userId: null };
    const { rerender } = render(<UserProvisioner />);

    authState.current = { isLoaded: true, isSignedIn: false, userId: null };
    rerender(<UserProvisioner />);

    await waitFor(() => {
      expect(ensureCurrentUser).not.toHaveBeenCalled();
    });
  });

  it("provisions once when Clerk confirms a signed-in user", async () => {
    ensureCurrentUser.mockResolvedValue({ role: "user" });
    authState.current = { isLoaded: true, isSignedIn: true, userId: "user_123" };

    const { rerender } = render(<UserProvisioner />);
    await waitFor(() => {
      expect(ensureCurrentUser).toHaveBeenCalledTimes(1);
    });
    expect(ensureCurrentUser).toHaveBeenCalledWith({});

    rerender(<UserProvisioner />);
    expect(ensureCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("surfaces provisioning failures under React Strict Mode", async () => {
    ensureCurrentUser.mockRejectedValueOnce(new Error("temporary failure"));
    authState.current = { isLoaded: true, isSignedIn: true, userId: "user_123" };

    render(
      <StrictMode>
        <UserProvisioner />
      </StrictMode>,
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "setup didn’t finish",
    );
    expect(ensureCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("offers a safe retry after a provisioning failure", async () => {
    const user = userEvent.setup();
    ensureCurrentUser
      .mockRejectedValueOnce(new Error("internal details must not leak"))
      .mockResolvedValueOnce({ role: "user" });
    authState.current = { isLoaded: true, isSignedIn: true, userId: "user_123" };

    render(<UserProvisioner />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("setup didn’t finish");
    expect(alert).not.toHaveTextContent("internal details");

    await user.click(screen.getByRole("button", { name: "Retry setup" }));
    await waitFor(() => {
      expect(ensureCurrentUser).toHaveBeenCalledTimes(2);
    });
  });
});
