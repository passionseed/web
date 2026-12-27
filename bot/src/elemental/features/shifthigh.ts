import {
  ApplicationCommandOptionType,
  ButtonStyle,
  ComponentType,
  LabelBuilder,
  ModalBuilder,
  Routes,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ChatInputCommandInteraction,
  type UserContextMenuCommandInteraction,
} from "discord.js";

import { BRANCHES, SKILLS, STATIONS, skillById, type Skill } from "../../../../lib/content/shift-high";
import { ElementalError } from "../api";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature } from "../context";
import { SHIFT_HIGH } from "../copy/shiftHigh";
import { cid, isSnowflake } from "../ids";

/**
 * SHIFT High skill tree in Discord (Big, 2026-12-19: "only buttons").
 *
 * A Host posts one card in the round's channel (/el skillcard). Its buttons:
 * - ดูสกิลของฉัน: the person's own levels and ship station, private;
 * - ให้เลเวล: mentors grant a level in private steps (student, branch,
 *   skill, level, evidence form), then the bot posts the level-up in the
 *   card's channel, a group space, never a DM;
 * - 🌐 แผนที่: the web map.
 * Mentors can also right-click a member > Apps > สกิลของคนนี้.
 *
 * Who is who comes from the database (elemental_bot_shift_high_*): a Discord
 * id maps to a PassionSeed account by Discord sign-in, and a mentor is a web
 * account with a mentor role, the same rule as app/shift-high/actions.ts.
 * Discord roles decide nothing here. Someone not linked gets the
 * /shift-high/discord button. Skills and stations come from
 * lib/content/shift-high, the web's own content.
 */

export const VIEW_FN = "elemental_bot_shift_high_view";
export const GRANT_FN = "elemental_bot_shift_high_grant";

export const CARD_SUB = "skillcard";
export const LOOKUP_COMMAND = "สกิลของคนนี้";

export const MINE_ACTION = "shs";
export const GRANT_ACTION = "shgrant";
/** Student picked (a user select, or a button carrying the student id). */
export const STUDENT_ACTION = "shg_u";
export const BRANCH_ACTION = "shg_b";
export const SKILL_ACTION = "shg_s";
export const LEVEL_ACTION = "shg_l";
export const EVIDENCE_ACTION = "shg_e";

const EVIDENCE_FIELD = "evidence";
const EVIDENCE_MAX = 500;

export const SITE_URL = "https://www.passionseed.org";
export const LINK_URL = `${SITE_URL}/shift-high/discord`;
export const MAP_URL = `${SITE_URL}/shift-high/map`;
export const TREE_URL = `${SITE_URL}/shift-high/skills`;

/** What elemental_bot_shift_high_view returns. */
export interface ViewReply {
  linked: boolean;
  mentor: boolean;
  target_linked: boolean | null;
  station: number | null;
  levels: Record<string, number>;
}

/** Tolerant read of the SQL answer: anything odd counts as "not linked, nothing held". */
export function toView(raw: unknown): ViewReply {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const levels: Record<string, number> = {};
  const src = r.levels && typeof r.levels === "object" ? (r.levels as Record<string, unknown>) : {};
  for (const [id, lvl] of Object.entries(src)) {
    const skill = skillById(id);
    if (skill && typeof lvl === "number" && Number.isInteger(lvl) && lvl >= 1) levels[id] = Math.min(lvl, skill.levels.length);
  }
  const station = typeof r.station === "number" && Number.isInteger(r.station) ? r.station : null;
  return {
    linked: r.linked === true,
    mentor: r.mentor === true,
    target_linked: typeof r.target_linked === "boolean" ? r.target_linked : null,
    station,
    levels,
  };
}

async function view(ctx: ElCtx, target: string): Promise<ViewReply> {
  return toView(await ctx.api.call<unknown>(VIEW_FN, ctx.guildId, ctx.userId, target));
}

// ---------------------------------------------------------------------------
// Components (raw JSON, like the other features)
// ---------------------------------------------------------------------------

type Button =
  | { type: ComponentType.Button; style: ButtonStyle.Link; label: string; url: string }
  | { type: ComponentType.Button; style: ButtonStyle.Primary | ButtonStyle.Secondary; label: string; custom_id: string };

const linkButton = (label: string, url: string): Button => ({ type: ComponentType.Button, style: ButtonStyle.Link, label, url });
const actionButton = (label: string, customId: string, primary = false): Button => ({
  type: ComponentType.Button,
  style: primary ? ButtonStyle.Primary : ButtonStyle.Secondary,
  label,
  custom_id: customId,
});
const row = (...components: unknown[]) => ({ type: ComponentType.ActionRow as const, components });

