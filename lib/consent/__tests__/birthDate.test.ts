/** @jest-environment node */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { birthDateIsFixed } from "@/lib/consent/birthDate";
import { bornYearsAgo } from "@/lib/consent/fakeSupabase.fixtures";

it.each([
  [null, false],
  ["not a date", false],
  [bornYearsAgo(2), false],
  [bornYearsAgo(16), true],
  [bornYearsAgo(18), true],
  [bornYearsAgo(19), false],
  [bornYearsAgo(25), false],
])("%p is fixed: %p", (stored, fixed) => {
  expect(birthDateIsFixed(stored)).toBe(fixed);
});

it("only the two server routes that follow the rule save a birth date", () => {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "app", "lib", "components", "actions", "hooks"], { encoding: "utf8" })
    .split("\n")
    .filter((file) => /\.tsx?$/.test(file) && !/test|fixtures/.test(file));
  const writers = files.filter((file) => {
    const source = readFileSync(file, "utf8");
    return [...source.matchAll(/from\(\s*["']profiles["']\s*\)\s*\.(?:update|upsert|insert)\(([\s\S]*?)\)\s*(?:\.|;)/g)].some(([, values]) =>
      values.includes("date_of_birth")
    );
  });
  expect(writers.sort()).toEqual(["app/api/onboarding/complete/route.ts", "lib/consent/record.ts"]);
});
