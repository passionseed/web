/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

// No local database (AGENTS.md): the access rules are checked on the migration text.
const SQL = readFileSync(join(process.cwd(), "supabase/migrations/20261209120000_elemental_demo_day_rsvp.sql"), "utf8")
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n")
  .toLowerCase();

describe("elemental Demo Day RSVP migration", () => {
  it("creates the invite and answer tables idempotently", () => {
    expect(SQL).toContain("create table if not exists public.elemental_demo_day_invites");
    expect(SQL).toContain("create table if not exists public.elemental_demo_day_rsvps");
  });

  it("turns RLS on and takes every grant from anon, authenticated and the bot on both tables", () => {
    for (const t of ["elemental_demo_day_invites", "elemental_demo_day_rsvps"]) {
      expect(SQL).toContain(`alter table public.${t} enable row level security`);
      expect(SQL).toContain(`revoke all on table public.${t} from public, anon, authenticated, elemental_bot`);
    }
  });

  it("never grants anything to anon or authenticated", () => {
    const grants = SQL.match(/grant [^;]+;/g) ?? [];
    expect(grants.length).toBeGreaterThan(0);
    for (const g of grants) expect(g).not.toMatch(/to (public|anon|authenticated)/);
  });

  it("has only admin SELECT policies", () => {
    const policies = SQL.match(/create policy [^;]+;/g) ?? [];
    expect(policies).toHaveLength(2);
    for (const p of policies) {
      expect(p).toContain("for select to authenticated");
      expect(p).toContain("role = 'admin'");
    }
  });

  it("links guests to the inviting student and adds the relationship, additively", () => {
    expect(SQL).toContain("add column if not exists invited_by_member_id");
    expect(SQL).toContain("add column if not exists relationship");
  });

  it("keeps the drawn signature as strokes and a private image", () => {
    expect(SQL).toContain("parent_signature_strokes jsonb");
    expect(SQL).toContain("'hackathon-demo-day-signatures'");
    expect(SQL).toMatch(/insert into storage\.buckets[^;]+false[^;]+on conflict[^;]+do nothing/);
  });

  it("allows only the two signing modes", () => {
    expect(SQL).toMatch(/parent_sign_mode in \('in_person', 'link'\)/);
  });

  it("adds the later columns with ADD COLUMN IF NOT EXISTS, so a database that already ran it gets them", () => {
    expect(SQL).toMatch(/alter table public\.elemental_demo_day_rsvps add column if not exists guests jsonb/);
    expect(SQL).toMatch(/alter table public\.elemental_demo_day_rsvps add column if not exists parent_phone text/);
  });
});

describe("Demo Day test links migration", () => {
  const T = readFileSync(join(process.cwd(), "supabase/migrations/20261209150000_elemental_demo_day_testers.sql"), "utf8")
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .toLowerCase();
  it("adds the testers table with RLS and nothing for anon, authenticated or the bot", () => {
    expect(T).toContain("create table if not exists public.elemental_demo_day_testers");
    expect(T).toContain("alter table public.elemental_demo_day_testers enable row level security");
    expect(T).toContain("revoke all on table public.elemental_demo_day_testers from public, anon, authenticated, elemental_bot");
    for (const g of T.match(/grant [^;]+;/g) ?? []) expect(g).not.toMatch(/to (public|anon|authenticated|elemental_bot)/);
  });
});
