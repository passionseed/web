/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261201200100_expert_profiles_private_columns.sql"),
  "utf8",
);
const body = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

const granted = (body.match(/grant select \(([\s\S]*?)\) on public\.expert_profiles/)?.[1] ?? "")
  .split(",")
  .map((column) => column.trim())
  .filter(Boolean);

describe("expert_profiles column grants", () => {
  it("removes the table-wide read from client roles", () => {
    expect(body).toContain("revoke select on public.expert_profiles from anon, authenticated;");
  });

  it.each([
    "email",
    "ip_address",
    "user_agent",
    "claim_token",
    "claim_token_expires_at",
    "interview_session_id",
    "interview_data",
    "interview_transcript",
    "admin_notes",
  ])("does not grant %s back", (column) => {
    expect(granted).not.toContain(column);
  });

  it("keeps what ps_app's expert card reads", () => {
    expect(granted).toEqual(expect.arrayContaining(["id", "name", "title", "company", "status"]));
  });

  it("keeps user_id, which the mentor_sessions row policy experts_view_own_sessions reads", () => {
    // Without it, signed-in queries on mentor_sessions fail with "permission denied for table expert_profiles".
    expect(granted).toContain("user_id");
  });

  it("ships a rollback", () => {
    expect(sql).toContain("-- Rollback");
  });
});
