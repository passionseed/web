/**
 * Mirrors main's hackathon teams (hackathon_event_teams, linked by
 * hackathon_event_registrations.team_id) onto the Elemental island: each team
 * with at least one paid, synced member becomes a live elemental_teams row
 * (elemental_import_hackathon_team) and the bot's channel sweep makes its
 * channel within minutes. Run scripts/elemental/sync-members.ts first.
 *
 * The element is pluggable:
 *   - by default, the team's own pick from its paid page (hackathon_event_teams.element)
 *   - --element <team id>=<element> (repeatable) or --elements FILE (JSON
 *     {"<team id>": "<element>"}) is a staff assignment: it is saved on the
 *     hackathon team first (elemental_set_team_element, 'staff'), so the paid
 *     page shows it, then used for the import
 * A team with neither is not mirrored ('no_element'); its members stay in
 * /el unteamed until staff assign an element and run this again, or staff
 * match them with /el team-create. Solo sign-ups (no team) are never touched.
 *
 * Founder decisions 2026-11-30: a team may change its own element until
 * Fri 4 Dec 18:00, then staff only; every team with none at 18:00 gets one
 * from staff, balancing team counts across elements. When teams have no
 * element, --dry-run proposes that balance (each in turn goes to the element
 * with the fewest live island teams; ties in the fixed order) and writes it
 * as an --elements file to scripts/elemental/local/proposed-elements.json
 * (git-ignored; --propose-out to choose another path) for staff to review
 * and pass back with --elements.
 *
 * Safe to run again: a mirrored team only gains members who synced since; its
 * element, name and slot change only through the /el tools after that.
 *
 *   read -rs ELEMENTAL_ADMIN_DATABASE_URL && export ELEMENTAL_ADMIN_DATABASE_URL
 *   pnpm exec tsx scripts/elemental/import-teams.ts --dry-run
 *   pnpm exec tsx scripts/elemental/import-teams.ts
 *   pnpm exec tsx scripts/elemental/import-teams.ts --element 1b2c...=fire --name 1b2c...="Team Name"
 *
 * Prints one line per team: its hackathon team id, the state, element and
 * slot, and member counts. No person's name, contact or Discord id is read or
 * printed. The admin URL is never printed.
 */
import fs from "node:fs";
import path from "node:path";

import { ELEMENT_KEYS, isElementKey, type ElementKey } from "../../lib/elemental/core";
import { candidateSlots } from "../../lib/elemental/island/sectors";

import {
  LOCAL_DIR,
  StopError,
  UsageError,
  describeError,
  elCode,
  readAdmin,
  runMain,
  usageFailure,
  type DbClient,
  type Deps,
} from "./admin-db";

export const EVENT_EDITION = "elemental-2026";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const USAGE = `usage: pnpm exec tsx scripts/elemental/import-teams.ts [--edition KEY] [--dry-run]
         [--element TEAM_ID=ELEMENT]... [--elements FILE.json] [--name TEAM_ID=NAME]... [--team TEAM_ID]...

  (no flag)                 mirror every hackathon team of ${EVENT_EDITION} that has a paid, synced member,
                            using the element the team picked on its paid page
  --element TEAM_ID=EL      staff element for one hackathon team (${ELEMENT_KEYS.join(", ")}); repeatable
  --elements FILE.json      staff elements as {"TEAM_ID": "element", ...}
  --name TEAM_ID=NAME       island project name for a team whose own name the island refuses (3 to 60 characters)
  --team TEAM_ID            only these hackathon teams; repeatable
  --dry-run                 run it in a transaction, print what would happen, roll back; teams with no element
                            get a balanced proposal, written as an --elements file
  --propose-out FILE        where --dry-run writes that proposal (default scripts/elemental/local/proposed-elements.json)

environment (never printed):
  ELEMENTAL_ADMIN_DATABASE_URL  admin Postgres URL (the postgres user)`;

export const DEFAULT_PROPOSAL = path.join(LOCAL_DIR, "proposed-elements.json");

export interface Options {
  edition: string;
  dryRun: boolean;
  help: boolean;
  elements: Map<string, ElementKey>;
  names: Map<string, string>;
  only: Set<string>;
  proposeOut: string;
}

