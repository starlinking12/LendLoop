import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Runs inside `convex deploy --cmd`. Convex has already created/selected the
// deployment and exported its URL as NEXT_PUBLIC_CONVEX_URL. Record it so the
// parent build script can smoke-test the deployment after functions are pushed.
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
if (convexUrl) {
  writeFileSync(join(tmpdir(), "lendloop-convex-url.txt"), convexUrl, "utf8");
}

const result = spawnSync("npx", ["next", "build"], { stdio: "inherit" });
if (result.error) {
  console.error(result.error);
  process.exit(1);
}
process.exit(result.status ?? 1);