const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);

/** The card a Host posts. */
export function cardMessage() {
  return {
    content: SHIFT_HIGH.cardText,
    components: [
      row(
        actionButton(SHIFT_HIGH.mySkillsButton, cid(MINE_ACTION), true),
        actionButton(SHIFT_HIGH.grantButton, cid(GRANT_ACTION)),
        linkButton(SHIFT_HIGH.mapButton, MAP_URL)
      ),
    ],
    allowed_mentions: { parse: [] },
  };
}

/** Not linked: the link page, and a button to look again once done. */
export function notLinkedMessage(retryCid: string) {
  return {
    content: SHIFT_HIGH.notLinked,
    components: [row(linkButton(SHIFT_HIGH.linkButton, LINK_URL), actionButton(SHIFT_HIGH.retryButton, retryCid))],
  };
}

/** A student's levels per branch and their ship station. */
export function progressText(v: ViewReply, who: { self: true } | { self: false; userId: string }): string {
  const station = v.station ? STATIONS.find((s) => s.n === v.station) : undefined;
  const lines = [who.self ? SHIFT_HIGH.mineTitle : SHIFT_HIGH.theirTitle(who.userId)];
  lines.push(station ? SHIFT_HIGH.station(station.n, station.question) : SHIFT_HIGH.noStation);
  let total = 0;
  let held = 0;
  for (const branch of BRANCHES) {
    const parts: string[] = [];
    for (const skill of SKILLS.filter((s) => s.branch === branch.id)) {
      const level = v.levels[skill.id] ?? 0;
      if (level < 1) continue;
      total += level;
      held += 1;
      parts.push(SHIFT_HIGH.skillPart(skill.name, level, skill.levels.length));
    }
    lines.push(SHIFT_HIGH.branchLine(branch.name, parts));
  }
  lines.push(SHIFT_HIGH.total(total, held, SKILLS.length));
  return clip(lines.join("\n"), 1_900);
}

function progressMessage(v: ViewReply, who: { self: true } | { self: false; userId: string }) {
  const buttons: Button[] = [];
  if (!who.self && v.mentor) buttons.push(actionButton(SHIFT_HIGH.grantButton, cid(STUDENT_ACTION, who.userId), true));
  buttons.push(linkButton(SHIFT_HIGH.treeButton, TREE_URL), linkButton(SHIFT_HIGH.mapButton, MAP_URL));
  return { content: progressText(v, who), components: [row(...buttons)] };
}

function studentPicker() {
  return {
    content: SHIFT_HIGH.pickStudent,
    components: [row({ type: ComponentType.UserSelect, custom_id: cid(STUDENT_ACTION), placeholder: SHIFT_HIGH.studentPlaceholder, min_values: 1, max_values: 1 })],
  };
}

export function branchPicker(studentId: string) {
  return {
    content: SHIFT_HIGH.pickBranch(studentId),
    components: [
      row({
        type: ComponentType.StringSelect,
        custom_id: cid(BRANCH_ACTION, studentId),
        placeholder: SHIFT_HIGH.branchPlaceholder,
        options: BRANCHES.map((b) => ({ label: clip(b.name, 100), value: b.id, description: clip(b.blurb, 100) })),
      }),
    ],
  };
}

export function skillPicker(studentId: string, branchId: string, levels: Record<string, number>) {
  const branch = BRANCHES.find((b) => b.id === branchId);
  const skills = SKILLS.filter((s) => s.branch === branchId);
  if (!branch || skills.length === 0) return null;
  return {
    content: SHIFT_HIGH.pickSkill(studentId, branch.name),
    components: [
      row({
        type: ComponentType.StringSelect,
        custom_id: cid(SKILL_ACTION, studentId),
        placeholder: SHIFT_HIGH.skillPlaceholder,
        options: skills.slice(0, 25).map((s) => ({
          label: clip(s.name, 100),
          value: s.id,
          description: clip(SHIFT_HIGH.skillNow(levels[s.id] ?? 0, s.levels.length), 100),
        })),
      }),
      row(actionButton(SHIFT_HIGH.backButton, cid(STUDENT_ACTION, studentId))),
    ],
  };
}

export function levelPicker(studentId: string, skill: Skill, current: number) {
  const next = Math.min(current + 1, skill.levels.length);
  return {
    content: clip(SHIFT_HIGH.pickLevel(studentId, skill.name, skill.mentorAsks), 1_900),
    components: [
      row({
        type: ComponentType.StringSelect,
        custom_id: cid(LEVEL_ACTION, studentId, skill.id),
        placeholder: SHIFT_HIGH.levelPlaceholder,
        options: skill.levels.map((l) => ({
          label: clip(SHIFT_HIGH.levelOption(l.level, l.title, l.level <= current), 100),
          value: String(l.level),
          description: clip(l.evidence, 100),
          default: l.level === next && current < skill.levels.length,
        })),
      }),
      row(actionButton(SHIFT_HIGH.backButton, cid(STUDENT_ACTION, studentId))),
    ],
  };
}

