"use client";

import { usePathname } from "next/navigation";
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from "react";

/**
 * Auth facade over Clerk.
 *
 * Clerk's browser bundle, its UI bundle and its bot-protection script are
 * roughly 350 KB and a handful of sequential round trips to a third-party
 * host. A first-time, signed-out visitor on a public page does not need any of
 * it to read the page or browse the shelf. So Clerk is loaded:
 *  - at once on pages that need a session (workspace routes) or when a session
 *    cookie / Clerk redirect marker says the visitor may be signed in;
 *  - when the visitor goes for "Sign in" (a pointer, touch or focus on the
 *    button warms it up first);
 *  - otherwise quietly, a couple of seconds after the page finished loading,
 *    so it never competes with the page's own first paint.
 *
 * Components keep the same hook shapes as @clerk/nextjs (useAuth, useUser,
 * useClerk, SignInButton, UserButton).
 */

type TokenOptions = { template?: string; skipCache?: boolean };

type ClerkLike = {
  openSignIn: (options?: Record<string, unknown>) => void;
  openUserProfile: (options?: Record<string, unknown>) => void;
  signOut: (options?: Record<string, unknown>) => Promise<void>;
  mountUserButton: (node: HTMLDivElement, props?: Record<string, unknown>) => void;
  unmountUserButton: (node: HTMLDivElement) => void;
};

type UserLike = {
  primaryEmailAddress?: { emailAddress?: string } | null;
};

export type ClerkSnapshot = {
  loaded: boolean;
  signedIn: boolean;
  userId: string | null;
  orgId: string | null;
  orgRole: string | null;
  sessionId: string | null;
  sessionClaims: { aud?: string } | null;
  getToken: (options?: TokenOptions) => Promise<string | null>;
  user: UserLike | null;
  clerk: ClerkLike | null;
};

type AuthContextValue = {
  /** True when this visitor may be signed in, or Clerk is needed right now. */
  blocking: boolean;
  snapshot: ClerkSnapshot | null;
  warm: () => void;
};

const AuthContext = createContext<AuthContextValue>({
  blocking: false,
  snapshot: null,
  warm: () => {},
});

const ClerkRuntime = lazy(() => import("./clerk-runtime"));

const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

/** Routes that are readable without a session. Everything else needs Clerk. */
export function isPublicPath(pathname: string | null | undefined) {
  if (!pathname) return false;
  return (
    pathname === "/" ||
    pathname === "/marketplace" ||
    pathname.startsWith("/marketplace/") ||
    pathname.startsWith("/tools/") ||
    pathname === "/speed"
  );
}

type Hint = "unknown" | "none" | "maybe-signed-in";

/** Reads, without touching Clerk, whether a session may exist. */
export function readSessionHint(cookie: string, search: string, hash: string): Hint {
  if (/(^|[?&#])__clerk/.test(search) || /__clerk|sso-callback|factor-/.test(hash)) {
    return "maybe-signed-in";
  }
  for (const part of cookie.split(";")) {
    const [name, value] = part.trim().split("=");
    if (/^__client_uat(_|$)/.test(name) && value && value !== "0") {
      return "maybe-signed-in";
    }
  }
  return "none";
}

const subscribeNever = () => () => {};
function getHint(): Hint {
  return readSessionHint(document.cookie, window.location.search, window.location.hash);
}
function getServerHint(): Hint {
  return "unknown";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hint = useSyncExternalStore(subscribeNever, getHint, getServerHint);
  const [warmed, setWarmed] = useState(false);
  const [snapshot, setSnapshot] = useState<ClerkSnapshot | null>(null);

  const blocking = !isPublicPath(pathname) || hint === "maybe-signed-in";
  const mountRuntime = Boolean(publishableKey) && (blocking || warmed);

  const warm = useCallback(() => setWarmed(true), []);

  // Quiet warm-up once the page itself is done.
  useEffect(() => {
    if (warmed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      timer = setTimeout(() => {
        const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 0));
        idle(() => setWarmed(true));
      }, 2500);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (timer) clearTimeout(timer);
    };
  }, [warmed]);

  const onState = useCallback((next: ClerkSnapshot) => {
    if (next.loaded && performance.getEntriesByName("ll-clerk-ready").length === 0) {
      performance.mark("ll-clerk-ready");
    }
    setSnapshot(next);
  }, []);

  const value = useMemo(() => ({ blocking, snapshot, warm }), [blocking, snapshot, warm]);

  return (
    <AuthContext.Provider value={value}>
      {children}
      {mountRuntime && (
        <Suspense fallback={null}>
          <ClerkRuntime publishableKey={publishableKey} onState={onState} />
        </Suspense>
      )}
    </AuthContext.Provider>
  );
}

