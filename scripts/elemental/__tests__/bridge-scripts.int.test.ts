/**
 * sync-members.ts and import-teams.ts against the throwaway Postgres: paid,
 * Discord-linked sign-ups become island members with no code, and main's
 * hackathon teams land on the island by their own pick or a staff element.
 * Both are safe to run twice. Fixtures are made up; nothing touches a real
 * database.
 *
 *   pnpm test:elemental:integration scripts/elemental/__tests__/bridge-scripts
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { applyAll, connectionString, psql, start, stop } from "@/scripts/elemental/harness";

import { connectPg, type Deps } from "../admin-db";
import { run as importTeams } from "../import-teams";
import { run as syncMembers } from "../sync-members";

const PERSONAL = ["Fixture Person", "Fixture School", "Fixture Parent", "0811111111", "fixture@example.invalid", "Fixture Squad"];
const discord = (n: number) => `9000000000000000${String(n).padStart(2, "0")}`;

const GUILD = "800000000000000101";
const STAFF_ROLES = { host: "300000000000000101", helper: "300000000000000102", mentor: "300000000000000103", judge: "300000000000000104", safety: "300000000000000105" };
/** Discord roles by person in the fake server; anyone not listed is not in it (404). */
const discordRoles = new Map<string, string[]>();
const discordReads: string[] = [];
let discordDown = false;
const fakeDiscord = (async (url: string | URL | Request) => {
  const u = String(url);
  discordReads.push(u);
  if (discordDown) return new Response("{}", { status: 503 });
  const m = /\/guilds\/(\d+)\/members\/(\d+)$/.exec(u);
  if (!m || m[1] !== GUILD) return new Response("{}", { status: 404 });
  const roles = discordRoles.get(m[2]);
  return roles ? new Response(JSON.stringify({ roles }), { status: 200 }) : new Response("{}", { status: 404 });
}) as typeof fetch;

function deps(env: Record<string, string | undefined> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const d: Deps = {
    env: { ELEMENTAL_ADMIN_DATABASE_URL: connectionString(), DISCORD_BOT_TOKEN: "fixture-bot-token", ...env },
    connect: connectPg,
    out: (l) => out.push(l),
    err: (l) => err.push(l),
    fetch: fakeDiscord,
  };
  return { d, out, err, all: () => [...out, ...err].join("\n") };
}

function team(name: string, element: string | null = null): string {
  return psql(`INSERT INTO public.hackathon_event_teams (event_slug, name, element, element_set_by, element_set_at)
    VALUES ('elemental-2026', '${name}', ${element ? `'${element}'` : "NULL"}, ${element ? "'team'" : "NULL"}, ${element ? "now()" : "NULL"})
    RETURNING id;`);
}

/** A one-person sign-up on main, all fixture data. */
function signup(status: string, discordId: string | null, teamId: string | null): string {
  return psql(`
    WITH reg AS (
      INSERT INTO public.hackathon_event_registrations
        (event_slug, status, team_name, member_count, amount_baht, contact_email, contact_phone, discord_user_id, team_id)
      VALUES ('elemental-2026', '${status}', 'Fixture Squad', 1, 0, 'fixture@example.invalid', '0811111111',
              ${discordId ? `'${discordId}'` : "NULL"}, ${teamId ? `'${teamId}'` : "NULL"})
      RETURNING id
    ), members AS (
      INSERT INTO public.hackathon_event_registration_members
        (registration_id, position, full_name, age, school, parent_name, parent_phone, parent_consent)
      SELECT reg.id, 1, 'Fixture Person', 16, 'Fixture School', 'Fixture Parent', '0811111111', true FROM reg
    )
    SELECT id FROM reg;`);
}

const count = (sql: string) => Number(psql(sql));

let picked: string;
let unpicked: string;
let tmp: string;

beforeAll(async () => {
  await start();
  applyAll();
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "elemental-bridge-"));
  // The real server's seeded settings: the import reads the staff role ids from here.
  psql(`INSERT INTO public.elemental_settings (guild_id, edition, role_ids)
        VALUES ('${GUILD}', 'elemental-2026', '${JSON.stringify(STAFF_ROLES)}'::jsonb)
        ON CONFLICT (guild_id) DO NOTHING;`);
  picked = team("Fixture Squad Picked", "fire");
  unpicked = team("Fixture Squad Unpicked");
  signup("paid", discord(1), picked);
  signup("paid", discord(2), picked);
  signup("paid", null, picked); // email-code sign-in: no Discord
  signup("pending", discord(3), picked);
  signup("paid", discord(4), unpicked);
  signup("paid", discord(5), null); // solo
}, 240_000);

