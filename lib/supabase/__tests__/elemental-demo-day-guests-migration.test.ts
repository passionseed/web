/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

// No local database (AGENTS.md), so the access rules are checked on the migration text itself:
// a signed-out visitor (role anon) must have no way to read or change the table.
const SQL = readFileSync(join(process.cwd(), "supabase/migrations/20261207120000_elemental_demo_day_guests.sql"), "utf8")
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n")
  .toLowerCase();

describe("elemental_demo_day_guests migration", () => {
  it("turns RLS on and takes every grant from anon, authenticated and the bot", () => {
    expect(SQL).toContain("alter table public.elemental_demo_day_guests enable row level security");
    expect(SQL).toMatch(/revoke all on table public\.elemental_demo_day_guests from public, anon, authenticated, elemental_bot/);
  });

  it("grants the table to the service role only", () => {
    const grants = SQL.match(/grant [^;]+;/g) ?? [];
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatch(/to service_role;$/);
  });

  it("has only an admin SELECT policy: nothing opens the table to the public", () => {
    const policies = SQL.match(/create policy [^;]+;/g) ?? [];
    expect(policies).toHaveLength(1);
    expect(policies[0]).toContain("for select to authenticated");
    expect(policies[0]).toContain("role = 'admin'");
    expect(SQL).not.toMatch(/to (anon|public)\b/);
    expect(SQL).not.toMatch(/for (insert|update|delete|all)/);
  });

  it("is additive and idempotent", () => {
    expect(SQL).toContain("create table if not exists");
    for (const create of SQL.match(/create (unique )?index[^\n]*/g) ?? []) expect(create).toContain("if not exists");
    expect(SQL).not.toMatch(/drop table|drop column|alter column|truncate/);
  });

  it("stores only what the form asks, with no student link", () => {
    const columns = [...SQL.matchAll(/^\s{2}([a-z_]+) (?:uuid|text|boolean|timestamptz)/gm)].map((m) => m[1]);
    expect(columns).toEqual([
      "id", "event_slug", "full_name", "organisation", "guest_type", "email", "phone",
      "companions", "photo_ok", "wish", "checked_in_at", "created_at",
    ]);
    expect(SQL).not.toContain("references");
  });

  it("allows one sign-up per email and per phone", () => {
    expect(SQL).toMatch(/unique index if not exists elemental_demo_day_guests_email_idx[^;]*\(event_slug, email\)/);
    expect(SQL).toMatch(/unique index if not exists elemental_demo_day_guests_phone_idx[^;]*\(event_slug, phone\)/);
  });
});
