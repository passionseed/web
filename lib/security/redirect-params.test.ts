/** @jest-environment node */

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

/**
 * Every place that reads a return destination from the URL must pass it
 * through safeRedirectPath on the same line, so a crafted link can't send a
 * signed-in student to another site.
 */
const ROOT = process.cwd();
const PARAM_READ = /\.get\(\s*["'](returnTo|next|redirect|redirectTo|return_to)["']\s*\)/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === "node_modules" || name.startsWith(".")) return [];
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

test("return-destination query params always go through safeRedirectPath", () => {
  const offenders = ["app", "components"].flatMap((dir) =>
    sourceFiles(join(ROOT, dir)).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => PARAM_READ.test(line) && !line.includes("safeRedirectPath("))
        .map(({ index }) => `${relative(ROOT, file)}:${index + 1}`),
    ),
  );
  expect(offenders).toEqual([]);
});