afterAll(() => {
  stop();
  if (tmp) fs.rmSync(tmp, { recursive: true, force: true });
});

describe("sync-members.ts", () => {
  it("writes nothing on --dry-run", async () => {
    const run = deps();
    expect(await syncMembers(["--dry-run"], run.d)).toBe(0);
    expect(run.out[0]).toMatch(/Dry run.*4 new/);
    expect(count("SELECT count(*) FROM public.elemental_members")).toBe(0);
  });

  it("makes every paid, linked sign-up a member, and a second run changes nothing", async () => {
    const first = deps();
    expect(await syncMembers([], first.d)).toBe(0);
    expect(first.out[0]).toMatch(/Synced elemental-2026: 4 new, 0 already members/);
    expect(first.out[1]).toMatch(/1 paid sign-ups have no Discord linked/);
    expect(count("SELECT count(*) FROM public.elemental_members WHERE edition = 'elemental-2026'")).toBe(4);
    expect(count("SELECT count(*) FROM public.elemental_members WHERE claim_id IS NOT NULL")).toBe(0);

    const second = deps();
    expect(await syncMembers([], second.d)).toBe(0);
    expect(second.out[0]).toMatch(/0 new, 4 already members/);
    expect(count("SELECT count(*) FROM public.elemental_members")).toBe(4);
    for (const p of PERSONAL) expect(first.all() + second.all()).not.toContain(p);
    for (const n of [1, 2, 4, 5]) expect(first.all()).not.toContain(discord(n));
  });

  it("a sign-up that stops being paid loses its island seat on the next sync, and is named for staff", async () => {
    const reg = signup("paid", discord(9), null);
    expect(await syncMembers([], deps().d)).toBe(0);
    expect(count(`SELECT count(*) FROM public.elemental_members WHERE discord_user_id = '${discord(9)}'`)).toBe(1);
    psql(`UPDATE public.hackathon_event_registrations SET status = 'cancelled' WHERE id = '${reg}'`);
    const run = deps();
    expect(await syncMembers([], run.d)).toBe(0);
    expect(run.out[0]).toMatch(/1 no longer paid and taken off the island/);
    expect(run.err.join("\n")).toContain(`registration ${reg}: revoked (no longer paid); take the Paid role off that Discord account`);
    expect(count(`SELECT count(*) FROM public.elemental_members WHERE discord_user_id = '${discord(9)}'`)).toBe(0);
    expect(run.all()).not.toContain(discord(9));
    // Nothing left to revoke.
    const again = deps();
    expect(await syncMembers([], again.d)).toBe(0);
    expect(again.out[0]).toMatch(/0 no longer paid/);
  });

  it("refuses the rehearsal edition", async () => {
    const run = deps();
    expect(await syncMembers(["--edition", "elemental-dryrun"], run.d)).toBe(1);
    expect(run.err.join("\n")).toMatch(/rehearsal edition/);
  });
});

