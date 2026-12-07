import { describe, expect, it } from "vitest";
import { isPublicPath, readSessionHint } from "./auth";

describe("readSessionHint", () => {
  it("is none for a visitor with no Clerk session cookie", () => {
    expect(readSessionHint("theme=dark; other=1", "", "")).toBe("none");
  });

  it("is none after sign-out, when Clerk sets the cookie to 0", () => {
    expect(readSessionHint("__client_uat=0; __client_uat_abc123=0", "", "")).toBe("none");
  });

  it("flags a possible session from the plain or suffixed cookie", () => {
    expect(readSessionHint("__client_uat=1733600000", "", "")).toBe("maybe-signed-in");
    expect(readSessionHint("a=b; __client_uat_x1y2=1733600000", "", "")).toBe("maybe-signed-in");
  });

  it("flags Clerk redirect and handshake markers in the URL", () => {
    expect(readSessionHint("", "?__clerk_status=verified", "")).toBe("maybe-signed-in");
    expect(readSessionHint("", "?x=1&__clerk_db_jwt=abc", "")).toBe("maybe-signed-in");
    expect(readSessionHint("", "", "#/sso-callback")).toBe("maybe-signed-in");
  });
});

describe("isPublicPath", () => {
  it("lets public pages defer Clerk", () => {
    for (const path of ["/", "/marketplace", "/tools/abc", "/speed"]) {
      expect(isPublicPath(path)).toBe(true);
    }
  });

  it("loads Clerk straight away on session pages and unknown paths", () => {
    for (const path of ["/dashboard", "/my-tools", "/requests", "/incoming", "/profile", "/admin", "/list-tool", null]) {
      expect(isPublicPath(path)).toBe(false);
    }
  });
});