function pair(flag: string, raw: string): [string, string] {
  const eq = raw.indexOf("=");
  const id = eq > 0 ? raw.slice(0, eq).trim().toLowerCase() : "";
  const value = eq > 0 ? raw.slice(eq + 1).trim() : "";
  if (!UUID.test(id) || !value) throw new UsageError(`${flag} takes TEAM_ID=VALUE with a hackathon team id`);
  return [id, value];
}

function element(flag: string, value: string): ElementKey {
  const v = value.toLowerCase();
  if (!isElementKey(v)) throw new UsageError(`${flag}: "${value}" is not an element (${ELEMENT_KEYS.join(", ")})`);
  return v;
}

export function parseArgs(argv: string[], readFile: (file: string) => string = (f) => fs.readFileSync(f, "utf8")): Options {
  const options: Options = {
    edition: EVENT_EDITION,
    dryRun: false,
    help: false,
    elements: new Map(),
    names: new Map(),
    only: new Set(),
    proposeOut: DEFAULT_PROPOSAL,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const eq = arg.indexOf("=");
    const flag = arg.startsWith("--") && eq > 0 ? arg.slice(0, eq) : arg;
    const value = () => {
      const v = arg.startsWith("--") && eq > 0 ? arg.slice(eq + 1) : argv[++i];
      if (v === undefined || v === "") throw new UsageError(`${flag} needs a value`);
      return v;
    };
    if (flag === "--dry-run") options.dryRun = true;
    else if (flag === "--help" || flag === "-h") options.help = true;
    else if (flag === "--edition") {
      const v = value();
      if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(v)) throw new UsageError("--edition takes an edition key such as elemental-2026");
      options.edition = v;
    } else if (flag === "--element") {
      const [id, v] = pair(flag, value());
      options.elements.set(id, element(flag, v));
    } else if (flag === "--elements") {
      const file = value();
      let parsed: unknown;
      try {
        parsed = JSON.parse(readFile(file));
      } catch {
        throw new UsageError(`--elements: ${file} is not readable JSON`);
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new UsageError('--elements takes a JSON object {"TEAM_ID": "element"}');
      }
      for (const [id, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (!UUID.test(id) || typeof v !== "string") throw new UsageError(`--elements: bad entry for ${id}`);
        options.elements.set(id.toLowerCase(), element("--elements", v));
      }
    } else if (flag === "--name") {
      const [id, v] = pair(flag, value());
      options.names.set(id, v);
    } else if (flag === "--propose-out") {
      options.proposeOut = path.resolve(value());
    } else if (flag === "--team") {
      const v = value().trim().toLowerCase();
      if (!UUID.test(v)) throw new UsageError("--team takes a hackathon team id");
      options.only.add(v);
    } else throw new UsageError(`unknown argument: ${arg}`);
  }
  return options;
}

export type ImportState = "new" | "existing" | "archived" | "no_element" | "no_members" | "bad_name";

export interface ImportLine {
  teamId: string;
  state: ImportState;
  element: string | null;
  slot: number | null;
  added: number;
  skippedTeamed: number;
  overCap: number;
  /** Synced members who hold a staff role in Discord: staff, never imported as students. */
  skippedStaff: number;
  elementDiffers: boolean;
  staffElement: boolean;
}

/** The Discord ids among ids that hold a staff role in the edition's server. Throws when it cannot tell. */
export type StaffCheck = (discordIds: readonly string[]) => Promise<string[]>;

const STAFF_ROLE_KEYS = ["host", "helper", "mentor", "judge", "safety"] as const;
const DISCORD_API = "https://discord.com/api/v10";

/**
 * Reads each person's roles in the edition's server (the seeded settings:
 * guild id and the Host, Helper, Mentor, Judge and Safety role ids) with the
 * bot token, one GET guild member each. Someone not in the server holds no
 * role. Any other failure stops the import: an unchecked person is never put
 * on a team as a student.
 */
