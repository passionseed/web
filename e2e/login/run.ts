import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { site, auth, assertLocal } from "./local";

assertLocal(process.env.NEXT_PUBLIC_SUPABASE_URL ?? auth);
assertLocal(auth);
assertLocal(site);

// Don't inherit developer/CI credentials. Shadow *every* dotenv key too,
// including services we don't know about yet. Never log the file contents.
const env: NodeJS.ProcessEnv = {};
for (const file of readdirSync(".").filter((name) => /^\.env($|\.)/.test(name))) {
  for (const key of Object.keys(parseEnv(readFileSync(file, "utf8")))) env[key] = "";
}
Object.assign(env, {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  NEXT_TELEMETRY_DISABLED: "1",
  __NEXT_PROCESSED_ENV: "true",
  NEXT_PUBLIC_SUPABASE_URL: auth,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon",
  HACKATHON_SUPABASE_URL: auth,
  HACKATHON_SUPABASE_SERVICE_ROLE_KEY: "local-role",
  ELEMENTAL_LESSONS: "on",
  AWS_MAX_ATTEMPTS: "1",
  SUPABASE_SERVICE_ROLE_KEY: "local-service-role-for-login-fixtures",
  NEXT_PUBLIC_SITE_URL: site,
  NEXT_PUBLIC_APP_URL: site,
  RESEND_API_KEY: "local-mail",
  B2_APPLICATION_KEY: "local-storage",
  B2_APPLICATION_KEY_ID: "local",
  B2_BUCKET_NAME: "fixtures",
  B2_ENDPOINT: "storage.invalid",
});

function run(command: string, ...args: string[]) {
  const result = spawnSync(command, args, { stdio: "inherit", env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Public env is frozen into the browser bundle. Never reuse an ordinary build.
const marker = ".next/login-build";
const fingerprint = () =>
  [
    readFileSync(".next/BUILD_ID", "utf8"),
    site,
    auth,
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }),
  ].join("\n");
// When local application edits are present, rebuild instead of silently
// verifying a stale HEAD. Never cache a dirty build under a clean revision.
const dirty =
  execFileSync("git", ["status", "--porcelain", "--", ".", ":(exclude)e2e/login", ":(exclude)package.json"], {
    encoding: "utf8",
  }).length > 0;
if (
  dirty ||
  !existsSync(marker) ||
  !existsSync(".next/BUILD_ID") ||
  readFileSync(marker, "utf8") !== fingerprint()
) {
  run("pnpm", "build");
  writeFileSync(marker, dirty ? "dirty" : fingerprint());
}
run("playwright", "test", "-c", "e2e/login/playwright.config.ts", ...process.argv.slice(2));
