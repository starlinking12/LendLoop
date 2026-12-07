import { describe, expect, it } from "vitest";
import { errorMessage } from "./shared";

class FakeConvexError extends Error {
  data: unknown;

  constructor(message: string, data: unknown) {
    super(message);
    this.name = "ConvexError";
    this.data = data;
  }
}

describe("errorMessage", () => {
  it("shows the server's intended message from a Convex error, not the diagnostic wrapper", () => {
    const error = new FakeConvexError(
      "[CONVEX M(borrowRequests:create)] Uncaught ConvexError: You cannot request your own tool\n  Called by client",
      "You cannot request your own tool",
    );
    expect(errorMessage(error)).toBe("You cannot request your own tool");
  });

  it("strips the Convex wrapper when no data payload is present", () => {
    const error = new Error(
      "[CONVEX M(tools:create)] Uncaught Error: Name is too short\n  Called by client",
    );
    expect(errorMessage(error)).toBe("Name is too short");
  });

  it("hides internal server errors behind a generic message", () => {
    const error = new Error(
      "[CONVEX M(tools:create)] [Request ID: 7f3a] Server Error: connection pool exhausted\n  Called by client",
    );
    expect(errorMessage(error)).toBe("Something went wrong. Please try again.");
  });

  it("keeps plain error messages", () => {
    expect(errorMessage(new Error("Network is offline"))).toBe(
      "Network is offline",
    );
  });

  it("keeps the legacy Uncaught Error prefix stripped", () => {
    expect(errorMessage(new Error("Uncaught Error: Dates overlap"))).toBe(
      "Dates overlap",
    );
  });

  it("falls back for non-error values", () => {
    expect(errorMessage("nope")).toBe("Something went wrong. Please try again.");
    expect(errorMessage(undefined)).toBe(
      "Something went wrong. Please try again.",
    );
  });
});
