import { execFileSync } from "node:child_process";
import { renameSync } from "node:fs";
import { join } from "node:path";

/**
 * Packs the browser files this build just made into one download, so a release
 * can put exactly these files on Cloudflare before the site goes live. Runs only
 * when the release script names the file (ops/static-cdn/README.md).
 *
 * The download sits with the files it holds, because the sign-in check
 * (proxy.ts) leaves /_next/static alone and would redirect it anywhere else.
 */
export function packStaticFiles({ distDir, name }) {
  if (!/^[0-9a-f]{32}$/.test(name)) throw new Error("STATIC_BUNDLE must be 32 hex characters");
  const file = `${name}.tgz`;
  execFileSync("tar", ["-czf", join(distDir, file), "-C", distDir, "static"]);
  renameSync(join(distDir, file), join(distDir, "static", file));
}
