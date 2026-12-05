/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

const sql = readFileSync(
  join(process.cwd(), "supabase/migrations/20261201200200_mentor_profiles_server_only_writes.sql"),
  "utf8",
);
const body = sql
  .split("\n")
  .filter((line) => !line.trimStart().startsWith("--"))
  .join("\n");

const granted = (body.match(/grant select \(([\s\S]*?)\) on public\.mentor_profiles/)?.[1] ?? "")
  .split(",")
  .map((column) => column.trim())
  .filter(Boolean);

describe("mentor_profiles grants", () => {
  it("takes every write away from client roles", () => {
    expect(body).toContain(
      "revoke insert, update, delete, truncate on public.mentor_profiles from anon, authenticated;",
    );
    expect(body).not.toMatch(/grant (insert|update|delete)/i);
  });

  it("removes the table-wide read before granting columns back", () => {
    expect(body).toContain("revoke select on public.mentor_profiles from anon, authenticated;");
  });

  it.each(["password_hash", "email", "line_user_id", "discord_user_id", "max_hours_per_week"])(
    "does not grant %s back",
    (column) => {
      expect(granted).not.toContain(column);
    },
  );

  it("keeps the columns the public mentor list shows", () => {
    // app/api/hackathon/mentor/public/route.ts selects these (through the service role today).
    expect(granted).toEqual(
      expect.arrayContaining([
        "id",
        "full_name",
        "profession",
        "institution",
        "bio",
        "photo_url",
        "session_type",
        "is_approved",
        "is_accepting_bookings",
      ]),
    );
  });

  it("keeps user_id, which the mentor_availability, mentor_bookings and mentor_team_assignments row policies read", () => {
    // Without it, signed-in queries on those tables fail with "permission denied for table mentor_profiles".
    expect(granted).toContain("user_id");
  });

  it("ships a rollback", () => {
    expect(sql).toContain("-- Rollback");
  });
});
