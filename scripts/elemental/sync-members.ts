/**
 * Backfills Elemental island members from main's sign-ups: every PAID
 * registration of the event whose Discord is linked on its paid page
 * (hackathon_event_registrations.discord_user_id) becomes a member through
 * elemental_sync_member_from_registration, with no /join code. The web does
 * the same right after each Discord link; this catches everyone who linked
 * before the migration was applied, or whose sync failed. Safe to run again:
 * a member already synced comes back as 'existing'.
 *
 * It also revokes: a sign-up that has an island member but is no longer paid
 * (cancelled, refunded, reopened) loses its seat (state 'revoked'), and its
 * team channel drops it on the bot's next sweep. Staff then take the Paid
 * role off that Discord account (the registration id is printed).
 *
 *   read -rs ELEMENTAL_ADMIN_DATABASE_URL && export ELEMENTAL_ADMIN_DATABASE_URL
 *   pnpm exec tsx scripts/elemental/sync-members.ts --dry-run   # counts only, writes nothing
 *   pnpm exec tsx scripts/elemental/sync-members.ts
 *
 * Prints counts by state, and only the registration ids staff must look at
 * (conflict, staff). No names, contacts or Discord ids are read or printed.
 * The admin URL is never printed.
 */
import {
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

export const USAGE = `usage: pnpm exec tsx scripts/elemental/sync-members.ts [--edition KEY] [--dry-run]

  (no flag)      make every paid, Discord-linked registration of ${EVENT_EDITION} an island member
  --edition KEY  another event edition
  --dry-run      run it in a transaction, print the counts, roll back

environment (never printed):
  ELEMENTAL_ADMIN_DATABASE_URL  admin Postgres URL (the postgres user)`;

export interface Options {
  edition: string;
  dryRun: boolean;
  help: boolean;
}

export function parseArgs(argv: string[]): Options {
  const options: Options = { edition: EVENT_EDITION, dryRun: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const [flag, inline] = arg.startsWith("--") && arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, undefined];
    if (flag === "--dry-run") options.dryRun = true;
    else if (flag === "--help" || flag === "-h") options.help = true;
    else if (flag === "--edition") {
      const v = inline ?? argv[++i];
      if (!v || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(v)) throw new UsageError("--edition takes an edition key such as elemental-2026");
      options.edition = v;
    } else throw new UsageError(`unknown argument: ${arg}`);
  }
  return options;
}

export type SyncState =
  | "new"
  | "existing"
  | "linked"
  | "relinked"
  | "not_found"
  | "no_edition"
  | "not_paid"
  | "no_discord"
  | "no_member_row"
  | "staff"
  | "conflict"
  | "revoked";

export interface SyncSummary {
  states: Partial<Record<SyncState, number>>;
  joinedTeam: number;
  /** Registration ids staff must look at (conflict, staff, or revoked: take the Paid role off in Discord). */
  attention: { registrationId: string; state: SyncState }[];
  /** Paid sign-ups with no Discord linked (email-code sign-in, or not linked yet). */
  paidWithoutDiscord: number;
}

/** Syncs every paid, linked registration of the edition's event. Caller owns the transaction. */
export async function syncAll(client: DbClient, edition: string): Promise<SyncSummary> {
  const { rows: editions } = await client.query(
    "SELECT kind, event_slug FROM public.elemental_editions WHERE key = $1",
    [edition],
  );
  if (!editions.length) throw new StopError(`Unknown edition ${edition}. Run scripts/elemental/seed.ts first.`);
  if (editions[0].kind !== "event") throw new StopError(`Refused: ${edition} is a rehearsal edition; it has no sign-ups.`);
  const slug = String(editions[0].event_slug);

  // Every paid sign-up, and every other one that still holds an island seat (to revoke it).
  const { rows } = await client.query(
    `SELECT r.id::text AS id, (r.discord_user_id IS NOT NULL) AS linked, (r.status = 'paid') AS paid
     FROM public.hackathon_event_registrations r
     WHERE r.event_slug = $1
       AND (r.status = 'paid' OR EXISTS (
         SELECT 1 FROM public.hackathon_event_registration_members rm
         JOIN public.elemental_members em ON em.registration_member_id = rm.id
         WHERE rm.registration_id = r.id AND em.edition = $2 AND NOT em.is_staff))
     ORDER BY r.created_at, r.id`,
    [slug, edition],
  );
  const summary: SyncSummary = { states: {}, joinedTeam: 0, attention: [], paidWithoutDiscord: 0 };
  for (const row of rows) {
    if (row.paid !== false && !row.linked) {
      summary.paidWithoutDiscord += 1;
      continue;
    }
    const { rows: out } = await client.query(
      "SELECT public.elemental_sync_member_from_registration($1::uuid) AS result",
      [row.id],
    );
    const result = (out[0]?.result ?? {}) as { state?: SyncState; joined_team?: boolean };
    const state = result.state ?? "not_found";
    summary.states[state] = (summary.states[state] ?? 0) + 1;
    if (result.joined_team) summary.joinedTeam += 1;
    if (state === "conflict" || state === "staff" || state === "revoked") summary.attention.push({ registrationId: String(row.id), state });
  }
  return summary;
}

/** Runs the script. Returns the exit code: 0 ok, 1 refused or failed, 2 usage. */
export async function run(argv: string[], deps: Deps): Promise<number> {
  let options: Options;
  let admin: ReturnType<typeof readAdmin>;
  try {
    options = parseArgs(argv);
    if (options.help) {
      deps.out(USAGE);
      return 0;
    }
    admin = readAdmin(deps.env, "elemental-sync-members");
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

  let summary: SyncSummary;
  let open = false;
  try {
    await client.query("BEGIN");
    open = true;
    summary = await syncAll(client, options.edition);
    await client.query(options.dryRun ? "ROLLBACK" : "COMMIT");
    open = false;
  } catch (error) {
    if (open) await client.query("ROLLBACK").catch(() => undefined);
    const code = elCode(error);
    deps.err(
      error instanceof StopError
        ? error.message
        : code === "unknown_edition"
          ? `Unknown edition ${options.edition}. Run scripts/elemental/seed.ts first.`
          : `Database call failed (${describeError(error, admin.secrets)})`,
    );
    deps.err("Nothing was synced.");
    return 1;
  } finally {
    await client.end().catch(() => undefined);
  }

  const n = (s: SyncState) => summary.states[s] ?? 0;
  const prefix = options.dryRun ? "Dry run (rolled back): would sync" : "Synced";
  deps.out(
    `${prefix} ${options.edition}: ${n("new")} new, ${n("existing")} already members, ${n("linked")} linked to a staff-made row, ` +
      `${n("relinked")} moved to a newly linked Discord account; ${summary.joinedTeam} put on their team's island mirror; ` +
      `${n("revoked")} no longer paid and taken off the island.`,
  );
  deps.out(`  ${summary.paidWithoutDiscord} paid sign-ups have no Discord linked yet (email sign-in, or not linked).`);
  for (const a of summary.attention) {
    deps.err(
      a.state === "revoked"
        ? `  registration ${a.registrationId}: revoked (no longer paid); take the Paid role off that Discord account`
        : `  registration ${a.registrationId}: ${a.state}; sort it out with /el whois and /el link`,
    );
  }
  return 0;
}

if (require.main === module) runMain((argv, deps) => run(argv, deps));
