/**
 * Elemental hackathon module configuration, read once at startup by
 * bot/src/env.ts when BOT_MODULES contains "elemental".
 *
 * There is no edition variable: each guild's elemental_settings row names the
 * edition (the real guild is always 'elemental-2026', the rehearsal guild
 * 'elemental-dryrun'), so a dry-run can never write into the real event.
 */

export interface ElementalEnv {
  /** Every guild the module answers in: the real hackathon guild and the rehearsal guild. */
  guildIds: string[];
  /**
   * Postgres URL for the least-privilege elemental_bot login, through the
   * Supavisor pooler. It may execute elemental_bot_* functions and nothing else.
   */
  databaseUrl: string;
  /** Optional web card endpoint (E24); the pixel card is the fallback. */
  cardUrl: string | null;
  /** Sent as a header to cardUrl; required when cardUrl is set. */
  cardSecret: string | null;
  /**
   * Optional: the web's owner Q&A feed (/api/hackathon/elemental/owner-qa/feed).
   * Without it the bot posts no owner Q&A (features/ownerqa.ts). Absent, not
   * null, when unset.
   */
  qaUrl?: string;
  /** Sent as x-elemental-qa-secret to qaUrl; the web's ELEMENTAL_QA_SECRET. Required with qaUrl. */
  qaSecret?: string;
  /**
   * Each team's private board (teamBoard.ts). On unless ELEMENTAL_TEAM_BOARDS=off:
   * the release lead's switch if boards misbehave during the event (teams then
   * use /canvas link on the element boards, as before). Absent when on.
   */
  teamBoards?: false;
  /**
   * The team notes link in the staff DM (features/vcboard.ts). Off unless
   * ELEMENTAL_TEAM_NOTES_LIVE=1, so no DM links the web's team notes page
   * before it is live (Big, 2026-12-06). Absent when off.
   */
  teamNotesLive?: true;
  /**
   * The web team sync (webTeamSync.ts): every 30 minutes until web team
   * changes close, the bot mirrors web team joins, leaves and renames onto the
   * island. On unless ELEMENTAL_WEB_SYNC=off. Absent when on.
   */
  webTeamSync?: false;
  /**
   * The database watchdog (dbWatch.ts): once a minute the bot reads the
   * database's numbers and posts to the staff channel when it nears its
   * limits. On unless ELEMENTAL_DB_WATCH=off. Absent when on.
   */
  dbWatch?: false;
  /**
   * The daily usage report (usageReport.ts): at 22:00 Bangkok time the bot
   * posts a chart of the day's board saves to the staff channel. On unless
   * ELEMENTAL_USAGE_REPORT=off. Absent when on.
   */
  usageReport?: false;
  /**
   * The board evidence sync (evidenceSync.ts): every 10 minutes and right
   * before the nightly card, the bot reads each team's board and stores which
   * evidence columns are filled, which is the island's tree stage. On unless
   * ELEMENTAL_EVIDENCE_SYNC=off. Absent when on.
   */
  evidenceSync?: false;
  /**
   * The last Bangkok day the usage report posts ("YYYY-MM-DD"), from
   * ELEMENTAL_USAGE_REPORT_UNTIL. Absent when unset or malformed: the report
   * then runs to the last day of the event's schedule, else to Demo Day.
   */
  usageReportUntil?: string;
  /**
   * The interview button (📝 บันทึกการคุย) under each team board's pin
   * (features/interview.ts): the servers it is on in, by id. From
   * ELEMENTAL_INTERVIEW_BUTTON (parseInterviewButton): edition keys from
   * ELEMENTAL_GUILD_IDS (e.g. "elemental-dryrun"), "on" for every server,
   * unset, empty or "off" for none. It needs elemental_bot_interview_add in
   * the database first. Absent when off everywhere.
   */
  interviewButton?: string[];
  /**
   * The owner Q&A student reminder (features/ownerqa.ts): the servers where
   * the Meet link goes out 5 minutes before each session, with the speaker's
   * poster, instead of the plain 10-minute link post. From
   * ELEMENTAL_QA_STUDENT_REMINDER, read like ELEMENTAL_INTERVIEW_BUTTON
   * (edition keys, "on", or unset/"off" for none). The Q&A posts still only
   * go to the event server and need ELEMENTAL_QA_URL and ELEMENTAL_QA_SECRET.
   * Absent when off everywhere: today's 10-minute post, unchanged.
   */
  qaStudentReminder?: string[];
  /**
   * The learning channel (features/learn.ts): the servers it posts in, by id.
   * From ELEMENTAL_LEARN_CHANNEL (parseLearnChannel): edition keys from
   * ELEMENTAL_GUILD_IDS, "on" for every server, unset, empty or "off" for
   * none. Absent when off everywhere.
   */
  learnChannel?: string[];
  /**
   * The web's speaker sessions feed (/api/hackathon/elemental/sessions/feed):
   * ELEMENTAL_LEARN_URL, else derived from ELEMENTAL_QA_URL's site. Sent the
   * same ELEMENTAL_QA_SECRET. Absent when neither is set.
   */
  learnUrl?: string;
  /**
   * The news digest (HAC-120, features/schedule.ts and bell.ts): the servers
   * where the nightly card becomes ONE digest post (where teams stand, the new
   * first testers, one next step) and the per-team bell stops posting in news.
   * From ELEMENTAL_NEWS_DIGEST (parseGuildSwitch), the same values as
   * ELEMENTAL_INTERVIEW_BUTTON. Absent when off everywhere: today's posts.
   */
  newsDigest?: string[];
}

