import "server-only";

import { z } from "zod";

import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { TALK_LINE_MAX, talkFrom, type TalkKind, type TalkState } from "@/lib/shift-island/talk";

import { campfireJoinUrl } from "./campfire";

/**
 * The island page's read of "คุยกับพี่" (20261201220000_shift_quest_talk).
 * Soft: before the migration (the function is missing), on a refusal or a
 * database error, the page works as it did (no คุยกับพี่ button) and the
 * failure is logged once per process as a code, never student text or the
 * Discord id.
 */

const logged = new Set<string>();

function failureCode(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "unknown";
}

function logOnce(what: string, code: string): void {
  if (logged.has(what)) return;
  logged.add(what);
  console.error(`[shift-island] ${what} failed: ${code}`);
}

/** Test seam: forget what was logged. */
export function resetTalkLogs(): void {
  logged.clear();
}

/** An answered request's room as its Discord link (the guild from DISCORD_SHIFT_GUILD_ID), or null. */
export function talkJoinUrl(roomId: string): string | null {
  return campfireJoinUrl(null, roomId) || null;
}

/** shift_quest_talk_state, checked, with the room's link; null for the database's null (off, or staff). Throws on a bad shape. */
export function talkStateOf(raw: unknown): TalkState | null {
  if (raw == null) return null;
  const state = talkFrom(raw, talkJoinUrl);
  if (!state) throw new TalkShapeError();
  return state;
}

/** The state JSON did not have the shape the database returns. Logged by class name only. */
export class TalkShapeError extends Error {
  constructor() {
    super("malformed talk state");
    this.name = "TalkShapeError";
  }
}

/** shift_quest_talk_state for a ready viewer, or null (switched off, staff, before the migration, or a failed read). */
export async function talkOf(api: QuestApi, actor: string): Promise<TalkState | null> {
  try {
    return talkStateOf(await api.call<unknown>("shift_quest_talk_state", actor));
  } catch (error) {
    logOnce("talk read", failureCode(error));
    return null;
  }
}

/** askToTalk's input: the kind, an optional line, and the caller's own quest instance (the database checks it is theirs). */
export const askToTalkSchema = z.object({
  kind: z.enum(["progress", "stuck"]),
  line: z.string().max(TALK_LINE_MAX * 2).optional().nullable(),
  instanceId: z.string().uuid().nullable(),
});

/** The help request's summary: the web's tag (so the help queue reads as a talk), then the student's line when there is one. */
export function talkSummary(tag: (kind: TalkKind) => string, kind: TalkKind, line: string | null | undefined): string {
  const said = (line ?? "").replace(/\s+/g, " ").trim().slice(0, TALK_LINE_MAX);
  return said ? `${tag(kind)}: ${said}` : tag(kind);
}
