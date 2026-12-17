/** @jest-environment node */

import { readFileSync } from "fs";
import { join } from "path";

const SQL = readFileSync(join(process.cwd(), "supabase/migrations/20261209130000_elemental_demo_day_bot.sql"), "utf8")
  .split("\n")
  .filter((l) => !l.trim().startsWith("--"))
  .join("\n")
  .toLowerCase();

describe("Demo Day bot migration", () => {
  it("adds one SECURITY DEFINER function the bot may run, and nothing for anon or authenticated", () => {
    expect(SQL).toContain("create or replace function public.elemental_bot_demo_day_teams(p_guild_id text)");
    expect(SQL).toContain("security definer");
    expect(SQL).toContain("set search_path = public, pg_temp");
    expect(SQL).toMatch(/revoke all on function public\.elemental_bot_demo_day_teams\(text\) from public, anon, authenticated/);
    expect(SQL).toMatch(/grant execute on function public\.elemental_bot_demo_day_teams\(text\) to service_role, elemental_bot/);
  });

  it("returns ids only: no names, contacts or answers", () => {
    const fn = SQL.slice(SQL.indexOf("returns table"), SQL.indexOf("language"));
    expect(fn).toContain("team_id uuid");
    expect(fn).toContain("channel_id text");
    expect(fn).not.toMatch(/name|email|phone|school/);
  });

  it("only covers live invites and leaves staff out", () => {
    expect(SQL).toContain("revoked_at is null");
    expect(SQL).toContain("not m.is_staff");
  });

  it("adds no table", () => {
    expect(SQL).not.toContain("create table");
  });
});