export function evidenceModal(studentId: string, skill: Skill, level: number): ModalBuilder {
  const lvl = skill.levels[level - 1];
  return new ModalBuilder()
    .setCustomId(cid(EVIDENCE_ACTION, studentId, skill.id, level))
    .setTitle(clip(SHIFT_HIGH.modalTitle(skill.name, level), 45))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(clip(SHIFT_HIGH.evidenceNote(lvl.evidence), 1_000)))
    .addLabelComponents(
      new LabelBuilder()
        .setLabel(clip(SHIFT_HIGH.evidenceLabel, 45))
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId(EVIDENCE_FIELD)
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMinLength(1)
            .setMaxLength(EVIDENCE_MAX)
            .setPlaceholder(clip(SHIFT_HIGH.evidencePlaceholder, 100))
        )
    );
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

/** A skill and level from a custom id, checked against the content. */
function skillLevel(skillId: string | undefined, rawLevel: string | undefined): { skill: Skill; level: number } | null {
  const skill = skillId ? skillById(skillId) : undefined;
  const level = Number(rawLevel);
  if (!skill || !Number.isInteger(level) || level < 1 || level > skill.levels.length) return null;
  return { skill, level };
}

/** The value of a select menu, or null. */
function picked(i: ComponentOrModal): string | null {
  if (i.isStringSelectMenu() || i.isUserSelectMenu()) return i.values[0] ?? null;
  return null;
}

async function runMine(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const v = await view(ctx, ctx.userId);
  if (!v.linked) return say(i, notLinkedMessage(cid(MINE_ACTION)));
  await say(i, progressMessage(v, { self: true }));
}

async function runGrantStart(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const v = await view(ctx, ctx.userId);
  if (!v.linked) return say(i, notLinkedMessage(cid(GRANT_ACTION)));
  if (!v.mentor) return say(i, SHIFT_HIGH.notMentor);
  await say(i, studentPicker());
}

/**
 * The mentor gate for every step after the start: the database says who is a
 * mentor, so a forged or stale custom id gets the same refusal.
 */
async function mentorView(i: ComponentOrModal, ctx: ElCtx, studentId: string): Promise<ViewReply | null> {
  if (!isSnowflake(studentId)) {
    await say(i, { content: SHIFT_HIGH.expired, components: [] });
    return null;
  }
  const v = await view(ctx, studentId);
  if (!v.linked) {
    await say(i, notLinkedMessage(cid(GRANT_ACTION)));
    return null;
  }
  if (!v.mentor) {
    await say(i, { content: SHIFT_HIGH.notMentor, components: [] });
    return null;
  }
  if (v.target_linked !== true) {
    await say(i, { ...studentPicker(), content: SHIFT_HIGH.studentNotLinked(studentId) });
    return null;
  }
  return v;
}

async function runStudent(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const studentId = args[0] || picked(i) || "";
  if (i.isUserSelectMenu() && i.users.first()?.bot) {
    await say(i, { ...studentPicker(), content: SHIFT_HIGH.botTarget });
    return;
  }
  if (!(await mentorView(i, ctx, studentId))) return;
  await say(i, branchPicker(studentId));
}

async function runBranch(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const studentId = args[0] ?? "";
  const v = await mentorView(i, ctx, studentId);
  if (!v) return;
  const picker = skillPicker(studentId, picked(i) ?? "", v.levels);
  await say(i, picker ?? branchPicker(studentId));
}

async function runSkill(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const studentId = args[0] ?? "";
  const v = await mentorView(i, ctx, studentId);
  if (!v) return;
  const skill = skillById(picked(i) ?? "");
  if (!skill) return say(i, branchPicker(studentId));
  await say(i, levelPicker(studentId, skill, v.levels[skill.id] ?? 0));
}

/** ack "modal": the form is the answer, so nothing may run before it. The submit re-checks everything. */
async function runLevel(i: ComponentOrModal, _ctx: ElCtx, args: string[]): Promise<void> {
  const choice = skillLevel(args[1], picked(i) ?? undefined);
  if (!i.isMessageComponent() || !isSnowflake(args[0] ?? "") || !choice) {
    await notify(i, SHIFT_HIGH.expired);
    return;
  }
  await i.showModal(evidenceModal(args[0], choice.skill, choice.level));
}

