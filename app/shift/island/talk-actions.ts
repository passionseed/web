"use server";

/**
 * "คุยกับพี่" (20261201220000_shift_quest_talk, Linear HAC-104): ask a mentor
 * to come and talk in a public Discord voice room, and read where that
 * request stands. Each action re-derives who is asking from the session
 * (./gate.ts; the client never sends an actor) and calls exactly one
 * shift_quest_* function. The database holds every rule (students only,
 * consent, the switch, the hours, one waiting request at a time, the help
 * caps); refusals come back as Thai text.
 */

import { z } from "zod";

import { TALK } from "@/components/shift/island/copy";
import type { TalkKind, TalkState } from "@/lib/shift-island/talk";
import { questApi } from "@/lib/supabase/shift-quests/db";
import { askToTalkSchema, talkStateOf, talkSummary } from "@/lib/supabase/shift-quests/talk";
import type { IslandActionResult } from "@/lib/supabase/shift-quests/types";

import { withReader, withReadyViewer } from "./gate";

type TalkResult = IslandActionResult<{ talk: TalkState | null }>;

/** The tag in front of the summary: คุยกับพี่ and the kind in the student's words. */
const tag = (kind: TalkKind) => TALK.tag(TALK.kinds[kind]);

/**
 * File the caller's talk request: the kind, an optional line, and the quest
 * it is about (the caller's own, or none). The help request's summary is the
 * web's tag plus the line, because the database needs a non-empty summary.
 * Answers with the state as the database now has it (asking again while one
 * waits files nothing and returns that one).
 */
export async function askToTalk(input: { kind: TalkKind; line?: string | null; instanceId: string | null }): Promise<TalkResult> {
  return withReadyViewer("askToTalk", askToTalkSchema, input, async ({ actor }, v) => {
    const raw = await questApi().call<unknown>("shift_quest_talk_ask", actor, v.kind, talkSummary(tag, v.kind, v.line), v.instanceId);
    return { talk: talkStateOf(raw) };
  });
}

/** Where the caller's request stands now (the sheet asks while it waits for a mentor). Never refreshes the page. */
export async function readTalk(): Promise<TalkResult> {
  return withReader("readTalk", z.object({}), {}, async ({ actor }) => ({
    talk: talkStateOf(await questApi().call<unknown>("shift_quest_talk_state", actor)),
  }));
}
