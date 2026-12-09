/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

const SQL = readFileSync(join(process.cwd(), "supabase/migrations/20261209140000_elemental_demo_day_letters.sql"), "utf8")
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n")
  .toLowerCase();

describe("Demo Day letters migration", () => {
  it("adds the letters and settings tables, RLS on, nothing for anon, authenticated or the bot", () => {
    for (const t of ["elemental_demo_day_letters", "elemental_demo_day_letter_settings"]) {
      expect(SQL).toContain(`create table if not exists public.${t}`);
      expect(SQL).toContain(`alter table public.${t} enable row level security`);
      expect(SQL).toContain(`revoke all on table public.${t} from public, anon, authenticated, elemental_bot`);
    }
    for (const g of SQL.match(/grant [^;]+;/g) ?? []) expect(g).not.toMatch(/to (public|anon|authenticated|elemental_bot)/);
  });

  it("numbers letters uniquely per edition and keeps one letter per student", () => {
    expect(SQL).toContain("unique (edition, number)");
    expect(SQL).toContain("unique (edition, registration_member_id)");
  });

  it("keeps the signature and stamp in a private bucket", () => {
    expect(SQL).toMatch(/insert into storage\.buckets[^;]+'hackathon-demo-day-letters'[^;]+false[^;]+on conflict[^;]+do nothing/);
  });
});
