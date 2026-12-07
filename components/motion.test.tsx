import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MotionRoot } from "./motion";

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  readonly observed = new Set<Element>();
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe = (target: Element) => {
    this.observed.add(target);
  };

  unobserve = (target: Element) => {
    this.observed.delete(target);
  };

  disconnect = () => {
    this.observed.clear();
  };

  intersect(targets: Element[]) {
    const entries = targets.map(
      (target) => ({ target, isIntersecting: true }) as IntersectionObserverEntry,
    );
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

function stubMatchMedia(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: reduced,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  );
}

describe("MotionRoot", () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    stubMatchMedia(false);
    document.documentElement.classList.add("js-motion");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.classList.remove("js-motion");
    document
      .querySelectorAll("[data-reveal]")
      .forEach((node) => node.remove());
  });

  it("observes reveal sections already on the page", () => {
    const section = document.createElement("section");
    section.setAttribute("data-reveal", "");
    document.body.appendChild(section);

    render(<MotionRoot />);

    expect(MockIntersectionObserver.instances).toHaveLength(1);
    expect(MockIntersectionObserver.instances[0].observed.has(section)).toBe(
      true,
    );
  });

  it("reveals sections that mount after the first run (client-side navigation)", async () => {
    render(<MotionRoot />);

    // A page that renders later, as happens on client-side navigation where
    // the root layout (and this component) never remounts.
    const late = document.createElement("section");
    late.setAttribute("data-reveal", "");
    document.body.appendChild(late);

    await waitFor(() => {
      expect(MockIntersectionObserver.instances[0].observed.has(late)).toBe(
        true,
      );
    });

    MockIntersectionObserver.instances[0].intersect([late]);
    expect(late).toHaveClass("is-in");
  });

  it("reveals late sections immediately when reduced motion is preferred", async () => {
    stubMatchMedia(true);
    render(<MotionRoot />);

    const late = document.createElement("section");
    late.setAttribute("data-reveal", "");
    document.body.appendChild(late);

    await waitFor(() => {
      expect(late).toHaveClass("is-in");
    });
    expect(MockIntersectionObserver.instances).toHaveLength(0);
  });

  it("does not re-observe sections that already revealed", async () => {
    render(<MotionRoot />);
    const observer = MockIntersectionObserver.instances[0];

    const section = document.createElement("section");
    section.setAttribute("data-reveal", "");
    document.body.appendChild(section);
    await waitFor(() => {
      expect(observer.observed.has(section)).toBe(true);
    });

    observer.intersect([section]);
    expect(section).toHaveClass("is-in");
    expect(observer.observed.has(section)).toBe(false);
  });
});