export async function discordStaffCheck(client: DbClient, edition: string, deps: Pick<Deps, "env" | "fetch">): Promise<StaffCheck> {
  const { rows } = await client.query("SELECT guild_id, role_ids FROM public.elemental_settings WHERE edition = $1", [edition]);
  if (!rows.length) throw new StopError(`No server is seeded for ${edition}. Run scripts/elemental/seed.ts first.`);
  const guildId = String(rows[0].guild_id);
  const roleIds = (rows[0].role_ids ?? {}) as Record<string, unknown>;
  const staffRoles = new Set(STAFF_ROLE_KEYS.map((k) => roleIds[k]).filter((v): v is string => typeof v === "string" && /^\d{17,20}$/.test(v)));
  if (!staffRoles.size) throw new StopError(`The ${edition} server has no staff role ids in its settings. Run scripts/elemental/seed.ts first.`);
  const token = deps.env.DISCORD_BOT_TOKEN?.trim() || deps.env.ELEMENTAL_BOT_TOKEN?.trim();
  if (!token) {
    throw new StopError(
      "Set DISCORD_BOT_TOKEN (run with: pnpm exec dotenv -e .env.local -- tsx scripts/elemental/import-teams.ts ...): " +
        "the import reads each member's Discord roles so staff are never imported as students.",
    );
  }
  const get = deps.fetch ?? fetch;
  const cache = new Map<string, boolean>();
  async function isStaff(id: string): Promise<boolean> {
    const known = cache.get(id);
    if (known !== undefined) return known;
    const res = await get(`${DISCORD_API}/guilds/${guildId}/members/${id}`, { headers: { Authorization: `Bot ${token}` } });
    let staff = false;
    if (res.status === 404) staff = false;
    else if (res.ok) {
      const member = (await res.json()) as { roles?: unknown };
      staff = Array.isArray(member.roles) && member.roles.some((r) => typeof r === "string" && staffRoles.has(r));
    } else throw new StopError(`Could not read Discord roles (HTTP ${res.status}); nothing was imported. Check the bot token and try again.`);
    cache.set(id, staff);
    return staff;
  }
  return async (ids) => {
    const out: string[] = [];
    for (const id of ids) if (await isStaff(id)) out.push(id);
    return out;
  };
}

/** The synced, paid, non-staff-flagged members of one hackathon team: the people the import may put on it. */
async function candidates(client: DbClient, edition: string, hackathonTeamId: string): Promise<string[]> {
  const { rows } = await client.query(
    `SELECT m.discord_user_id
     FROM public.elemental_members m
     JOIN public.hackathon_event_registration_members rm ON rm.id = m.registration_member_id
     JOIN public.hackathon_event_registrations reg ON reg.id = rm.registration_id
     WHERE reg.team_id = $1::uuid AND reg.status = 'paid' AND m.edition = $2
       AND m.discord_user_id IS NOT NULL AND NOT m.is_staff`,
    [hackathonTeamId, edition],
  );
  return rows.map((r) => String(r.discord_user_id));
}

