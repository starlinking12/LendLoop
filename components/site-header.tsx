"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthControls } from "./auth-controls";

type SiteHeaderProps = {
  /** "app" is the solid header used inside the signed-in workspace. */
  variant?: "public" | "app";
};

export function SiteHeader({ variant = "public" }: SiteHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const { isLoaded, isSignedIn } = useAuth();
  const signedIn = Boolean(isLoaded && isSignedIn);
  const solid = variant === "app";

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 28);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (solid) {
    return (
      <header className="site-header site-header--app" data-scrolled="true">
        <div className="container site-header__inner site-header__inner--app">
          <Link className="wordmark" href="/" aria-label="LendLoop home">
            LendLoop<sup>™</sup>
          </Link>
          <div className="site-header__account">
            {signedIn && (
              <Link className="button pill pill--header site-header__list" href="/list-tool">
                List a tool
              </Link>
            )}
            <AuthControls
              label="Sign in"
              ariaLabel="Sign in to lend or borrow"
              className="button pill pill--header"
            />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="site-header" data-scrolled={scrolled}>
      <div className="container site-header__inner">
        <Link className="wordmark" href="/" aria-label="LendLoop home">
          LendLoop<sup>™</sup>
        </Link>

        <nav className="site-nav" aria-label="Primary">
          <a href="#shelf">The shelf</a>
          <a href="#how">How it works</a>
          <a href="#faq">FAQ</a>
          {signedIn && <Link href="/dashboard">Dashboard</Link>}
        </nav>

        <div className="site-header__account">
          <details className="site-menu">
            <summary>Menu</summary>
            <div className="site-menu__panel">
              <a href="#shelf">The shelf</a>
              <a href="#how">How it works</a>
              <a href="#faq">FAQ</a>
              {signedIn && <Link href="/dashboard">Dashboard</Link>}
            </div>
          </details>
          <AuthControls
            label="Sign in"
            ariaLabel="Sign in to lend or borrow"
            className="button pill pill--header"
          />
        </div>
      </div>
    </header>
  );
}
