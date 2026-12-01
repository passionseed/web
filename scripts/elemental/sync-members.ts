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
 * team channel drops it on the bot's next sweep. Then, after the sync is
 * committed, it takes the Paid role off each Discord account whose sign-up
 * is no longer paid (elemental_paid_role_removals_due: linked on a paid page,
 * no other paid sign-up, not staff) with the bot token, and records each one
 * (elemental_record_paid_role_removed), so it is done once and a failed
 * removal is tried again on the next run. Someone already gone from the
 * server counts as done. Without a token nothing is removed and it says so.
 *
 *   read -rs ELEMENTAL_ADMIN_DATABASE_URL && export ELEMENTAL_ADMIN_DATABASE_URL
 *   pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts --dry-run   # counts only, writes nothing
 *   pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts
 *
 * Prints counts by state, and only the registration ids staff must look at
 * (conflict, staff, a Paid role it could not take off). No names, contacts or
 * Discord ids are read or printed. The admin URL and the token are never
 * printed.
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
  ELEMENTAL_ADMIN_DATABASE_URL  admin Postgres URL (the postgres user)
  DISCORD_SHIFT_BOT_TOKEN or DISCORD_BOT_TOKEN   the bot (takes the Paid role off sign-ups no longer paid)`;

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
  /** Registration ids staff must look at (conflict, staff), and those revoked (the Paid role comes off after the sync). */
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

// ---------------------------------------------------------------------------
// The Paid role on sign-ups that are no longer paid
// ---------------------------------------------------------------------------

export interface PaidRoleRemoval {
  registrationId: string;
  discordUserId: string;
}

/** Accounts that still need the Paid role taken off (SQL decides who; ids only). */
export async function paidRoleRemovalsDue(client: DbClient, edition: string): Promise<PaidRoleRemoval[]> {
  const { rows } = await client.query(
    "SELECT registration_id::text AS registration_id, discord_user_id FROM public.elemental_paid_role_removals_due($1)",
    [edition],
  );
  return rows.map((r) => ({ registrationId: String(r.registration_id), discordUserId: String(r.discord_user_id) }));
}

const DISCORD_API = "https://discord.com/api/v10";
/** Discord's "Unknown Member": not in the server, so holds no role. */
const UNKNOWN_MEMBER = 10007;
const PAID_ROLE_REASON = "Elemental: sign-up no longer paid (scripts/elemental/sync-members.ts)";

/** Takes the role off one account: "removed", or "not_in_server". Throws an Error naming the HTTP status on anything else. */
export type RemovePaidRole = (discordUserId: string) => Promise<"removed" | "not_in_server">;

/**
 * The bot's DELETE guild member role for the edition's server and Paid role
 * (the seeded settings), or null when no token is set. 429s wait and retry.
 */
export async function discordPaidRoleRemover(client: DbClient, edition: string, deps: Pick<Deps, "env" | "fetch">): Promise<RemovePaidRole | null> {
  const token = deps.env.DISCORD_SHIFT_BOT_TOKEN?.trim() || deps.env.DISCORD_BOT_TOKEN?.trim();
  if (!token) return null;
  const { rows } = await client.query("SELECT guild_id, role_ids ->> 'paid' AS paid FROM public.elemental_settings WHERE edition = $1", [edition]);
  const guildId = rows[0] ? String(rows[0].guild_id) : "";
  const paid = rows[0]?.paid ? String(rows[0].paid) : "";
  if (!/^\d{17,20}$/.test(guildId) || !/^\d{17,20}$/.test(paid)) {
    throw new StopError(`The ${edition} server or its Paid role is not in the seeded settings. Run scripts/elemental/seed.ts first.`);
  }
  const call = deps.fetch ?? fetch;
  return async (discordUserId) => {
    for (let attempt = 1; ; attempt++) {
      const res = await call(`${DISCORD_API}/guilds/${guildId}/members/${discordUserId}/roles/${paid}`, {
        method: "DELETE",
        headers: { Authorization: `Bot ${token}`, "X-Audit-Log-Reason": encodeURIComponent(PAID_ROLE_REASON) },
      });
      if (res.status === 204 || res.ok) return "removed";
      if (res.status === 429 && attempt < 4) {
        const body = (await res.json().catch(() => ({}))) as { retry_after?: number };
        await new Promise((r) => setTimeout(r, Math.min(Math.max(Number(body.retry_after) || 1, 0.1), 10) * 1000));
        continue;
      }
      if (res.status === 404) {
        const body = (await res.json().catch(() => ({}))) as { code?: number };
        if (body.code === UNKNOWN_MEMBER) return "not_in_server";
      }
      throw new Error(`Discord ${res.status}`);
    }
  };
}

export interface PaidRoleSummary {
  removed: number;
  notInServer: number;
  /** Still to do: removal failed (registration id and why), or no token (all of them). */
  failed: { registrationId: string; why: string }[];
  noToken: number;
}

/** Takes the role off and records each one. Run after the sync is committed: a removal is never rolled back. */
export async function removePaidRoles(client: DbClient, edition: string, due: PaidRoleRemoval[], remove: RemovePaidRole | null): Promise<PaidRoleSummary> {
  const summary: PaidRoleSummary = { removed: 0, notInServer: 0, failed: [], noToken: 0 };
  if (!remove) {
    summary.noToken = due.length;
    return summary;
  }
  for (const d of due) {
    let outcome: "removed" | "not_in_server";
    try {
      outcome = await remove(d.discordUserId);
    } catch (error) {
      summary.failed.push({ registrationId: d.registrationId, why: error instanceof Error ? error.message : "error" });
      continue;
    }
    await client.query("SELECT public.elemental_record_paid_role_removed($1, $2::uuid, $3)", [edition, d.registrationId, d.discordUserId]);
    if (outcome === "removed") summary.removed += 1;
    else summary.notInServer += 1;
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
  let due: PaidRoleRemoval[] = [];
  let paidRoles: PaidRoleSummary | null = null;
  let paidRoleStop: string | null = null;
  let open = false;
  try {
    await client.query("BEGIN");
    open = true;
    summary = await syncAll(client, options.edition);
    // Read inside the transaction, so a dry run counts what the sync would revoke.
    due = await paidRoleRemovalsDue(client, options.edition);
    await client.query(options.dryRun ? "ROLLBACK" : "COMMIT");
    open = false;
  } catch (error) {
    if (open) await client.query("ROLLBACK").catch(() => undefined);
    await client.end().catch(() => undefined);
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
  }
  // Discord only after the commit, one account at a time, each recorded as it goes.
  try {
    if (!options.dryRun && due.length) {
      paidRoles = await removePaidRoles(client, options.edition, due, await discordPaidRoleRemover(client, options.edition, deps));
    }
  } catch (error) {
    paidRoleStop = error instanceof StopError ? error.message : `Database call failed (${describeError(error, admin.secrets)})`;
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
        ? `  registration ${a.registrationId}: revoked (no longer paid); its Paid role comes off below`
        : `  registration ${a.registrationId}: ${a.state}; sort it out with /el whois and /el link`,
    );
  }

  if (options.dryRun) {
    deps.out(`  Paid role: ${due.length} Discord account(s) whose sign-up is no longer paid would lose it.`);
    return 0;
  }
  if (paidRoleStop) {
    deps.err(`  The sync is saved, but the Paid role step stopped: ${paidRoleStop} The next run tries again.`);
    return 1;
  }
  if (!paidRoles) {
    deps.out("  Paid role: nobody left to take it off.");
    return 0;
  }
  deps.out(
    `  Paid role: taken off ${paidRoles.removed} Discord account(s) whose sign-up is no longer paid; ` +
      `${paidRoles.notInServer} already gone from the server.`,
  );
  if (paidRoles.noToken) {
    deps.err(
      `  ${paidRoles.noToken} account(s) whose sign-up is no longer paid may still hold the Paid role, and nothing was taken off: ` +
        "no bot token. Run it again with the web's env: pnpm exec dotenv -e .env.local -- tsx scripts/elemental/sync-members.ts",
    );
    return 1;
  }
  for (const f of paidRoles.failed) {
    deps.err(`  registration ${f.registrationId}: Paid role not taken off (${f.why}); the next run tries again`);
  }
  return paidRoles.failed.length ? 1 : 0;
}

if (require.main === module) runMain((argv, deps) => run(argv, deps));
