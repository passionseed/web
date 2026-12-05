/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261201200000_ps_internal_team_only.sql"),
  "utf8",
);
// Only the statements, not the commented check and rollback notes.
const body = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

describe("ps internal tables migration", () => {
  it.each(["ps_project_members", "ps_requests", "ps_tasks"])(
    "adds a restrictive team-only policy on %s",
    (table) => {
      const policy = new RegExp(
        `create policy ${table}_team_only on public\\.${table}\\s+as restrictive\\s+for all`,
      );
      expect(body).toMatch(policy);
      expect(body).toContain(`drop policy if exists ${table}_team_only on public.${table};`);
    },
  );

  it.each(["ps_project_members", "ps_tasks", "ps_requests"])(
    "scopes %s's team-only policy to signed-in users",
    (table) => {
      expect(body).toMatch(
        new RegExp(`create policy ${table}_team_only on public\\.${table}\\s+as restrictive\\s+for all\\s+to authenticated`),
      );
    },
  );

  it("checks the same role as ps_projects, for both reads and writes", () => {
    const checks = body.match(/r\.role = 'passion-seed-team'/g) ?? [];
    expect(checks).toHaveLength(6);
  });

  it("only adds policies: no drops of existing ones, no grants or revokes", () => {
    const drops = body.match(/drop policy if exists (\w+)/g) ?? [];
    expect(drops.every((d) => d.endsWith("_team_only"))).toBe(true);
    expect(body).not.toMatch(/\b(grant|revoke|alter table|drop table)\b/i);
  });

  it("ships a rollback", () => {
    expect(sql).toContain("-- Rollback");
  });
});
