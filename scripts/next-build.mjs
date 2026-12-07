import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

/**
 * Clerk publishable keys encode the frontend API domain:
 *   pk_test_<base64(domain$)>
 * Convex's auth config needs the matching issuer URL. This is public
 * configuration, never a secret.
 */
function clerkIssuerFromPublishableKey(key) {
  const match = /^pk_(?:test|live)_(.+)$/.exec(key ?? "");
  if (!match) return null;

  const encoded = match[1].replace(/-/g, "+").replace(/_/g, "/");
  const decoded = Buffer.from(encoded, "base64").toString("utf8").replace(/\$+$/, "").trim();
  if (!decoded) return null;
  if (decoded.startsWith("http://") || decoded.startsWith("https://")) return decoded;
  // v2 keys are JSON: {"v":"2","issuer":"https://..."}
  if (decoded.startsWith("{")) {
    try {
      const parsed = JSON.parse(decoded);
      const issuer = parsed.issuer ?? parsed.frontendApi;
      if (typeof issuer === "string" && issuer) return issuer;
    } catch {
      return null;
    }
    return null;
  }
  return `https://${decoded}`;
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) {
    console.error(result.error);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

// Runs inside `convex deploy --cmd`. Convex has already created/selected the
// deployment and exported its URL as NEXT_PUBLIC_CONVEX_URL. Record it so the
// parent build script can smoke-test the deployment after functions are pushed.
if (convexUrl) {
  writeFileSync(join(tmpdir(), "lendloop-convex-url.txt"), convexUrl, "utf8");
}

// Brand-new Convex preview deployments do not inherit the Clerk issuer, and the
// functions cannot be pushed without it. Set it from the public Clerk key.
// Production deployments use the project's configured environment variables;
// production deploy keys do not have permission to change them.
if (convexUrl && process.env.CONVEX_DEPLOY_KEY) {
  const issuer = clerkIssuerFromPublishableKey(publishableKey);
  if (!issuer) {
    console.error(
      "[LendLoop] Could not derive the Clerk issuer from NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.",
    );
    process.exit(1);
  }
  if (process.env.VERCEL_ENV === "preview") {
    const deployment = new URL(convexUrl).hostname.split(".")[0];
    console.log(`[LendLoop] Setting CLERK_JWT_ISSUER_DOMAIN on ${deployment}.`);
    run("npx", [
      "convex",
      "env",
      "set",
      "CLERK_JWT_ISSUER_DOMAIN",
      issuer,
      "--deployment",
      deployment,
    ]);
  } else if (process.env.VERCEL_ENV === "production") {
    console.log("[LendLoop] Setting CLERK_JWT_ISSUER_DOMAIN for production.");
    run("npx", [
      "convex",
      "env",
      "set",
      "CLERK_JWT_ISSUER_DOMAIN",
      issuer,
      "--prod",
    ]);
  }
}

const result = spawnSync("npx", ["next", "build"], { stdio: "inherit" });
if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