const noToken = async () => null;

export function useAuth() {
  const { blocking, snapshot } = useContext(AuthContext);
  const live = snapshot?.loaded ? snapshot : null;

  const getTokenRef = useRef<ClerkSnapshot["getToken"]>(noToken);
  const liveGetToken = live?.getToken ?? noToken;
  useEffect(() => {
    getTokenRef.current = liveGetToken;
  }, [liveGetToken]);
  const getToken = useCallback((options?: TokenOptions) => getTokenRef.current(options), []);

  // Before Clerk reports: a visitor who may be signed in (or a page that
  // needs a session) waits; anyone else is simply signed out.
  const isLoaded = live ? true : !blocking;
  return {
    isLoaded,
    isSignedIn: live ? live.signedIn : isLoaded ? false : undefined,
    userId: live ? live.userId : null,
    orgId: live?.orgId ?? null,
    orgRole: live?.orgRole ?? null,
    sessionId: live?.sessionId ?? null,
    sessionClaims: live?.sessionClaims ?? null,
    getToken,
  };
}

export function useUser() {
  const { snapshot } = useContext(AuthContext);
  const live = snapshot?.loaded ? snapshot : null;
  return {
    isLoaded: Boolean(live),
    isSignedIn: live ? live.signedIn : undefined,
    user: live?.user ?? null,
  };
}

/** Runs `action` as soon as Clerk is ready, loading it first if needed. */
function useWhenClerkReady() {
  const { snapshot, warm } = useContext(AuthContext);
  const pending = useRef<((clerk: ClerkLike) => void) | null>(null);
  const clerk = snapshot?.loaded ? snapshot.clerk : null;

  useEffect(() => {
    if (clerk && pending.current) {
      const action = pending.current;
      pending.current = null;
      action(clerk);
    }
  }, [clerk]);

  return useCallback(
    (action: (clerk: ClerkLike) => void) => {
      if (clerk) {
        action(clerk);
      } else {
        pending.current = action;
        warm();
      }
    },
    [clerk, warm],
  );
}

export function useClerk() {
  const whenReady = useWhenClerkReady();
  return useMemo(
    () => ({
      openUserProfile: (options?: Record<string, unknown>) =>
        whenReady((clerk) => clerk.openUserProfile(options)),
      signOut: async (options?: Record<string, unknown>) =>
        whenReady((clerk) => void clerk.signOut(options)),
    }),
    [whenReady],
  );
}

type SignInButtonProps = {
  children?: ReactNode;
  mode?: "modal" | "redirect";
  forceRedirectUrl?: string;
  signUpForceRedirectUrl?: string;
};

export function SignInButton({
  children,
  forceRedirectUrl,
  signUpForceRedirectUrl,
}: SignInButtonProps) {
  const { warm } = useContext(AuthContext);
  const whenReady = useWhenClerkReady();
  const child = Children.only(children) as ReactElement<{
    onClick?: (event: unknown) => void;
    onPointerEnter?: (event: unknown) => void;
    onTouchStart?: (event: unknown) => void;
    onFocus?: (event: unknown) => void;
  }>;
  if (!isValidElement(child)) return <>{children}</>;

  const chain = (original: ((event: unknown) => void) | undefined, extra: () => void) =>
    (event: unknown) => {
      original?.(event);
      extra();
    };

  return cloneElement(child, {
    onClick: chain(child.props.onClick, () =>
      whenReady((clerk) =>
        clerk.openSignIn({ forceRedirectUrl, signUpForceRedirectUrl }),
      ),
    ),
    onPointerEnter: chain(child.props.onPointerEnter, warm),
    onTouchStart: chain(child.props.onTouchStart, warm),
    onFocus: chain(child.props.onFocus, warm),
  });
}

export function UserButton() {
  const { snapshot } = useContext(AuthContext);
  const node = useRef<HTMLDivElement>(null);
  const clerk = snapshot?.loaded ? snapshot.clerk : null;

  useEffect(() => {
    const el = node.current;
    if (!el || !clerk) return;
    clerk.mountUserButton(el, { afterSignOutUrl: "/" });
    return () => clerk.unmountUserButton(el);
  }, [clerk]);

  // Reserve the avatar's footprint so the header does not shift when it mounts.
  return <div ref={node} className="user-button-slot" style={{ minWidth: 28, minHeight: 28 }} />;
}
