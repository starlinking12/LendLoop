import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QueryErrorBoundary } from "./query-error-boundary";

function Bomb({ explode }: { explode: boolean }) {
  if (explode) {
    throw new Error("Could not find public function for 'users:viewer'.");
  }
  return <p>Marketplace loaded</p>;
}

describe("QueryErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("contains a render-time query failure in its own region", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <div>
        <p>Site header stays visible</p>
        <QueryErrorBoundary
          context="marketplace"
          title="The shelf didn’t load this time."
          detail="We couldn’t reach the LendLoop service."
        >
          <Bomb explode />
        </QueryErrorBoundary>
      </div>,
    );

    expect(screen.getByText("Site header stays visible")).toBeInTheDocument();
    expect(screen.getByTestId("marketplace-error")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "The shelf didn’t load this time." }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Marketplace loaded")).not.toBeInTheDocument();
  });

  it("retries after the failing region recovers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = userEvent.setup();
    let explode = true;

    function Harness() {
      return (
        <QueryErrorBoundary
          context="marketplace"
          title="The shelf didn’t load this time."
          detail="We couldn’t reach the LendLoop service."
        >
          <Bomb explode={explode} />
        </QueryErrorBoundary>
      );
    }

    const { rerender } = render(<Harness />);
    expect(screen.getByTestId("marketplace-error")).toBeInTheDocument();

    explode = false;
    rerender(<Harness />);
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByText("Marketplace loaded")).toBeInTheDocument();
    expect(screen.queryByTestId("marketplace-error")).not.toBeInTheDocument();
  });
});