/**
 * Where elemental runs (founder decision 2026-11-30): inside the existing bot
 * process, with the same Discord application and token as the SHIFT modules
 * (BOT_MODULES=shift-voice,shift-quests,elemental). That bot already serves
 * the Elemental guild: the web's Connect Discord (lib/hackathon/elemental/
 * discordJoin.ts) adds students there with it. BOT_MODULES=elemental alone
 * still works, for a rehearsal on another machine.
 *
 * Sharing the process, elemental must never cost SHIFT anything:
 * - a bad ELEMENTAL_* value turns elemental off and logs; the rest start
 *   (bot/src/env.ts loadElementalShared)
 * - its guilds may not include a SHIFT or ProjectSeed guild, so its commands
 *   are never registered there (assertSeparateGuilds)
 * - its heartbeat writes its own health file, never the container's
 *   (bot/src/index.ts, heartbeat.ts ELEMENTAL_SHARED_HEALTH_FILE)
 * - its handlers ignore every other guild and catch their own errors.
 */

const SNOWFLAKE = /^\d{17,20}$/;
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

type Source = Record<string, string | undefined>;

function optional(source: Source, name: string): string | undefined {
  return source[name]?.trim() || undefined;
}

function required(source: Source, name: string): string {
  const value = optional(source, name);
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

/**
 * Throws when ELEMENTAL_GUILD_IDS names a guild another module serves
 * (DISCORD_SHIFT_GUILD_ID, DISCORD_GUILD_ID): elemental's commands, posts and
 * channel sweeps must never reach the SHIFT or ProjectSeed server.
 */
export function assertSeparateGuilds(guildIds: readonly string[], source: Source = process.env): void {
  for (const name of ["DISCORD_SHIFT_GUILD_ID", "DISCORD_GUILD_ID"]) {
    const other = optional(source, name);
    if (other && guildIds.includes(other)) {
      throw new Error(`ELEMENTAL_GUILD_IDS includes ${name}: elemental only ever serves its own servers`);
    }
  }
}

/**
 * The guilds other modules serve (DISCORD_SHIFT_GUILD_ID, DISCORD_GUILD_ID),
 * read where elemental is about to do something destructive, so it refuses
 * there even if a setting or a stored id pointed at one.
 */
export function otherModuleGuildIds(source: Source = process.env): string[] {
  return ["DISCORD_SHIFT_GUILD_ID", "DISCORD_GUILD_ID"].map((name) => optional(source, name)).filter((id): id is string => Boolean(id));
}

/** The token when elemental runs alone (a rehearsal): ELEMENTAL_BOT_TOKEN, else the shared one. */
export function elementalToken(source: Source = process.env): string {
  const token = optional(source, "ELEMENTAL_BOT_TOKEN") ?? optional(source, "DISCORD_BOT_TOKEN");
  if (!token) {
    throw new Error("Missing required environment variable: ELEMENTAL_BOT_TOKEN or DISCORD_BOT_TOKEN");
  }
  return token;
}

/** One ELEMENTAL_GUILD_IDS entry: a server id, and the edition it is bound to when written as edition:ID. */
export interface GuildEntry {
  id: string;
  edition: string | null;
}

const EDITION_LABEL = /^[a-z0-9][a-z0-9-]{0,39}$/;

/**
 * ELEMENTAL_GUILD_IDS, entry by entry. Each entry is a server id, or the id
 * bound to its edition: "elemental-2026:<real id>,elemental-dryrun:<rehearsal id>".
 * scripts/elemental/setup-guild.ts takes only bound entries, so the rehearsal
 * setup can never be pointed at the real server. The bot itself reads each
 * server's edition from its elemental_settings row and only needs the ids.
 */
export function parseGuildEntries(raw: string): GuildEntry[] {
  const entries: GuildEntry[] = [];
  for (const part of raw.split(",").map((p) => p.trim()).filter(Boolean)) {
    const colon = part.indexOf(":");
    const edition = colon >= 0 ? part.slice(0, colon).trim() : null;
    const id = (colon >= 0 ? part.slice(colon + 1) : part).trim();
    if (!SNOWFLAKE.test(id) || (edition !== null && !EDITION_LABEL.test(edition))) {
      throw new Error("ELEMENTAL_GUILD_IDS must be Discord IDs (17 to 20 digits), comma-separated, each one ID or edition:ID");
    }
    entries.push({ id, edition });
  }
  if (entries.length === 0) throw new Error("ELEMENTAL_GUILD_IDS is empty");
  const editionOf = new Map<string, string>();
  for (const e of entries) {
    if (!e.edition) continue;
    const seen = editionOf.get(e.id);
    if (seen && seen !== e.edition) throw new Error("ELEMENTAL_GUILD_IDS binds one server to two editions");
    editionOf.set(e.id, e.edition);
  }
  return entries;
}

export function parseGuildIds(raw: string): string[] {
  return [...new Set(parseGuildEntries(raw).map((e) => e.id))];
}

/**
 * The database URL must be a postgres URL for the elemental_bot login
 * ("elemental_bot" or the pooler's "elemental_bot.<project ref>"), so an
 * admin or service URL pasted by mistake fails at startup, not in production.
 * The URL itself is never echoed: it holds a password.
 */
export function checkDatabaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("ELEMENTAL_DATABASE_URL is not a valid URL");
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("ELEMENTAL_DATABASE_URL must be a postgresql:// URL");
  }
  const user = decodeURIComponent(url.username);
  if (user !== "elemental_bot" && !user.startsWith("elemental_bot.")) {
    throw new Error("ELEMENTAL_DATABASE_URL must log in as elemental_bot (the least-privilege role), never an admin role");
  }
  return raw;
}

