/**
 * Copies Demo Day follow-up answers from the vote app into elemental_demo_day_feedback,
 * for the staff page /admin/hackathon/elemental/mentoring.
 *
 *   pnpm elemental:import-demo-day-feedback <export.json> [--alias key=Team name ...] [--write]
 *
 * <export.json> is the output of this query on the vote app's D1 database
 * (`wrangler d1 execute elemental-vote --remote --json --command "..."`), students who left a contact:
 *
 *   select f.device, f.team, f.cont, f.mentor, f.day, f.hack, f.nps, f.liked, f.improve, f.other,
 *          f.contact, f.created_at, b.name, b.popular, b.talk
 *     from feedback f left join ballots b on b.device = f.device
 *    where f.voter = 'student' and (f.mentor = 1 or f.cont = 1)
 *
 * The vote app names a team by element and plot (water104) or, for the teams that pitched, by a
 * short key. Pass each short key with --alias, for example --alias shortkey="Team name".
 *
 * Without --write it only prints counts. It never prints a name or a contact. The export holds
 * names and contacts of minors: keep it outside the repo and delete it after the import.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { createClient } from "@supabase/supabase-js";

import { matchMemberByName } from "../lib/hackathon/elemental/demo-day-followup";

const EDITION = "elemental-2026";
const TABLE = "elemental_demo_day_feedback";

type ExportRow = {
  device: string;
  team: string | null;
  cont: number | null;
  mentor: number | null;
  day: number | null;
  hack: number | null;
  nps: number | null;
  liked: string | null;
  improve: string | null;
  other: string | null;
  contact: string | null;
  created_at: number | null;
  name: string | null;
  popular: string | null;
  talk: string | null;
};
type Team = { id: string; project_name: string | null; element: string | null; slot: number | null };
type Member = { id: string; full_name: string; nickname: string | null };

/** One row of elemental_demo_day_feedback as this script writes it. */
type FeedbackRow = {
  edition: string;
  source_key: string;
  team_id: string | null;
  registration_member_id: string | null;
  typed_name: string | null;
  typed_team: string | null;
  contact: string | null;
  wants_mentoring: boolean;
  wants_continue: boolean;
  rating_day: number | null;
  rating_hackathon: number | null;
  nps: number | null;
  liked: string | null;
  improve: string | null;
  other: string | null;
  voted_popular: string | null;
  voted_talk: string | null;
  answered_at: string | null;
};

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !a.includes("="));
const write = args.includes("--write");
const aliases = new Map<string, string>();
args.forEach((a, i) => {
  const pair = a === "--alias" ? args[i + 1] : a.startsWith("--alias=") ? a.slice(8) : null;
  if (!pair) return;
  const at = pair.indexOf("=");
  if (at < 1) fail(`--alias needs key=Team name, got "${pair}"`);
  aliases.set(pair.slice(0, at), pair.slice(at + 1));
});
if (!file) fail("Usage: pnpm elemental:import-demo-day-feedback <export.json> [--alias key=Team name ...] [--write]");

const url = process.env.HACKATHON_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.HACKATHON_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) fail("Missing HACKATHON_SUPABASE_URL / HACKATHON_SUPABASE_SERVICE_ROLE_KEY (or the NEXT_PUBLIC_SUPABASE_URL pair).");

const normalize = (value: string | null | undefined) => (value ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const clip = (value: string | null, max: number) => (value ? value.trim().slice(0, max) || null : null);
const inRange = (value: number | null, min: number, max: number) => (typeof value === "number" && value >= min && value <= max ? value : null);

async function main() {
  const parsed = JSON.parse(readFileSync(file as string, "utf8"));
  const rows: ExportRow[] = Array.isArray(parsed) && parsed[0]?.results ? parsed[0].results : parsed;
  if (!Array.isArray(rows)) fail("The export is not a list of rows.");

  const db = createClient(url as string, key as string, { auth: { persistSession: false } });
  const teamsRes = await db.from("elemental_teams").select("id, project_name, element, slot").eq("edition", EDITION).range(0, 1999);
  if (teamsRes.error) fail(`elemental_teams: ${teamsRes.error.code}`);
  const teams = (teamsRes.data ?? []) as Team[];

  const findTeam = (code: string | null): Team | null => {
    if (!code) return null;
    const plot = /^(aether|air|earth|water|fire)(\d+)$/.exec(code);
    if (plot) return teams.find((t) => t.element === plot[1] && String(t.slot) === plot[2]) ?? null;
    const name = normalize(aliases.get(code) ?? code);
    return teams.find((t) => normalize(t.project_name) === name) ?? teams.find((t) => normalize(t.project_name).startsWith(name)) ?? null;
  };
  const teamName = (code: string | null) => findTeam(code)?.project_name ?? aliases.get(code ?? "") ?? code;

  const membersByTeam = new Map<string, Member[]>();
  async function membersOf(teamId: string): Promise<Member[]> {
    const cached = membersByTeam.get(teamId);
    if (cached) return cached;
    const island = await db.from("elemental_members").select("registration_member_id").eq("team_id", teamId).eq("is_staff", false);
    if (island.error) fail(`elemental_members: ${island.error.code}`);
    const ids = (island.data ?? []).flatMap((m) => (m.registration_member_id ? [m.registration_member_id as string] : []));
    const res = ids.length ? await db.from("hackathon_event_registration_members").select("id, full_name, nickname").in("id", ids) : { data: [], error: null };
    if (res.error) fail(`hackathon_event_registration_members: ${res.error.code}`);
    const list = (res.data ?? []) as Member[];
    membersByTeam.set(teamId, list);
    return list;
  }

  const out: FeedbackRow[] = [];
  for (const r of rows) {
    const team = findTeam(r.team);
    const member = team ? matchMemberByName(r.name, await membersOf(team.id)) : null;
    out.push({
      edition: EDITION,
      source_key: createHash("sha256").update(`${EDITION}:${r.device}`).digest("hex"),
      team_id: team?.id ?? null,
      registration_member_id: member?.id ?? null,
      typed_name: clip(r.name, 120),
      typed_team: clip(team?.project_name ?? aliases.get(r.team ?? "") ?? r.team, 120),
      contact: clip(r.contact, 200),
      wants_mentoring: r.mentor === 1,
      wants_continue: r.cont === 1,
      rating_day: inRange(r.day, 1, 5),
      rating_hackathon: inRange(r.hack, 1, 5),
      nps: inRange(r.nps, 0, 10),
      liked: clip(r.liked, 2000),
      improve: clip(r.improve, 2000),
      other: clip(r.other, 2000),
      voted_popular: clip(teamName(r.popular), 120),
      voted_talk: clip(teamName(r.talk), 120),
      answered_at: r.created_at ? new Date(r.created_at < 1e11 ? r.created_at * 1000 : r.created_at).toISOString() : null,
    });
  }

  const count = (test: (row: (typeof out)[number]) => boolean) => out.filter(test).length;
  console.log(
    `${out.length} rows: ${count((o) => o.wants_mentoring)} mentoring, ${count((o) => o.wants_continue)} keep building, ` +
      `${count((o) => o.team_id !== null)} matched to a team, ${count((o) => o.registration_member_id !== null)} matched to a registration.`,
  );
  if (!write) {
    console.log("Dry run: nothing written. Add --write to save.");
    return;
  }
  const { error } = await db.from(TABLE).upsert(out, { onConflict: "edition,source_key" });
  if (error) fail(`${TABLE}: ${error.code}`);
  console.log(`Saved ${out.length} rows to ${TABLE}.`);
}

main().catch((error) => fail(error instanceof Error ? error.message : "import failed"));
