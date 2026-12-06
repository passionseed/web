import { Routes, escapeMarkdown, type RESTPostAPIChannelMessageJSONBody } from "discord.js";

import type { ElementalFeature, ElementalRuntime } from "../context";
import { TEAM_NOTES_POST } from "../copy/teamNotes";
import { isSnowflake, isUuid } from "../ids";
import { teamNotesUrl } from "./vcboard";

/**
 * Team notes in the team's own channel (Big, 2026-12-07; Linear HAC-118).
 * When staff write a note of kind "team" on the web notes page, the bot posts
 * it in that team's text channel (elemental_teams.discord_channel_id), with
 * a link to the notes page.
 *
 * OFF unless ELEMENTAL_TEAM_NOTES_POST=1, read once at start. Big switches it
 * on; until then this feature reads and posts nothing.
 *
 * Safeguarding: a memo (staff only) never leaves the database here. Memos
 * live in elemental_team_memos, which the bot functions never read, and
 * isPostable still checks every row's kind before anything is sent. The post is in
 * the team's own channel (team, staff and the bot see it), never a DM, and
 * carries no staff name. Mentions never ping.
 *
 * Every POLL_MS: read up to BATCH due notes per guild (at least 2 minutes
 * old, so a writer can still delete a mis-sent note; only notes written after
 * the post was switched on, less SINCE_GRACE_MS, so switching it on never
 * floods a channel with notes the team already read), post each and mark it
 * at once (elemental_bot_team_notes_mark). A note is also remembered in memory
 * once posted, so a failed mark never posts it twice in one run of the bot.
 * Logs carry counts and codes only, never note text, names or ids.
 */

export const DUE_FN = "elemental_bot_team_notes_due";
export const MARK_FN = "elemental_bot_team_notes_mark";
export const POLL_MS = 2 * 60_000;
export const FIRST_RUN_MS = 30_000;
export const BATCH = 20;
/** On start, notes from this long before are still posted (a restart mid-event drops none). */
export const SINCE_GRACE_MS = 30 * 60_000;
/** The note's own length before escaping. */
export const BODY_MAX = 1_500;
/** Discord's limit is 2,000 characters; the whole formatted message stays under this. */
export const MESSAGE_MAX = 1_900;

export interface DueNote {
  note_id: string;
  kind: string;
  channel_id: string | null;
  hackathon_team_id: string | null;
  body: string;
}

/** ELEMENTAL_TEAM_NOTES_POST: on only when exactly "1". */
export function postFlagOn(source: Record<string, string | undefined> = process.env): boolean {
  return source.ELEMENTAL_TEAM_NOTES_POST?.trim() === "1";
}

/** Only a team note with a real channel and a body is ever posted. */
export function isPostable(row: Partial<DueNote> | null | undefined): row is DueNote {
  return Boolean(
    row &&
      row.kind === "team" &&
      isUuid(row.note_id) &&
      isSnowflake(row.channel_id) &&
      typeof row.body === "string" &&
      row.body.trim().length > 0,
  );
}

/**
 * The message: the note quoted, markdown escaped, nobody pinged. Cut so the
 * final message (after escaping, the "> " on every line and the link) fits
 * MESSAGE_MAX: a long or many-line note is shortened, never refused.
 */
export function postBody(row: DueNote): RESTPostAPIChannelMessageJSONBody {
  const url = isUuid(row.hackathon_team_id) ? teamNotesUrl(row.hackathon_team_id) : null;
  let text = row.body.trim().slice(0, BODY_MAX);
  const cut = text.length < row.body.trim().length;
  let content = TEAM_NOTES_POST.post(escapeMarkdown(text) + (cut ? "…" : ""), url);
  while (content.length > MESSAGE_MAX && text.length > 0) {
    text = text.slice(0, Math.max(0, text.length - Math.max(50, content.length - MESSAGE_MAX)));
    content = TEAM_NOTES_POST.post(`${escapeMarkdown(text)}…`, url);
  }
  return { content, allowed_mentions: { parse: [] } };
}

export interface TeamNotesPorts {
  due(guildId: string, since: Date): Promise<DueNote[]>;
  post(channelId: string, body: RESTPostAPIChannelMessageJSONBody): Promise<void>;
  mark(guildId: string, noteIds: string[]): Promise<number>;
}

function code(error: unknown): string {
  const e = error as { code?: unknown; status?: number; name?: string } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

/** One pass over the guilds. Never throws. Returns how many notes were posted. */
export async function postDueNotes(
  ports: TeamNotesPorts,
  guildIds: readonly string[],
  posted: Set<string>,
  since: Date = new Date(0),
): Promise<number> {
  let count = 0;
  const mark = async (guildId: string, ids: string[]) => {
    try {
      await ports.mark(guildId, ids);
    } catch (error) {
      console.warn(`[elemental] team notes: mark failed (${code(error)}), kept in memory`);
    }
  };
  for (const guildId of guildIds) {
    let rows: DueNote[];
    try {
      rows = await ports.due(guildId, since);
    } catch (error) {
      console.warn(`[elemental] team notes: due not read (${code(error)})`);
      continue;
    }
    for (const row of rows ?? []) {
      if (!isPostable(row)) continue;
      if (posted.has(row.note_id)) {
        await mark(guildId, [row.note_id]);
        continue;
      }
      try {
        await ports.post(row.channel_id as string, postBody(row));
      } catch (error) {
        console.warn(`[elemental] team notes: post failed (${code(error)})`);
        continue;
      }
      posted.add(row.note_id);
      count += 1;
      // Marked right after its own post, so a restart mid-batch re-posts nothing already sent.
      await mark(guildId, [row.note_id]);
    }
  }
  if (count) console.log(`[elemental] team notes: ${count} posted`);
  return count;
}

interface Rest {
  post(route: string, options?: unknown): Promise<unknown>;
}

function discordPorts(rt: ElementalRuntime): TeamNotesPorts {
  return {
    due: (guildId, since) => rt.api.rows<DueNote>(DUE_FN, guildId, since.toISOString(), BATCH),
    post: async (channelId, body) => {
      await (rt.client.rest as unknown as Rest).post(Routes.channelMessages(channelId), { body });
    },
    mark: async (guildId, noteIds) => Number(await rt.api.call<number>(MARK_FN, guildId, noteIds)) || 0,
  };
}

export const feature: ElementalFeature = {
  name: "teamnotes",
  start(rt) {
    if (!postFlagOn()) return;
    const ports = discordPorts(rt);
    const posted = new Set<string>();
    const since = new Date(Date.now() - SINCE_GRACE_MS);
    let running = false;
    const run = () => {
      if (running) return;
      running = true;
      postDueNotes(ports, rt.env.guildIds, posted, since)
        .catch(() => undefined)
        .finally(() => (running = false));
    };
    const first = setTimeout(run, FIRST_RUN_MS);
    const timer = setInterval(run, POLL_MS);
    first.unref?.();
    timer.unref?.();
    console.log("[elemental] team notes post is on");
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  },
};
