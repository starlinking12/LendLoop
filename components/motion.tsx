"use client";

import { useEffect } from "react";

/**
 * Reveals static sections once as they enter the viewport. Dynamic content
 * (tool cards, records) animates in with CSS instead, so it never waits on
 * an observer that mounted before the data arrived.
 */
export function MotionRoot() {
  useEffect(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const node of nodes) node.classList.add("is-in");
      return;
    }

    if (!("IntersectionObserver" in window)) {
      for (const node of nodes) node.classList.add("is-in");
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.06 },
    );

    for (const node of nodes) observer.observe(node);

    return () => observer.disconnect();
  }, []);

  return null;
}