const GRANT_REFUSALS: Record<string, (studentId: string) => string> = {
  not_linked: () => SHIFT_HIGH.notLinked,
  not_mentor: () => SHIFT_HIGH.notMentor,
  student_not_linked: (studentId) => SHIFT_HIGH.studentNotLinked(studentId),
  bad_input: () => SHIFT_HIGH.failed,
};

async function runEvidence(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const [studentId = "", skillId, rawLevel] = args;
  const choice = skillLevel(skillId, rawLevel);
  if (!i.isModalSubmit() || !isSnowflake(studentId) || !choice) {
    await notify(i, SHIFT_HIGH.expired);
    return;
  }
  const evidence = i.fields.getTextInputValue(EVIDENCE_FIELD).replace(/\s+/g, " ").trim().slice(0, EVIDENCE_MAX);
  const { skill, level } = choice;
  const title = skill.levels[level - 1].title;

  let granted: boolean;
  try {
    const reply = await ctx.api.call<{ granted?: boolean } | null>(GRANT_FN, ctx.guildId, ctx.userId, studentId, skill.id, level, evidence);
    granted = reply?.granted === true;
  } catch (error) {
    const refusal = error instanceof ElementalError ? GRANT_REFUSALS[error.code] : undefined;
    if (!refusal) throw error;
    await notify(i, refusal(studentId));
    return;
  }
  if (!granted) {
    await say(i, { content: SHIFT_HIGH.already(studentId, skill.name, level), components: [] });
    return;
  }

  // The level-up goes to the channel the grant started in: a group space.
  const posted = ctx.channelId
    ? await ctx.rt.client.rest
        .post(Routes.channelMessages(ctx.channelId), {
          body: {
            content: SHIFT_HIGH.levelUp(studentId, ctx.userId, skill.name, level, skill.levels.length, title),
            // Ping the student only; the mentor is named, never pinged.
            allowed_mentions: { users: [studentId] },
          },
        })
        .then(() => true)
        .catch((error: unknown) => {
          console.warn(`[elemental] shift-high level-up post failed (${(error as { status?: unknown })?.status ?? "error"})`);
          return false;
        })
    : false;
  await say(i, {
    content: (posted ? SHIFT_HIGH.granted : SHIFT_HIGH.grantedNoPost)(studentId, skill.name, level, title),
    components: [],
  });
}

async function runLookup(i: UserContextMenuCommandInteraction, ctx: ElCtx): Promise<void> {
  const target = i.targetUser;
  if (target.bot) return say(i, SHIFT_HIGH.botTarget);
  const v = await view(ctx, target.id);
  if (!v.linked) return say(i, notLinkedMessage(cid(GRANT_ACTION)));
  if (!v.mentor && target.id !== ctx.userId) return say(i, SHIFT_HIGH.notMentor);
  if (v.target_linked !== true) return say(i, SHIFT_HIGH.studentNotLinked(target.id));
  const self = target.id === ctx.userId;
  await say(i, progressMessage(v, self ? { self: true } : { self: false, userId: target.id }));
}

async function runPostCard(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const ok = ctx.channelId
    ? await ctx.rt.client.rest
        .post(Routes.channelMessages(ctx.channelId), { body: cardMessage() })
        .then(() => true)
        .catch(() => false)
    : false;
  await say(i, ok ? SHIFT_HIGH.cardPosted : SHIFT_HIGH.cardFailed);
}

export const feature: ElementalFeature = {
  name: "shifthigh",
  staffSubcommands: [{ type: ApplicationCommandOptionType.Subcommand, name: CARD_SUB, description: SHIFT_HIGH.cardDescription }],
  commandHandlers: {
    // Host only (Host always passes a gate; "host" is the only role listed).
    [`el ${CARD_SUB}`]: { ack: "ephemeral", gate: ["host"], run: runPostCard },
  },
  // Visible to staff with Manage Events; the database decides who is a mentor.
  userCommands: {
    [LOOKUP_COMMAND]: { ack: "ephemeral", run: runLookup },
  },
  actions: {
    // Anyone in the server: the answer is private and shows only their own progress.
    [MINE_ACTION]: { ack: "ephemeral", run: runMine },
    [GRANT_ACTION]: { ack: "ephemeral", run: runGrantStart },
    // The grant steps edit the one private message they started in.
    [STUDENT_ACTION]: { ack: "update", run: runStudent },
    [BRANCH_ACTION]: { ack: "update", run: runBranch },
    [SKILL_ACTION]: { ack: "update", run: runSkill },
    [LEVEL_ACTION]: { ack: "modal", run: runLevel },
    [EVIDENCE_ACTION]: { ack: "update", run: runEvidence },
  },
};