function checkWebUrl(raw: string, name: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} is not a valid URL`);
  }
  const local = LOCAL_HOSTS.has(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    throw new Error(`${name} must be https (http only for localhost)`);
  }
  return url.toString();
}

/**
 * ELEMENTAL_QA_URL and ELEMENTAL_QA_SECRET, both or neither. A bad value
 * turns off only the owner Q&A posts (one log line, no value printed), never
 * the rest of elemental.
 */
export function parseQaFeedEnv(source: Source = process.env): { qaUrl?: string; qaSecret?: string } {
  const qaUrl = optional(source, "ELEMENTAL_QA_URL");
  const qaSecret = optional(source, "ELEMENTAL_QA_SECRET");
  if (!qaUrl && !qaSecret) return {};
  try {
    if (!qaUrl || !qaSecret) throw new Error("Set ELEMENTAL_QA_URL and ELEMENTAL_QA_SECRET together, or neither");
    return { qaUrl: checkWebUrl(qaUrl, "ELEMENTAL_QA_URL"), qaSecret };
  } catch (error) {
    console.error(`[elemental] owner Q&A posts are off: ${(error as Error).message}`);
    return {};
  }
}

export function parseElementalEnv(source: Source = process.env): ElementalEnv {
  const guildIds = parseGuildIds(required(source, "ELEMENTAL_GUILD_IDS"));
  assertSeparateGuilds(guildIds, source);
  const cardUrl = optional(source, "ELEMENTAL_CARD_URL");
  const cardSecret = optional(source, "ELEMENTAL_CARD_SECRET") ?? null;
  if (cardUrl && !cardSecret) {
    throw new Error("ELEMENTAL_CARD_URL is set without ELEMENTAL_CARD_SECRET; set both or neither");
  }
  const qa = parseQaFeedEnv(source);
  return {
    guildIds,
    databaseUrl: checkDatabaseUrl(required(source, "ELEMENTAL_DATABASE_URL")),
    cardUrl: cardUrl ? checkWebUrl(cardUrl, "ELEMENTAL_CARD_URL") : null,
    cardSecret,
    ...qa,
    // Absent (on) unless switched off.
    ...(optional(source, "ELEMENTAL_TEAM_BOARDS")?.toLowerCase() === "off" ? { teamBoards: false } : {}),
    // Absent (off) unless exactly 1.
    ...(optional(source, "ELEMENTAL_TEAM_NOTES_LIVE") === "1" ? { teamNotesLive: true as const } : {}),
    ...(optional(source, "ELEMENTAL_WEB_SYNC")?.toLowerCase() === "off" ? { webTeamSync: false } : {}),
    ...(optional(source, "ELEMENTAL_DB_WATCH")?.toLowerCase() === "off" ? { dbWatch: false } : {}),
    ...(optional(source, "ELEMENTAL_USAGE_REPORT")?.toLowerCase() === "off" ? { usageReport: false } : {}),
    ...(optional(source, "ELEMENTAL_EVIDENCE_SYNC")?.toLowerCase() === "off" ? { evidenceSync: false } : {}),
    ...parseUsageReportUntil(optional(source, "ELEMENTAL_USAGE_REPORT_UNTIL")),
    ...parseInterviewButton(optional(source, "ELEMENTAL_INTERVIEW_BUTTON"), required(source, "ELEMENTAL_GUILD_IDS")),
    ...parseQaStudentReminder(optional(source, "ELEMENTAL_QA_STUDENT_REMINDER"), required(source, "ELEMENTAL_GUILD_IDS")),
    ...parseLearnChannel(optional(source, "ELEMENTAL_LEARN_CHANNEL"), required(source, "ELEMENTAL_GUILD_IDS")),
    ...parseLearnUrl(optional(source, "ELEMENTAL_LEARN_URL"), qa.qaUrl),
    ...parseNewsDigest(optional(source, "ELEMENTAL_NEWS_DIGEST"), required(source, "ELEMENTAL_GUILD_IDS")),
  };
}

/** The web feed path the learning channel reads (app/api/hackathon/elemental/sessions/feed). */
export const LEARN_FEED_PATH = "/api/hackathon/elemental/sessions/feed";

/**
 * ELEMENTAL_LEARN_CHANNEL → the servers the learning channel posts in. Same
 * rules as ELEMENTAL_INTERVIEW_BUTTON: edition keys or guild ids, "on" for
 * every server, unset/empty/"off" for none.
 */
export function parseLearnChannel(raw: string | undefined, guildIdsRaw: string): { learnChannel?: string[] } {
  const value = (raw ?? "").trim().toLowerCase();
  if (!value || value === "off") return {};
  const entries = parseGuildEntries(guildIdsRaw);
  if (value === "on") return { learnChannel: [...new Set(entries.map((e) => e.id))] };
  const ids = new Set<string>();
  let unknown = 0;
  for (const key of value.split(",").map((k) => k.trim()).filter(Boolean)) {
    const hits = entries.filter((e) => e.edition === key || e.id === key);
    if (!hits.length) unknown += 1;
    for (const e of hits) ids.add(e.id);
  }
  if (unknown) console.error(`[elemental] ELEMENTAL_LEARN_CHANNEL: ${unknown} key(s) not in ELEMENTAL_GUILD_IDS, skipped`);
  return ids.size ? { learnChannel: [...ids] } : {};
}

/** ELEMENTAL_LEARN_URL, else the Q&A feed's site + LEARN_FEED_PATH. A bad value turns off only the learning channel. */
export function parseLearnUrl(raw: string | undefined, qaUrl: string | undefined): { learnUrl?: string } {
  try {
    if (raw) return { learnUrl: checkWebUrl(raw, "ELEMENTAL_LEARN_URL") };
    if (qaUrl) return { learnUrl: new URL(LEARN_FEED_PATH, qaUrl).toString() };
  } catch (error) {
    console.error(`[elemental] learn channel is off: ${(error as Error).message}`);
  }
  return {};
}

/**
 * ELEMENTAL_USAGE_REPORT_UNTIL → the report's last Bangkok day. A malformed
 * value is ignored with one log line and never turns elemental off.
 */
export function parseUsageReportUntil(raw: string | undefined): { usageReportUntil?: string } {
  if (!raw) return {};
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const probe = m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
  if (!m || !probe || probe.getUTCDate() !== Number(m[3]) || probe.getUTCMonth() !== Number(m[2]) - 1) {
    console.error("[elemental] ELEMENTAL_USAGE_REPORT_UNTIL is not a YYYY-MM-DD day, ignored");
    return {};
  }
  return { usageReportUntil: raw };
}

/**
 * ELEMENTAL_INTERVIEW_BUTTON → the server ids the interview button is on in.
 * "on": every server in ELEMENTAL_GUILD_IDS; unset, empty or "off": none;
 * otherwise comma-separated edition keys (or server ids) from
 * ELEMENTAL_GUILD_IDS, so the live bot can show it in the rehearsal server
 * only. An unknown key is skipped with one log line (never the value), and
 * never turns elemental off.
 */
export function parseInterviewButton(raw: string | undefined, guildIdsRaw: string): { interviewButton?: string[] } {
  const ids = parseServerSwitch(raw, guildIdsRaw, "ELEMENTAL_INTERVIEW_BUTTON");
  return ids ? { interviewButton: ids } : {};
}

/** ELEMENTAL_QA_STUDENT_REMINDER → the server ids where the 5-minute Q&A reminder replaces the 10-minute link post. Read like the interview button. */
export function parseQaStudentReminder(raw: string | undefined, guildIdsRaw: string): { qaStudentReminder?: string[] } {
  const ids = parseServerSwitch(raw, guildIdsRaw, "ELEMENTAL_QA_STUDENT_REMINDER");
  return ids ? { qaStudentReminder: ids } : {};
}

/** A per-server switch: "on" = every server, unset/empty/"off" = none (null), else edition keys or server ids from ELEMENTAL_GUILD_IDS. */
function parseServerSwitch(raw: string | undefined, guildIdsRaw: string, name: string): string[] | null {
  const value = (raw ?? "").trim().toLowerCase();
  if (!value || value === "off") return null;
  const entries = parseGuildEntries(guildIdsRaw);
  if (value === "on") return [...new Set(entries.map((e) => e.id))];
  const ids = new Set<string>();
  let unknown = 0;
  for (const key of value.split(",").map((k) => k.trim()).filter(Boolean)) {
    const hits = entries.filter((e) => e.edition === key || e.id === key);
    if (!hits.length) unknown += 1;
    for (const e of hits) ids.add(e.id);
  }
  if (unknown) console.error(`[elemental] ${name}: ${unknown} key(s) not in ELEMENTAL_GUILD_IDS, skipped`);
  return ids.size ? [...ids] : null;
}

/** Whether the interview button is on in this server. */
export function interviewButtonOn(env: { interviewButton?: readonly string[] } | null | undefined, guildId: string): boolean {
  return Boolean(env?.interviewButton?.includes(guildId));
}

/** Whether the 5-minute owner Q&A reminder (with the poster) replaces the 10-minute link post in this server. */
export function qaStudentReminderOn(env: { qaStudentReminder?: readonly string[] } | null | undefined, guildId: string): boolean {
  return Boolean(env?.qaStudentReminder?.includes(guildId));
}

/**
 * A per-server switch: "on" is every server in ELEMENTAL_GUILD_IDS; unset,
 * empty or "off" is none; otherwise comma-separated edition keys (or server
 * ids) from ELEMENTAL_GUILD_IDS. An unknown key is skipped with one log line
 * (never the value) and never turns elemental off.
 */
export function parseGuildSwitch(name: string, raw: string | undefined, guildIdsRaw: string): string[] {
  const value = (raw ?? "").trim().toLowerCase();
  if (!value || value === "off") return [];
  const entries = parseGuildEntries(guildIdsRaw);
  if (value === "on") return [...new Set(entries.map((e) => e.id))];
  const ids = new Set<string>();
  let unknown = 0;
  for (const key of value.split(",").map((k) => k.trim()).filter(Boolean)) {
    const hits = entries.filter((e) => e.edition === key || e.id === key);
    if (!hits.length) unknown += 1;
    for (const e of hits) ids.add(e.id);
  }
  if (unknown) console.error(`[elemental] ${name}: ${unknown} key(s) not in ELEMENTAL_GUILD_IDS, skipped`);
  return [...ids];
}

/** ELEMENTAL_NEWS_DIGEST → the server ids where news gets the nightly digest instead of the card caption and bells. */
export function parseNewsDigest(raw: string | undefined, guildIdsRaw: string): { newsDigest?: string[] } {
  const ids = parseGuildSwitch("ELEMENTAL_NEWS_DIGEST", raw, guildIdsRaw);
  return ids.length ? { newsDigest: ids } : {};
}

/** Whether this server gets the news digest (else today's caption and bells). */
export function newsDigestOn(env: { newsDigest?: readonly string[] } | null | undefined, guildId: string): boolean {
  return Boolean(env?.newsDigest?.includes(guildId));
}
