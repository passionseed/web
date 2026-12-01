/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261201200300_talent_profiles_public_columns.sql"),
  "utf8",
);
const body = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");
const granted = (body.match(/grant select \(([\s\S]*?)\) on public\.talent_profiles/)?.[1] ?? "")
  .split(",")
  .map((column) => column.trim())
  .filter(Boolean);

const pageColumns = readFileSync(join(process.cwd(), "lib/talent.ts"), "utf8")
  .match(/\.select\("([^"]+)"\)/)?.[1]
  .split(",")
  .map((column) => column.trim());

describe("talent_profiles column grants", () => {
  it("removes the table-wide read first", () => {
    expect(body).toContain("revoke select on public.talent_profiles from anon, authenticated;");
  });

  it.each(["phone", "line_id"])("does not grant %s back", (column) => {
    expect(granted).not.toContain(column);
  });

  it("grants every column the public /talent page reads, plus its sort column", () => {
    expect(pageColumns?.length).toBeGreaterThan(0);
    expect(granted).toEqual(expect.arrayContaining([...(pageColumns ?? []), "created_at"]));
  });

  it("ships a rollback", () => {
    expect(sql).toContain("-- Rollback");
  });
});