/** Mirrors every team of the edition's event with at least one paid, linked sign-up. Caller owns the transaction. */
export async function importAll(client: DbClient, options: Options, staffCheck: StaffCheck): Promise<ImportLine[]> {
  const { rows: editions } = await client.query("SELECT kind, event_slug FROM public.elemental_editions WHERE key = $1", [options.edition]);
  if (!editions.length) throw new StopError(`Unknown edition ${options.edition}. Run scripts/elemental/seed.ts first.`);
  if (editions[0].kind !== "event") throw new StopError(`Refused: ${options.edition} is a rehearsal edition; it has no hackathon teams.`);
  const slug = String(editions[0].event_slug);

  const { rows: teams } = await client.query(
    `SELECT t.id::text AS id, t.element
     FROM public.hackathon_event_teams t
     WHERE t.event_slug = $1
       AND EXISTS (SELECT 1 FROM public.hackathon_event_registrations r
                   WHERE r.team_id = t.id AND r.status = 'paid' AND r.discord_user_id IS NOT NULL)
     ORDER BY t.created_at, t.id`,
    [slug],
  );
  const known = new Set(teams.map((t) => String(t.id)));
  for (const id of [...options.elements.keys(), ...options.names.keys(), ...options.only]) {
    if (!known.has(id)) throw new StopError(`Hackathon team ${id} is not a team of ${options.edition} with a paid, linked sign-up.`);
  }

  const lines: ImportLine[] = [];
  for (const team of teams) {
    const id = String(team.id);
    if (options.only.size && !options.only.has(id)) continue;
    const staff = options.elements.get(id) ?? null;
    if (staff) {
      await client.query("SELECT public.elemental_set_team_element($1::uuid, $2, 'staff')", [id, staff]);
    }
    const chosen = staff ?? (typeof team.element === "string" && isElementKey(team.element) ? team.element : null);
    // Slots in the element's own sector first; the function skips taken ones.
    const slots = chosen ? candidateSlots(chosen) : null;
    // Staff (a Host, Helper, Mentor, Judge or Safety role in Discord) are never put on a team, flag or not.
    const staffIds = await staffCheck(await candidates(client, options.edition, id));
    const { rows } = await client.query(
      "SELECT public.elemental_import_hackathon_team($1, $2::uuid, NULL, $3, $4::integer[], $5::text[]) AS result",
      [options.edition, id, options.names.get(id) ?? null, slots, staffIds],
    );
    const r = (rows[0]?.result ?? {}) as Record<string, unknown>;
    lines.push({
      teamId: id,
      state: r.state as ImportState,
      element: (r.element as string | null) ?? null,
      slot: typeof r.slot === "number" ? r.slot : null,
      added: Number(r.added ?? 0),
      skippedTeamed: Number(r.skipped_teamed ?? 0),
      overCap: Number(r.over_cap ?? 0),
      skippedStaff: Number(r.skipped_staff ?? 0),
      elementDiffers: Boolean(r.element_differs),
      staffElement: Boolean(staff),
    });
  }
  return lines;
}

export type ElementCounts = Record<ElementKey, number>;

/**
 * A balanced element for each team with none (founder decision 2026-11-30):
 * in order, each goes to the element with the fewest teams so far, counting
 * the live island teams (counts) and the proposals before it; ties go to the
 * fixed order (water, earth, air, fire, aether). Pure.
 */
export function proposeElements(counts: Partial<ElementCounts>, teamIds: readonly string[]): Map<string, ElementKey> {
  const tally = Object.fromEntries(ELEMENT_KEYS.map((e) => [e, counts[e] ?? 0])) as ElementCounts;
  const out = new Map<string, ElementKey>();
  for (const id of teamIds) {
    const pick = ELEMENT_KEYS.reduce((best, e) => (tally[e] < tally[best] ? e : best), ELEMENT_KEYS[0]);
    tally[pick] += 1;
    out.set(id, pick);
  }
  return out;
}

/** Live island teams of the edition per element (inside the caller's transaction, so a dry run's imports count). */
async function liveCounts(client: DbClient, edition: string): Promise<ElementCounts> {
  const { rows } = await client.query(
    `SELECT element, count(*)::int AS n FROM public.elemental_teams
     WHERE edition = $1 AND status IN ('channel_pending', 'active') GROUP BY element`,
    [edition],
  );
  const counts = Object.fromEntries(ELEMENT_KEYS.map((e) => [e, 0])) as ElementCounts;
  for (const r of rows) if (isElementKey(r.element)) counts[r.element] = Number(r.n);
  return counts;
}

const STATE_TEXT: Record<ImportState, string> = {
  new: "on the island",
  existing: "already on the island",
  archived: "archived by staff, left alone",
  no_element: "NO ELEMENT: the team has not picked; assign one with --element",
  no_members: "no synced member yet",
  bad_name: "NAME REFUSED by the island (3 to 60 characters, no contacts): give one with --name",
};

