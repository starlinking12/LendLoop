"use client";

import { useEffect } from "react";

/**
 * Reveals static sections once as they enter the viewport. Dynamic content
 * (tool cards, records) animates in with CSS instead, so it never waits on
 * an observer that mounted before the data arrived.
 *
 * Sections can also mount after this effect first runs - on client-side
 * navigation the root layout (and this component) never remounts, so a
 * MutationObserver keeps watching for late [data-reveal] nodes. Without it,
 * pages reached via in-app links would keep their sections invisible.
 */
export function MotionRoot() {
  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const reveal = (node: Element) => node.classList.add("is-in");

    let observer: IntersectionObserver | null = null;
    if (!reduced && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            reveal(entry.target);
            observer?.unobserve(entry.target);
          }
        },
        { rootMargin: "0px 0px -10% 0px", threshold: 0.06 },
      );
    }

    const watch = (root: ParentNode) => {
      const nodes: Element[] = [];
      if (root instanceof Element && root.matches("[data-reveal]")) {
        nodes.push(root);
      }
      nodes.push(...root.querySelectorAll("[data-reveal]"));
      for (const node of nodes) {
        if (node.classList.contains("is-in")) continue;
        if (observer) {
          observer.observe(node);
        } else {
          reveal(node);
        }
      }
    };

    watch(document);

    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof Element) watch(node);
        }
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      mutations.disconnect();
    };
  }, []);

  return null;
}
