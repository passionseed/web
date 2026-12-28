import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

/**
 * Packs the browser files this build just made into one download, so a release
 * can put exactly these files on Cloudflare before the site goes live. Runs only
 * when the release script names the file (ops/static-cdn/README.md).
 */
export function packStaticFiles({ distDir, projectDir, name }) {
  if (!/^[0-9a-f]{32}$/.test(name)) throw new Error("STATIC_BUNDLE must be 32 hex characters");
  const folder = join(projectDir, "public", "static-bundle");
  mkdirSync(folder, { recursive: true });
  execFileSync("tar", ["-czf", join(folder, `${name}.tgz`), "-C", distDir, "static"]);
}