export function formatLine(l: ImportLine): string {
  const where = l.slot ? ` slot ${String(l.slot).padStart(2, "0")}` : "";
  const el = l.element ? ` ${l.element}${l.staffElement ? " (staff)" : ""}` : "";
  const counts = [
    l.added ? `+${l.added} members` : "",
    l.skippedTeamed ? `${l.skippedTeamed} already on another team` : "",
    l.overCap ? `${l.overCap} over the 5-person cap` : "",
    l.skippedStaff ? `${l.skippedStaff} hold a staff role in Discord, so not on the team` : "",
    l.elementDiffers
      ? `the team's element on the web is now different; the island keeps ${l.element}. If staff agree, /el team-set-element slot:${l.slot} moves it`
      : "",
  ].filter(Boolean);
  return `  ${l.teamId}:${el}${where} ${STATE_TEXT[l.state] ?? l.state}${counts.length ? `; ${counts.join("; ")}` : ""}`;
}

/** Runs the script. Returns the exit code: 0 ok, 1 refused or failed, 2 usage. */
export async function run(
  argv: string[],
  deps: Deps,
  readFile?: (file: string) => string,
  writeFile: (file: string, text: string) => void = (f, t) => fs.writeFileSync(f, t, { mode: 0o600 }),
): Promise<number> {
  let options: Options;
  let admin: ReturnType<typeof readAdmin>;
  try {
    options = parseArgs(argv, readFile);
    if (options.help) {
      deps.out(USAGE);
      return 0;
    }
    admin = readAdmin(deps.env, "elemental-import-teams");
  } catch (error) {
    if (error instanceof UsageError) return usageFailure(deps, error, USAGE);
    throw error;
  }

  let client: DbClient;
  try {
    client = await deps.connect(admin.config);
  } catch (error) {
    deps.err(`Could not connect as the admin user (${describeError(error, admin.secrets)})`);
    return 1;
  }

  let lines: ImportLine[];
  let counts: ElementCounts | null = null;
  let open = false;
  try {
    await client.query("BEGIN");
    open = true;
    lines = await importAll(client, options, await discordStaffCheck(client, options.edition, deps));
    if (lines.some((l) => l.state === "no_element")) counts = await liveCounts(client, options.edition);
    await client.query(options.dryRun ? "ROLLBACK" : "COMMIT");
    open = false;
  } catch (error) {
    if (open) await client.query("ROLLBACK").catch(() => undefined);
    const code = elCode(error);
    deps.err(
      error instanceof StopError
        ? error.message
        : code === "island_full"
          ? "Refused: the island is full (team_cap live teams). Raise team_cap in seed.json or archive teams."
          : `Database call failed (${describeError(error, admin.secrets)})`,
    );
    deps.err("Nothing was imported.");
    return 1;
  } finally {
    await client.end().catch(() => undefined);
  }

  const count = (s: ImportState) => lines.filter((l) => l.state === s).length;
  deps.out(
    `${options.dryRun ? "Dry run (rolled back): would import" : "Imported"} ${lines.length} hackathon teams of ${options.edition}: ` +
      `${count("new")} new, ${count("existing")} already there, ${count("no_element")} without an element, ` +
      `${count("no_members")} without a synced member, ${count("bad_name")} with a refused name.`,
  );
  for (const l of lines) deps.out(formatLine(l));

  const unassigned = lines.filter((l) => l.state === "no_element").map((l) => l.teamId);
  if (counts && unassigned.length) {
    const proposal = proposeElements(counts, unassigned);
    const after = { ...counts };
    for (const e of proposal.values()) after[e] += 1;
    const show = (c: ElementCounts) => ELEMENT_KEYS.map((e) => `${e} ${c[e]}`).join(", ");
    deps.out("");
    deps.out(`${unassigned.length} team(s) have no element. Balanced proposal (live island teams: ${show(counts)} -> ${show(after)}):`);
    for (const [id, e] of proposal) deps.out(`  ${id}: propose ${e}`);
    if (options.dryRun) {
      writeFile(options.proposeOut, `${JSON.stringify(Object.fromEntries(proposal), null, 2)}\n`);
      deps.out(`Wrote it to ${options.proposeOut}. Review or edit it, then apply it with:`);
      deps.out(`  pnpm exec tsx scripts/elemental/import-teams.ts --elements ${path.relative(process.cwd(), options.proposeOut) || options.proposeOut}`);
    } else {
      deps.out("Run with --dry-run to write this as an --elements file.");
    }
  }
  return 0;
}

if (require.main === module) runMain((argv, deps) => run(argv, deps));
