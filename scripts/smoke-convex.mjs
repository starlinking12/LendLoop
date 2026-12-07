// Post-deploy guard against the original outage: an empty or stale Convex
// deployment that is missing functions the frontend calls. A missing function
// throws during render and used to unmount the whole application.
const requiredQueries = [
  ["users:viewer", {}],
  ["tools:listPublic", {}],
  ["tools:listMine", {}],
  ["tools:listAllForAdmin", {}],
  ["borrowRequests:mine", {}],
  ["borrowRequests:incoming", {}],
  ["borrowRequests:allForAdmin", {}],
  ["admin:listUsers", {}],
  ["automation:forLoan", { loanId: "00000000-0000-0000-0000-000000000000" }],
];

const convexUrl = process.argv[2];
if (!convexUrl || !/^https:\/\/[a-z0-9.-]+\.convex\.cloud$/i.test(convexUrl)) {
  console.error(`[LendLoop] Invalid Convex deployment URL: ${convexUrl ?? "(missing)"}`);
  process.exit(1);
}

const missing = [];
const unavailable = [];

for (const [path, args] of requiredQueries) {
  let response;
  try {
    response = await fetch(`${convexUrl}/api/query`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path, args, format: "json" }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    unavailable.push(`${path} (${error instanceof Error ? error.message : "network error"})`);
    continue;
  }

  if (!response.ok) {
    unavailable.push(`${path} (HTTP ${response.status})`);
    continue;
  }

  const body = await response.json().catch(() => null);
  const message = body && typeof body.errorMessage === "string" ? body.errorMessage : "";
  if (message.includes("Could not find public function")) {
    missing.push(path);
  }
}

if (unavailable.length > 0) {
  console.error("[LendLoop] Could not verify Convex functions:", unavailable.join(", "));
  process.exit(1);
}

if (missing.length > 0) {
  console.error(
    "[LendLoop] Deployed Convex backend is missing functions the app calls:",
    missing.join(", "),
  );
  process.exit(1);
}

console.log(`[LendLoop] Verified ${requiredQueries.length} Convex functions are deployed.`);