describe("import-teams.ts", () => {
  it("mirrors the team that picked, leaves the one that did not, and never touches solos", async () => {
    const dry = deps();
    const proposal = path.join(tmp, "proposed.json");
    expect(await importTeams(["--dry-run", "--propose-out", proposal], dry.d)).toBe(0);
    expect(count("SELECT count(*) FROM public.elemental_teams")).toBe(0);
    // The team with no element gets a balanced proposal: fire already has the picked team, water is first of the empty ones.
    expect(dry.all()).toMatch(/1 team\(s\) have no element\. Balanced proposal \(live island teams: water 0, earth 0, air 0, fire 1, aether 0 -> water 1,/);
    expect(dry.all()).toContain(`${unpicked}: propose water`);
    expect(JSON.parse(fs.readFileSync(proposal, "utf8"))).toEqual({ [unpicked]: "water" });

    const run = deps();
    expect(await importTeams([], run.d)).toBe(0);
    expect(run.out[0]).toMatch(/Imported 2 hackathon teams of elemental-2026: 1 new, 0 already there, 1 without an element/);
    expect(run.all()).toContain(`${picked}: fire slot`);
    expect(run.all()).toContain(`${unpicked}: NO ELEMENT`);
    expect(psql(`SELECT element || ':' || status FROM public.elemental_teams WHERE hackathon_team_id = '${picked}'`)).toBe("fire:channel_pending");
    expect(count(`SELECT count(*) FROM public.elemental_members m JOIN public.elemental_teams t ON t.id = m.team_id WHERE t.hackathon_team_id = '${picked}'`)).toBe(2);
    // The solo and the unpicked team's member stay unteamed.
    expect(count("SELECT count(*) FROM public.elemental_members WHERE team_id IS NULL")).toBe(2);
    // Its slot is in the fire sector first.
    const slot = Number(psql(`SELECT slot FROM public.elemental_teams WHERE hackathon_team_id = '${picked}'`));
    expect(slot).toBeGreaterThanOrEqual(1);
    for (const p of PERSONAL) expect(run.all()).not.toContain(p);
  });

  it("takes a staff element, saves it on the hackathon team, and is idempotent", async () => {
    const file = path.join(tmp, "elements.json");
    fs.writeFileSync(file, JSON.stringify({ [unpicked]: "aether" }));
    const run = deps();
    expect(await importTeams(["--elements", file], run.d)).toBe(0);
    expect(run.all()).toContain(`${unpicked}: aether (staff) slot`);
    expect(psql(`SELECT element || ':' || element_set_by FROM public.hackathon_event_teams WHERE id = '${unpicked}'`)).toBe("aether:staff");

    const again = deps();
    expect(await importTeams([], again.d)).toBe(0);
    expect(again.out[0]).toMatch(/0 new, 2 already there/);
    expect(count("SELECT count(*) FROM public.elemental_teams")).toBe(2);
  });

  it("never imports someone holding a staff role in Discord as a student, flag or not", async () => {
    const staffed = team("Fixture Squad Staffed", "water");
    for (const n of [6, 7, 8]) signup("paid", discord(n), staffed);
    expect(await syncMembers([], deps().d)).toBe(0);
    discordRoles.set(discord(7), ["300000000000000999", STAFF_ROLES.judge]);
    discordReads.length = 0;
    const run = deps();
    expect(await importTeams(["--team", staffed], run.d)).toBe(0);
    expect(run.all()).toContain(`${staffed}: water slot`);
    expect(run.all()).toContain("1 hold a staff role in Discord, so not on the team");
    const onTeam = psql(`SELECT string_agg(m.discord_user_id, ',' ORDER BY m.discord_user_id) FROM public.elemental_members m
      JOIN public.elemental_teams t ON t.id = m.team_id WHERE t.hackathon_team_id = '${staffed}'`);
    expect(onTeam).toBe([discord(6), discord(8)].join(","));
    // One read per person, only in the seeded server, with the bot token.
    expect(discordReads.every((u) => u.includes(`/guilds/${GUILD}/members/`))).toBe(true);
    expect(run.all()).not.toContain("fixture-bot-token");
    for (const n of [6, 7, 8]) expect(run.all()).not.toContain(discord(n));
  });

  it("refuses to import without a bot token, or when Discord cannot be read, and writes nothing", async () => {
    const before = count("SELECT count(*) FROM public.elemental_teams");
    const noToken = deps({ DISCORD_BOT_TOKEN: undefined });
    expect(await importTeams([], noToken.d)).toBe(1);
    expect(noToken.err.join("\n")).toMatch(/Set DISCORD_BOT_TOKEN/);
    discordDown = true;
    try {
      const down = deps();
      expect(await importTeams([], down.d)).toBe(1);
      expect(down.err.join("\n")).toMatch(/Could not read Discord roles \(HTTP 503\)/);
    } finally {
      discordDown = false;
    }
    expect(count("SELECT count(*) FROM public.elemental_teams")).toBe(before);
  });

  it("refuses a team id that is not one of the event's teams, and bad elements", async () => {
    const unknown = deps();
    expect(await importTeams(["--element", "00000000-0000-4000-8000-000000000000=fire"], unknown.d)).toBe(1);
    expect(unknown.err.join("\n")).toMatch(/is not a team of elemental-2026/);
    const bad = deps();
    expect(await importTeams(["--element", `${picked}=lava`], bad.d)).toBe(2);
  });
});
