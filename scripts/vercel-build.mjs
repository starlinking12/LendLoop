import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const vercelEnvironment = process.env.VERCEL_ENV;
const isVercelDeployment =
  vercelEnvironment === "preview" || vercelEnvironment === "production";
const deployKey = process.env.CONVEX_DEPLOY_KEY;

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

if (isVercelDeployment) {
  // A deployment must never point at a stale or empty Convex deployment.
  // Deploy this commit's functions and let Convex inject the matching URL
  // into the Next.js build (a per-branch backend on previews, the project
  // production backend on production).
  if (!deployKey) {
    console.error(
      `[LendLoop] CONVEX_DEPLOY_KEY is required for Vercel ${vercelEnvironment} builds. ` +
        "Refusing to build a deployment that cannot reach its own backend.",
    );
    process.exit(1);
  }

  console.log(
    `[LendLoop] Deploying Convex functions for this ${vercelEnvironment} build.`,
  );
  run("npx", [
    "convex",
    "deploy",
    "--cmd",
    "node scripts/next-build.mjs",
    "--cmd-url-env-var-name",
    "NEXT_PUBLIC_CONVEX_URL",
  ]);

  const urlFile = join(tmpdir(), "lendloop-convex-url.txt");
  if (!existsSync(urlFile)) {
    console.error(
      "[LendLoop] Could not determine the Convex deployment URL for post-deploy verification.",
    );
    process.exit(1);
  }

  const convexUrl = readFileSync(urlFile, "utf8").trim();
  if (!convexUrl) {
    console.error("[LendLoop] Convex deployment URL was empty.");
    process.exit(1);
  }

  console.log(`[LendLoop] Verifying required Convex functions on ${convexUrl}`);
  run("node", ["scripts/smoke-convex.mjs", convexUrl]);
} else {
  // Local development, CI and other hosts keep the plain Next.js build.
  run("npm", ["run", "build:next"]);
}
