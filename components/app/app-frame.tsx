"use client";

import { useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { QueryErrorBoundary } from "../query-error-boundary";
import { SiteHeader } from "../site-header";
import { useUserSession } from "../user-provisioner";

type NavItem = { href: string; label: string; count?: number };

function isActive(pathname: string, href: string) {
  if (href === "/marketplace") {
    return pathname === href || pathname.startsWith("/tools/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AppNav() {
  const pathname = usePathname() ?? "";
  const { isLoaded, isSignedIn } = useAuth();
  const { isReady } = useUserSession();
  const signedIn = Boolean(isLoaded && isSignedIn);
  // Private queries wait for the confirmed Convex user record.
  const privateReady = signedIn && isReady;
  const viewer = useQuery(api.users.viewer, privateReady ? {} : "skip");
  const incoming = useQuery(
    api.borrowRequests.incoming,
    privateReady ? {} : "skip",
  );
  const pending = incoming?.filter((item) => item.status === "pending").length;

  const items: NavItem[] = [
    ...(signedIn ? [{ href: "/dashboard", label: "Dashboard" }] : []),
    { href: "/marketplace", label: "Marketplace" },
    ...(signedIn
      ? [
          { href: "/my-tools", label: "My tools" },
          { href: "/requests", label: "Requests" },
          { href: "/incoming", label: "Incoming", count: pending },
          { href: "/profile", label: "Profile" },
        ]
      : []),
    ...(viewer?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <nav className="app-nav" aria-label="Workspace">
      <div className="container app-nav__inner">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={
                active ? "marketplace__tab is-active" : "marketplace__tab"
              }
              aria-current={active ? "page" : undefined}
            >
              {item.label}
              {item.count ? (
                <span className="marketplace__count">{item.count}</span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader variant="app" />
      <AppNav />
      <main className="app-main" id="main">
        <div className="container app-main__inner">
          <QueryErrorBoundary
            context="workspace"
            title="This page didn’t load this time."
            detail="We couldn’t reach the LendLoop service. Your account and listings are safe. Check your connection, then try again."
          >
            {children}
          </QueryErrorBoundary>
        </div>
      </main>
    </>
  );
}
