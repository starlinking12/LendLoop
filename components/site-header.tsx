"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthControls } from "./auth-controls";

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 28);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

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
        </nav>

        <div className="site-header__account">
          <details className="site-menu">
            <summary>Menu</summary>
            <div className="site-menu__panel">
              <a href="#shelf">The shelf</a>
              <a href="#how">How it works</a>
              <a href="#faq">FAQ</a>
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
