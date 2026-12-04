import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  LabelBuilder,
  ModalBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ModalSubmitInteraction,
} from "discord.js";

import { refusePii } from "../../../../lib/elemental/core";
import { ElementalError } from "../api";
import { writeNote, type CanvasOutcome } from "../canvasWrite";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature, type RepliableInteraction } from "../context";
import { COMMON } from "../copy/common";
import { INTERVIEW, INTERVIEW_FIELDS, interviewNoteText, type InterviewField, type InterviewValues } from "../copy/interview";
import { TESTER, testerErrorText } from "../copy/tester";
import { interviewButtonOn } from "../env";
import { cid, isUuid } from "../ids";
import { INTERVIEW_ACTIONS } from "../interviewButton";
import { requirePaid } from "../roles";
import { canvasUrl } from "./canvas";
import { canvasLine, cleanField } from "./tester";

/**
 * The interview button (📝 บันทึกการคุย) under the team board's pin: a team
 * logs one conversation with a person who has the problem, straight onto the
 * board's คุยกับคนจริง column, without editing a sticky on a phone.
 *
 * 1. el|ivopen opens the form: the board's interview starter lines as labels.
 * 2. The submit is acknowledged privately and checked like /tester (required
 *    fields, lengths, refusePii) before any call. A refusal names the field,
 *    never the text, and a button re-opens the form with the text kept (in
 *    memory only).
 * 3. elemental_bot_interview_add re-checks the channel, the person (a student
 *    of this team, as /tester) and every field, and saves the entry.
 * 4. The note is written with the canvas writer (kind 'interview', source
 *    'interview'): it lands in the frame's zone tagged customData.zone =
 *    'interview' (NOTE_KIND_ZONE). The reply gets the canvas line and the
 *    board link.
 *
 * Interviews are not counted, mirrored or belled: the board note is the
 * record. Student text is never logged. The bot never sends a DM.
 */

export const INTERVIEW_FN = "elemental_bot_interview_add";

/** /tester's limits: the short "who", 200 for the rest. SQL enforces the same. */
export const INTERVIEW_MAX: Record<InterviewField, number> = { who: 80, last: 200, fix: 200, cost: 200, quote: 200 };
const REQUIRED: Record<InterviewField, boolean> = { who: true, last: true, fix: false, cost: false, quote: false };
export const DRAFT_TTL_MS = 30 * 60_000;

/** elemental_bot_interview_add's reply. */
export interface InterviewAdded {
  id: string;
  team_id: string;
  slot: number | null;
  repeated: boolean;
  canvas_linked: boolean;
  board_id: string | null;
  frame_id: string | null;
}

// ---------------------------------------------------------------------------
// The form
// ---------------------------------------------------------------------------

const DRAFTS = new Map<string, { values: InterviewValues; at: number }>();
const draftKey = (ctx: Pick<ElCtx, "guildId" | "userId">) => `${ctx.guildId}:${ctx.userId}`;

function saveDraft(ctx: ElCtx, values: InterviewValues): void {
  const now = Date.now();
  for (const [k, v] of DRAFTS) if (now - v.at > DRAFT_TTL_MS) DRAFTS.delete(k);
  DRAFTS.set(draftKey(ctx), { values, at: now });
}

function takeDraft(ctx: ElCtx): InterviewValues | null {
  const d = DRAFTS.get(draftKey(ctx));
  return d && Date.now() - d.at <= DRAFT_TTL_MS ? d.values : null;
}

/** Tests only. */
export function interviewDrafts() {
  return DRAFTS;
}

export function interviewModal(values: Partial<InterviewValues> | null = null): ModalBuilder {
  const labels = INTERVIEW_FIELDS.map((field) => {
    const input = new TextInputBuilder()
      .setCustomId(field)
      .setStyle(field === "who" ? TextInputStyle.Short : TextInputStyle.Paragraph)
      .setRequired(REQUIRED[field])
      .setMaxLength(INTERVIEW_MAX[field]);
    const placeholder = INTERVIEW.placeholders[field];
    if (placeholder) input.setPlaceholder(placeholder.slice(0, 100));
    const value = values?.[field]?.slice(0, INTERVIEW_MAX[field]);
    if (value) input.setValue(value);
    return new LabelBuilder().setLabel(INTERVIEW.labels[field].slice(0, 45)).setTextInputComponent(input);
  });
  return new ModalBuilder()
    .setCustomId(cid(INTERVIEW_ACTIONS.add))
    .setTitle(INTERVIEW.modalTitle.slice(0, 45))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(INTERVIEW.modalNote))
    .addLabelComponents(...labels);
}

function readValues(i: ModalSubmitInteraction): InterviewValues {
  const get = (id: string) => {
    try {
      return i.fields.getTextInputValue(id) ?? "";
    } catch {
      return "";
    }
  };
  return Object.fromEntries(INTERVIEW_FIELDS.map((f) => [f, cleanField(get(f))])) as InterviewValues;
}

export type InterviewProblem = { field: InterviewField; problem: "missing" | "too_long" | "pii" };

/** /tester's checks, in field order: required, length, then contacts. Never returns the text. */
export function checkInterview(values: InterviewValues): InterviewProblem | null {
  for (const field of INTERVIEW_FIELDS) {
    if (REQUIRED[field] && !values[field]) return { field, problem: "missing" };
    if (values[field].length > INTERVIEW_MAX[field]) return { field, problem: "too_long" };
  }
  const pii = refusePii<InterviewField>({ ...values });
  return pii.ok ? null : { field: pii.field, problem: "pii" };
}

