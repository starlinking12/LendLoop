import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminView } from "./admin-view";
import { AppFrame } from "./app-frame";
import { DashboardView } from "./dashboard-view";
import { IncomingView } from "./incoming-view";
import { ListToolView } from "./list-tool-view";
import { MarketplaceView } from "./marketplace-view";
import { MyToolsView } from "./my-tools-view";
import { ProfileView } from "./profile-view";
import { RequireAuth } from "./require-auth";
import { ToolDetailView } from "./tool-detail-view";

const clerk = vi.hoisted(() => ({
  current: { isLoaded: true, isSignedIn: true as boolean | undefined },
}));
const session = vi.hoisted(() => ({
  current: {
    status: "ready" as string,
    isReady: true,
    stalled: false,
    retry: vi.fn(),
  },
}));
const nav = vi.hoisted(() => ({
  pathname: "/dashboard",
  search: "",
  replace: vi.fn(),
  push: vi.fn(),
}));
const data = vi.hoisted(() => ({
  results: {} as Record<string, unknown>,
  calls: [] as Array<{ name: string; args: unknown }>,
  mutations: {} as Record<string, ReturnType<typeof vi.fn>>,
}));

vi.mock("@/components/auth", () => ({
  useAuth: () => clerk.current,
  useUser: () => ({ user: { primaryEmailAddress: { emailAddress: "kenz@example.com" } } }),
  useClerk: () => ({ openUserProfile: vi.fn() }),
  SignInButton: ({ children, forceRedirectUrl }: { children: React.ReactNode; forceRedirectUrl?: string }) => (
    <span data-redirect={forceRedirectUrl}>{children}</span>
  ),
  UserButton: () => <div>Account menu</div>,
}));
vi.mock("../user-provisioner", () => ({ useUserSession: () => session.current }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("convex/react", async () => {
  const { getFunctionName } = await import("convex/server");
  return {
    useQuery: (reference: never, args: unknown) => {
      const name = getFunctionName(reference);
      data.calls.push({ name, args });
      if (args === "skip") return undefined;
      return data.results[name];
    },
    useMutation: (reference: never) => {
      const name = getFunctionName(reference);
      data.mutations[name] ??= vi.fn(async () => "ok");
      return data.mutations[name];
    },
  };
});

const user = { role: "user", displayName: "Kenz Moore", trustedLender: false };
const loan = (id: string, status: string, toolName: string, updatedAt = 1) => ({
  _id: id, toolId: `tool_${id}`, toolName, status,
  startDate: "2026-12-10", endDate: "2026-12-12", updatedAt,
});

beforeEach(() => {
  clerk.current = { isLoaded: true, isSignedIn: true };
  session.current = { status: "ready", isReady: true, stalled: false, retry: vi.fn() };
  nav.pathname = "/dashboard";
  nav.search = "";
  nav.push.mockClear();
  nav.replace.mockClear();
  data.calls.length = 0;
  data.mutations = {};
  data.results = {
    "users:viewer": user,
    "tools:listPublic": [],
    "tools:listMine": [],
    "borrowRequests:mine": [],
    "borrowRequests:incoming": [],
    "automation:forLoan": [],
  };
});

describe("RequireAuth", () => {
  it("shows a sign-in prompt, without redirecting, for a signed-out visitor", () => {
    clerk.current = { isLoaded: true, isSignedIn: false };
    nav.pathname = "/requests";
    render(<RequireAuth><p>secret</p></RequireAuth>);

    expect(screen.getByTestId("sign-in-prompt")).toBeInTheDocument();
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(nav.push).not.toHaveBeenCalled();
    expect(nav.replace).not.toHaveBeenCalled();
    // After sign-in the visitor returns to the page they asked for.
    expect(screen.getByRole("button", { name: "Sign in to continue" }).parentElement)
      .toHaveAttribute("data-redirect", "/requests");
  });

  it("waits while Clerk loads", () => {
    clerk.current = { isLoaded: false, isSignedIn: undefined };
    render(<RequireAuth><p>secret</p></RequireAuth>);
    expect(screen.getByText("Checking your session…")).toBeInTheDocument();
  });

  it.each(["connecting", "provisioning"])("shows the setup state while %s", (status) => {
    session.current = { status, isReady: false, stalled: false, retry: vi.fn() };
    render(<RequireAuth><p>secret</p></RequireAuth>);
    expect(screen.getByTestId("account-setup")).toBeInTheDocument();
    expect(screen.getByText("Setting up your account…")).toBeInTheDocument();
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("offers retry when provisioning stalls or fails", async () => {
    const retry = vi.fn();
    session.current = { status: "provisioning", isReady: false, stalled: true, retry };
    const { rerender } = render(<RequireAuth><p>secret</p></RequireAuth>);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);

    session.current = { status: "error", isReady: false, stalled: false, retry };
    rerender(<RequireAuth><p>secret</p></RequireAuth>);
    expect(screen.getByText("We couldn’t finish setting up your account.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(2);
  });

  it("renders children only when the user record is confirmed", () => {
    render(<RequireAuth><p>secret</p></RequireAuth>);
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("never runs private queries before provisioning is ready", () => {
    session.current = { status: "provisioning", isReady: false, stalled: false, retry: vi.fn() };
    render(<RequireAuth><DashboardView /></RequireAuth>);
    const privateCalls = data.calls.filter((call) =>
      ["tools:listMine", "borrowRequests:mine", "borrowRequests:incoming"].includes(call.name),
    );
    expect(privateCalls).toHaveLength(0);
  });
});

describe("AppFrame navigation", () => {
  it("shows only the public marketplace link to a signed-out visitor", () => {
    clerk.current = { isLoaded: true, isSignedIn: false };
    nav.pathname = "/marketplace";
    render(<AppFrame><p>content</p></AppFrame>);
    const navigation = screen.getByRole("navigation", { name: "Workspace" });
    expect(within(navigation).getAllByRole("link").map((l) => l.textContent)).toEqual(["Marketplace"]);
    expect(within(navigation).getByRole("link", { name: "Marketplace" })).toHaveAttribute("aria-current", "page");
  });

  it("gives signed-in members the app links and a pending count", () => {
    data.results["borrowRequests:incoming"] = [loan("a", "pending", "Drill"), loan("b", "declined", "Saw")];
    render(<AppFrame><p>content</p></AppFrame>);
    const navigation = screen.getByRole("navigation", { name: "Workspace" });
    const labels = within(navigation).getAllByRole("link").map((l) => l.textContent);
    expect(labels).toEqual(["Dashboard", "Marketplace", "My tools", "Requests", "Incoming1", "Profile"]);
    expect(within(navigation).getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  });

  it("adds Admin only for administrators and keeps private queries skipped until ready", () => {
    data.results["users:viewer"] = { ...user, role: "admin" };
    const { unmount } = render(<AppFrame><p>content</p></AppFrame>);
    expect(screen.getByRole("link", { name: "Admin" })).toBeInTheDocument();
    unmount();

    data.calls.length = 0;
    session.current = { status: "provisioning", isReady: false, stalled: false, retry: vi.fn() };
    render(<AppFrame><p>content</p></AppFrame>);
    const viewerCalls = data.calls.filter((c) => c.name === "users:viewer" || c.name === "borrowRequests:incoming");
    expect(viewerCalls.length).toBeGreaterThan(0);
    expect(viewerCalls.every((c) => c.args === "skip")).toBe(true);
  });
});

describe("DashboardView", () => {
  it("shows a personal welcome, quick actions and honest empty states", () => {
    render(<DashboardView />);
    expect(screen.getByRole("heading", { name: "Welcome back, Kenz." })).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "List a tool" })) {
      expect(link).toHaveAttribute("href", "/list-tool");
    }
    expect(screen.getAllByRole("link", { name: "Browse the marketplace" })[0]).toHaveAttribute("href", "/marketplace");
    expect(screen.getByText("Your shelf is empty.")).toBeInTheDocument();
    expect(screen.getByText("No activity yet.")).toBeInTheDocument();
  });

  it("derives every number from Convex data", () => {
    data.results["tools:listMine"] = [
      { _id: "t1", name: "Cordless drill", category: "power-tools", condition: "good", description: "" },
      { _id: "t2", name: "Spade", category: "garden", condition: "new", description: "" },
    ];
    data.results["borrowRequests:mine"] = [loan("m1", "pending", "Tent", 5), loan("m2", "approved", "Stove", 3)];
    data.results["borrowRequests:incoming"] = [loan("i1", "pending", "Cordless drill", 9)];
    render(<DashboardView />);

    const group = screen.getByLabelText("Your numbers");
    expect(within(group).getByRole("link", { name: new RegExp("^Active listings") })).toHaveTextContent("2");
    expect(within(group).getByRole("link", { name: new RegExp("^Requests waiting") })).toHaveTextContent("1");
    expect(within(group).getByRole("link", { name: new RegExp("^Incoming to answer") })).toHaveTextContent("1");
    expect(screen.getByText("A neighbor asked to borrow Cordless drill")).toBeInTheDocument();
    expect(screen.getByText("Your request for Stove was approved")).toBeInTheDocument();
  });
});

describe("MarketplaceView", () => {
  it("keeps an honest empty state and reads the category from the URL", () => {
    nav.pathname = "/marketplace";
    nav.search = "category=camping";
    render(<MarketplaceView />);
    expect(screen.getByRole("heading", { name: "No listings in camping yet." })).toBeInTheDocument();
    expect(data.calls.find((c) => c.name === "tools:listPublic")?.args).toEqual({ category: "camping" });
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveValue("camping");
  });

  it("paints the server-rendered shelf until the live query answers", () => {
    nav.pathname = "/marketplace";
    nav.search = "category=garden";
    const initialTools = [
      { toolId: "t1", name: "Hedge trimmer", category: "garden" },
      { toolId: "t2", name: "Tent", category: "camping" },
    ] as never;
    delete data.results["tools:listPublic"];
    render(<MarketplaceView initialTools={initialTools} />);
    expect(screen.getByText("Hedge trimmer")).toBeInTheDocument();
    expect(screen.queryByText("Tent")).not.toBeInTheDocument();
  });

  it("ignores an invalid category in the URL", () => {
    nav.pathname = "/marketplace";
    nav.search = "category=nonsense";
    render(<MarketplaceView />);
    expect(data.calls.find((c) => c.name === "tools:listPublic")?.args).toEqual({});
  });

  it("changes the category through the URL", async () => {
    nav.pathname = "/marketplace";
    render(<MarketplaceView />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Category" }), "garden");
    expect(nav.replace).toHaveBeenCalledWith("/marketplace?category=garden", { scroll: false });
  });

  it("links each tool to its page and gates requests on a ready account", () => {
    data.results["tools:listPublic"] = [{ toolId: "tool_1", name: "Cordless drill", category: "power-tools" }];
    const { unmount } = render(<MarketplaceView />);
    expect(screen.getByRole("link", { name: "Cordless drill" })).toHaveAttribute("href", "/tools/tool_1");
    expect(screen.getByRole("button", { name: /request this tool/i })).toBeInTheDocument();
    unmount();

    session.current = { status: "connecting", isReady: false, stalled: false, retry: vi.fn() };
    render(<MarketplaceView />);
    expect(screen.queryByRole("button", { name: /request this tool/i })).not.toBeInTheDocument();
    expect(screen.getByText("Setting up your account…")).toBeInTheDocument();
  });

  it("asks signed-out visitors to sign in", () => {
    clerk.current = { isLoaded: true, isSignedIn: false };
    data.results["tools:listPublic"] = [{ toolId: "tool_1", name: "Cordless drill", category: "power-tools" }];
    render(<MarketplaceView />);
    expect(screen.getByText("Sign in to request a loan.")).toBeInTheDocument();
  });

  it("sends a borrowing request through Convex", async () => {
    data.results["tools:listPublic"] = [{ toolId: "tool_1", name: "Cordless drill", category: "power-tools" }];
    render(<MarketplaceView />);
    await userEvent.click(screen.getByRole("button", { name: /request this tool/i }));
    await userEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(data.mutations["borrowRequests:create"]).toHaveBeenCalledWith(
      expect.objectContaining({ toolId: "tool_1" }),
    );
    expect(await screen.findByText("Your borrowing request has been sent to the lender.")).toBeInTheDocument();
  });
});

describe("ToolDetailView", () => {
  it("shows loading, not found and found states", () => {
    data.results["tools:getPublic"] = undefined;
    const { unmount } = render(<ToolDetailView toolId="x" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
    unmount();

    data.results["tools:getPublic"] = null;
    const second = render(<ToolDetailView toolId="x" />);
    expect(screen.getByTestId("tool-not-found")).toBeInTheDocument();
    second.unmount();

    data.results["tools:getPublic"] = { toolId: "tool_1", name: "Cordless drill", category: "power-tools" };
    render(<ToolDetailView toolId="tool_1" />);
    expect(screen.getByRole("heading", { name: "Cordless drill" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request this tool" })).toBeInTheDocument();
  });

  it("asks a signed-out visitor to sign in and return to the tool", () => {
    clerk.current = { isLoaded: true, isSignedIn: false };
    data.results["tools:getPublic"] = { toolId: "tool_1", name: "Cordless drill", category: "power-tools" };
    render(<ToolDetailView toolId="tool_1" />);
    expect(screen.getByRole("button", { name: "Sign in to request this tool" }).parentElement)
      .toHaveAttribute("data-redirect", "/tools/tool_1");
  });
});

describe("listing and loan views", () => {
  const myTool = { _id: "t1", name: "Cordless drill", category: "power-tools", condition: "good", description: "Works" };

  it("lists and removes my tools through Convex after confirmation", async () => {
    data.results["tools:listMine"] = [myTool];
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<MyToolsView />);
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute("href", "/list-tool?edit=t1");
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(data.mutations["tools:remove"]).toHaveBeenCalledWith({ toolId: "t1" });
  });

  it("does not remove a tool when the owner cancels", async () => {
    data.results["tools:listMine"] = [myTool];
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<MyToolsView />);
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(data.mutations["tools:remove"]).not.toHaveBeenCalled();
  });

  it("shows an empty state with a call to action", () => {
    render(<MyToolsView />);
    expect(screen.getByRole("link", { name: "List your first tool" })).toHaveAttribute("href", "/list-tool");
  });

  it("creates a listing", async () => {
    render(<ListToolView />);
    await userEvent.type(screen.getByLabelText("Tool name"), "Ladder");
    await userEvent.click(screen.getByRole("button", { name: "Publish listing" }));
    expect(data.mutations["tools:create"]).toHaveBeenCalledWith({
      name: "Ladder", category: "other", condition: "good", description: "",
    });
    expect(await screen.findByText("Your tool is now listed.")).toBeInTheDocument();
  });

  it("edits an existing listing and returns to my tools", async () => {
    nav.search = "edit=t1";
    data.results["tools:listMine"] = [myTool];
    render(<ListToolView />);
    expect(screen.getByLabelText("Tool name")).toHaveValue("Cordless drill");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(data.mutations["tools:update"]).toHaveBeenCalledWith(expect.objectContaining({ toolId: "t1" }));
    await vi.waitFor(() => expect(nav.push).toHaveBeenCalledWith("/my-tools"));
  });

  it("handles an edit link to a listing that is not yours", () => {
    nav.search = "edit=other";
    data.results["tools:listMine"] = [myTool];
    render(<ListToolView />);
    expect(screen.getByTestId("listing-not-found")).toBeInTheDocument();
  });

  it("lets a lender approve and decline incoming requests", async () => {
    data.results["borrowRequests:incoming"] = [loan("i1", "pending", "Drill")];
    render(<IncomingView />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(data.mutations["borrowRequests:approve"]).toHaveBeenCalledWith({ requestId: "i1" });
    expect(data.mutations["borrowRequests:decline"]).toHaveBeenCalledWith({ requestId: "i1" });
  });

  it("shows server errors from a failed action", async () => {
    data.results["borrowRequests:incoming"] = [loan("i1", "pending", "Drill")];
    data.mutations["borrowRequests:approve"] = vi.fn(async () => {
      throw new Error("Uncaught Error: Not authorized");
    });
    render(<IncomingView />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not authorized");
  });
});

describe("profile and admin", () => {
  it("shows the profile from Convex and Clerk", () => {
    render(<ProfileView />);
    expect(screen.getByText("Kenz Moore")).toBeInTheDocument();
    expect(screen.getByText("kenz@example.com")).toBeInTheDocument();
    expect(screen.getByText("Community member")).toBeInTheDocument();
  });

  it("denies the admin page to members without querying admin data", () => {
    render(<AdminView />);
    expect(screen.getByTestId("admin-denied")).toBeInTheDocument();
    const adminCalls = data.calls.filter((c) =>
      ["borrowRequests:allForAdmin", "admin:listUsers", "tools:listAllForAdmin"].includes(c.name),
    );
    expect(adminCalls.every((c) => c.args === "skip")).toBe(true);
  });

  it("lets administrators manage trust", async () => {
    data.results["users:viewer"] = { ...user, role: "admin" };
    data.results["admin:listUsers"] = [{ userId: "u2", displayName: "Sam", role: "user", trustedLender: false }];
    data.results["tools:listAllForAdmin"] = [];
    data.results["borrowRequests:allForAdmin"] = [];
    render(<AdminView />);
    await userEvent.click(screen.getByRole("button", { name: "Mark trusted" }));
    expect(data.mutations["admin:setTrustedLender"]).toHaveBeenCalledWith({ userId: "u2", trusted: true });
  });
});
