import { describe, expect, it, vi } from "vitest";
import { POST } from "./route";

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/csp-report", {
      method: "POST",
      headers: {
        "content-type": "application/csp-report",
        "content-length": String((typeof body === "string" ? body : JSON.stringify(body)).length),
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/csp-report", () => {
  it("logs only the allowlisted tuning fields", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const response = await post({
      "csp-report": {
        "document-uri": "https://lendloop-shelf.vercel.app/marketplace",
        "violated-directive": "script-src",
        "blocked-uri": "https://evil.example/x.js;<script>alert(1)</script>",
        "script-sample": "alert(1)",
      },
    });
    expect(response.status).toBe(202);
    const logged = JSON.parse(log.mock.calls[0][1] as string);
    expect(logged.violatedDirective).toBe("script-src");
    expect(logged.blockedUri).not.toContain("<script>");
    expect(logged).not.toHaveProperty("script-sample");
    log.mockRestore();
  });

  it("rejects wrong content types, malformed and oversized reports", async () => {
    expect((await post({ a: 1 }, { "content-type": "text/plain" })).status).toBe(415);
    expect((await post("not json")).status).toBe(400);
    expect((await post({ "csp-report": {} }, { "content-length": "99999" })).status).toBe(413);
  });
});