export function problemText(p: InterviewProblem): string {
  const name = INTERVIEW.fieldNames[p.field];
  if (p.problem === "missing") return TESTER.missing(name);
  if (p.problem === "too_long") return TESTER.tooLong(name, INTERVIEW_MAX[p.field]);
  return TESTER.pii(name);
}

/** An SQL field refusal (missing_field, too_long, pii with DETAIL the field), or null. */
function sqlProblem(error: unknown): InterviewProblem | null {
  if (!(error instanceof ElementalError)) return null;
  const field = (INTERVIEW_FIELDS as readonly string[]).includes(error.detail ?? "") ? (error.detail as InterviewField) : "who";
  const problem = error.code === "missing_field" ? "missing" : error.code === "too_long" ? "too_long" : error.code === "pii" ? "pii" : null;
  return problem ? { field, problem } : null;
}

function fixRow(): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(cid(INTERVIEW_ACTIONS.fix)).setLabel(TESTER.fixButton).setStyle(ButtonStyle.Primary)
  );
}

async function refuse(i: RepliableInteraction, ctx: ElCtx, values: InterviewValues, p: InterviewProblem): Promise<void> {
  saveDraft(ctx, values);
  await say(i, { content: problemText(p), components: [fixRow()] });
}

/** Cheap check before the form: the channel sits in an element category. Unknown → SQL decides. */
function inTeamCategory(i: ComponentOrModal, ctx: ElCtx): boolean {
  const parentId = (i as unknown as { channel?: { parentId?: string | null } | null }).channel?.parentId;
  const categories = Object.values(ctx.settings.elementCategories).flatMap((ids) => ids ?? []);
  if (parentId === undefined || categories.length === 0) return true;
  return parentId !== null && categories.includes(parentId);
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

/** The private answer: saved (or the same entry again), the canvas line, the board link. */
export function savedContent(added: InterviewAdded, line: string): string {
  const url = added.board_id && added.frame_id && isUuid(added.board_id) ? canvasUrl(added.board_id, added.frame_id) : null;
  return [added.repeated ? INTERVIEW.repeated : INTERVIEW.saved, line, ...(url ? [INTERVIEW.boardLink(url)] : [])].join("\n");
}

async function sayQuietly(i: RepliableInteraction, content: string): Promise<void> {
  try {
    await say(i, { content, components: [] });
  } catch (error) {
    const e = error as { status?: unknown; code?: unknown } | null;
    console.error(`[elemental] interview reply not sent: ${String(e?.status ?? e?.code ?? "error")}`);
  }
}

async function openForm(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  if (i.isModalSubmit()) return;
  // A stale or forged button in a server where it is off: no form, no call.
  if (!interviewButtonOn(ctx.rt.env, ctx.guildId)) return notify(i, COMMON.notAvailable);
  requirePaid(ctx);
  if (!inTeamCategory(i, ctx)) return notify(i, TESTER.notTeamChannel);
  await i.showModal(interviewModal(takeDraft(ctx)));
}

async function submit(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  if (!i.isModalSubmit()) return;
  if (!interviewButtonOn(ctx.rt.env, ctx.guildId)) return notify(i, COMMON.notAvailable);
  const values = readValues(i);
  const local = checkInterview(values);
  if (local) return refuse(i, ctx, values, local);
  if (!ctx.channelId) return notify(i, TESTER.notTeamChannel);

  let added: InterviewAdded;
  try {
    added = await ctx.api.call<InterviewAdded>(
      INTERVIEW_FN,
      ctx.guildId,
      ctx.channelId,
      ctx.userId,
      values.who,
      values.last,
      values.fix || null,
      values.cost || null,
      values.quote || null
    );
  } catch (error) {
    const p = sqlProblem(error);
    if (p) return refuse(i, ctx, values, p);
    const text = error instanceof ElementalError ? testerErrorText(error.code) : null;
    if (text) return notify(i, text);
    throw error;
  }
  if (!added || !isUuid(added.id)) throw new ElementalError("failed", undefined, INTERVIEW_FN);
  DRAFTS.delete(draftKey(ctx));

  if (!added.canvas_linked) return sayQuietly(i, savedContent(added, TESTER.canvasNotLinked));
  await sayQuietly(i, savedContent(added, TESTER.canvasPending));
  const outcome: CanvasOutcome = await writeNote(ctx.rt, ctx.guildId, added.id, {
    // The same lines from the saved entry, so a resync writes the same note.
    text: (target) => interviewNoteText(target.fields as Partial<InterviewValues>),
  });
  await sayQuietly(i, savedContent(added, canvasLine(outcome)));
}

export const feature: ElementalFeature = {
  name: "interview",
  actions: {
    // The pinned button and the "fix" button open the form: the modal is the ack.
    [INTERVIEW_ACTIONS.open]: { ack: "modal", run: (i, ctx) => openForm(i, ctx) },
    [INTERVIEW_ACTIONS.fix]: { ack: "modal", run: (i, ctx) => openForm(i, ctx) },
    // The submit: a private ack, so a refusal never shows in the team channel.
    [INTERVIEW_ACTIONS.add]: { ack: "ephemeral", run: (i, ctx) => submit(i, ctx) },
  },
};
