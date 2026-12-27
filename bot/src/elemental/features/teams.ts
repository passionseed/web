import {
  ApplicationCommandOptionType,
  ButtonStyle,
  ComponentType,
  Events,
  TextInputStyle,
  type APIActionRowComponent,
  type APIComponentInMessageActionRow,
  type APIModalInteractionResponseCallbackData,
  type ChatInputCommandInteraction,
  type Client,
  type MessageComponentInteraction,
} from "discord.js";

import { refusePii } from "../../../../lib/elemental/core";
import { candidateSlots } from "../../../../lib/elemental/island/sectors";
import { ElementalError } from "../api";
import { AUDIT_INTERVAL_MS, SWEEP_INTERVAL_MS, auditTeamChannels, enqueueTeamChannel, onTeamLive, sweepPendingTeams, type TeamJson } from "../channels";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalSettings } from "../context";
import { COPY, teamErrorText } from "../copy/teams";
import { cid, isSnowflake, isUuid } from "../ids";
import { ELEMENTS, elementOf, isElement, isStaff, requirePaid, type ElementKey } from "../roles";
import { staffIdsAmong } from "../staffcheck";
import { startWebTeamSync } from "../webTeamSync";

/**
 * /team create (E13): a student makes a PENDING team, each teammate finds the
 * invite with /team invites (a private reply only they see, with Accept and
 * Decline), and the first Accept takes the team live (SQL picks the slot from
 * candidateSlots). Invites are never posted in a channel: a public post would
 * name two students to everyone in the server. The private channel is then
 * made on the channel queue (channels.ts), which also retries after 429s and
 * restarts.
 *
 * Flow: /team create → project-name form → a private panel with an element
 * select, a teammate select (1-4) and "send invites" → _team_create.
 * Every check that can be made in the bot (window, sizes, PII, claimed, free,
 * not staff) is made before any database write; SQL checks them all again.
 *
 * Staff (any Host, Helper, Mentor, Judge or Safety role) are never on a team:
 * they cannot create one, be invited, or accept (AGENTS.md safeguarding; a
 * Judge must never see a team chat). The bot checks the clicker's own roles
 * and looks up each invitee's (staffcheck.ts), and passes what it found to
 * SQL, which refuses staff too (el:staff_member).
 */

const CMD = "team";
const SUB_CREATE = "create";
const SUB_INVITES = "invites";
/** Discord's cap on button rows in one message: one row per invite. */
export const MAX_INVITES_SHOWN = 5;

/** Custom-id actions. Invite buttons carry ids only: el|tacc|<team uuid>|<invitee>|<element>. */
export const ACTIONS = {
  name: "tname",
  reopen: "tnew",
  element: "tel",
  members: "tmem",
  create: "tgo",
  accept: "tacc",
  decline: "tdec",
} as const;

export const NAME_INPUT = "name";
export const NAME_MIN = 2;
export const NAME_MAX = 60;
export const MIN_INVITEES = 1;
export const MAX_INVITEES = 4;

// ---------------------------------------------------------------------------
// The create window
// ---------------------------------------------------------------------------

export type CreateWindow = "open" | "not_yet" | "closed";

/** Open in [team_create_opens_at, team_create_closes_at); no opens_at means not open yet. */
export function createWindow(settings: Pick<ElementalSettings, "teamCreateOpensAt" | "teamCreateClosesAt">, now = Date.now()): CreateWindow {
  const opens = settings.teamCreateOpensAt ? Date.parse(settings.teamCreateOpensAt) : NaN;
  if (!Number.isFinite(opens) || now < opens) return "not_yet";
  const closes = settings.teamCreateClosesAt ? Date.parse(settings.teamCreateClosesAt) : NaN;
  if (Number.isFinite(closes) && now >= closes) return "closed";
  return "open";
}

function windowRefusal(settings: ElementalSettings): string | null {
  const w = createWindow(settings);
  return w === "open" ? null : w === "not_yet" ? COPY.notOpenYet : COPY.closed;
}

// ---------------------------------------------------------------------------
// Drafts: the project name between the form and "send invites". In memory
// only (a restart asks to start again); never logged.
// ---------------------------------------------------------------------------

export const DRAFT_TTL_MS = 30 * 60_000;

interface Draft {
  name: string;
  element: ElementKey | null;
  invitees: string[];
  at: number;
}

const drafts = new Map<string, Draft>();

function draftKey(ctx: Pick<ElCtx, "guildId" | "userId">): string {
  return `${ctx.guildId}:${ctx.userId}`;
}

function getDraft(ctx: Pick<ElCtx, "guildId" | "userId">): Draft | null {
  const d = drafts.get(draftKey(ctx));
  if (!d) return null;
  if (Date.now() - d.at > DRAFT_TTL_MS) {
    drafts.delete(draftKey(ctx));
    return null;
  }
  return d;
}

function sweepDrafts(): void {
  const now = Date.now();
  for (const [key, d] of drafts) if (now - d.at > DRAFT_TTL_MS) drafts.delete(key);
}

/** Tests only. */
export function clearDrafts(): void {
  drafts.clear();
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

/** Spaces collapsed and trimmed, as SQL's elemental__project_name does. */
export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim();
}

export function nameModal(retry = false): APIModalInteractionResponseCallbackData {
  return {
    custom_id: cid(ACTIONS.name),
    title: retry ? COPY.modalTitleRetry : COPY.modalTitle,
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.TextInput,
            custom_id: NAME_INPUT,
            label: COPY.nameLabel,
            placeholder: COPY.namePlaceholder,
            style: TextInputStyle.Short,
            min_length: NAME_MIN,
            max_length: NAME_MAX,
            required: true,
          },
        ],
      },
    ],
  };
}

type Row = APIActionRowComponent<APIComponentInMessageActionRow>;

function retryRow(): Row {
  return {
    type: ComponentType.ActionRow,
    components: [{ type: ComponentType.Button, custom_id: cid(ACTIONS.reopen), label: COPY.retryButton, style: ButtonStyle.Secondary }],
  };
}

function draftView(d: Draft) {
  const rows: Row[] = [
    {
      type: ComponentType.ActionRow,
      components: [
        {
          type: ComponentType.StringSelect,
          custom_id: cid(ACTIONS.element),
          placeholder: COPY.elementPlaceholder,
          min_values: 1,
          max_values: 1,
          options: ELEMENTS.map((e) => ({ label: COPY.elementOption(e), value: e, default: d.element === e })),
        },
      ],
    },
    {
      type: ComponentType.ActionRow,
      components: [
        {
          type: ComponentType.UserSelect,
          custom_id: cid(ACTIONS.members),
          placeholder: COPY.membersPlaceholder,
          min_values: MIN_INVITEES,
          max_values: MAX_INVITEES,
          default_values: d.invitees.map((id) => ({ id, type: "user" as never })),
        },
      ],
    },
    {
      type: ComponentType.ActionRow,
      components: [
        {
          type: ComponentType.Button,
          custom_id: cid(ACTIONS.create),
          label: COPY.createButton,
          style: ButtonStyle.Primary,
          disabled: !d.element || d.invitees.length < MIN_INVITEES,
        },
      ],
    },
  ];
  return { content: COPY.draft(d.name, d.element, d.invitees), components: rows };
}

function inviteRow(teamId: string, inviteeId: string, element: ElementKey, n: number | null): Row {
  const label = (text: string) => (n === null ? text : `${text} ${n}`);
  return {
    type: ComponentType.ActionRow,
    components: [
      { type: ComponentType.Button, custom_id: cid(ACTIONS.accept, teamId, inviteeId, element), label: label(COPY.acceptButton), style: ButtonStyle.Success },
      { type: ComponentType.Button, custom_id: cid(ACTIONS.decline, teamId, inviteeId, element), label: label(COPY.declineButton), style: ButtonStyle.Secondary },
    ],
  };
}

/** One open invite, as elemental_bot_invites_for returns it. */
export interface OpenInvite {
  team_id: string;
  project_name: string;
  element: ElementKey;
  creator_id: string | null;
  expires_at: string;
}

function unixSeconds(iso: string): number | null {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null;
}

/**
 * The private list behind /team invites: one line and one Accept/Decline row
 * per open invite. Only the invitee ever sees it (an ephemeral reply), so the
 * creator's mention and the project name never reach a channel.
 */
export function invitesView(inviteeId: string, invites: readonly OpenInvite[], lead: string | null = null) {
  const lines = lead ? [lead] : [];
  const shown = invites.slice(0, MAX_INVITES_SHOWN);
  if (!shown.length) {
    lines.push(COPY.noInvites);
    return { content: lines.join("\n"), components: [] as Row[] };
  }
  const numbered = shown.length > 1;
  lines.push(COPY.invitesHeader);
  shown.forEach((inv, k) =>
    lines.push(
      COPY.inviteLine({
        n: numbered ? k + 1 : null,
        creatorId: inv.creator_id && isSnowflake(inv.creator_id) ? inv.creator_id : null,
        name: inv.project_name,
        element: inv.element,
        expiresAt: unixSeconds(inv.expires_at),
      })
    )
  );
  return {
    content: lines.join("\n"),
    components: shown.map((inv, k) => inviteRow(inv.team_id, inviteeId, inv.element, numbered ? k + 1 : null)),
  };
}

/** The person's own open invites in this guild's edition (read only). */
async function openInvites(ctx: Pick<ElCtx, "api" | "guildId" | "userId">): Promise<OpenInvite[]> {
  const list = await ctx.api.call<unknown>("elemental_bot_invites_for", ctx.guildId, ctx.userId);
  if (!Array.isArray(list)) return [];
  return list.filter(
    (x): x is OpenInvite =>
      !!x && typeof x === "object" && isUuid((x as OpenInvite).team_id) && isElement((x as OpenInvite).element) && typeof (x as OpenInvite).project_name === "string"
  );
}

// ---------------------------------------------------------------------------
// Checks before any write
// ---------------------------------------------------------------------------

/** A refusal shown to the person; nothing was written. */
class Refusal extends Error {
  constructor(
    public readonly text: string,
    public readonly retry = false
  ) {
    super("refused");
    this.name = "Refusal";
  }
}

function checkName(name: string): void {
  if (name.length < NAME_MIN || name.length > NAME_MAX) throw new Refusal(COPY.nameLength, true);
  // The matched text is never echoed or logged; the form names the field.
  if (!refusePii({ project_name: name }).ok) throw new Refusal(COPY.namePii, true);
}

/** Teammates other than the creator, deduplicated, 1-4 of them. */
export function checkInvitees(creatorId: string, invitees: readonly string[]): string[] {
  const others = [...new Set(invitees)].filter((id) => id !== creatorId);
  if (others.some((id) => !isSnowflake(id))) throw new Refusal(COPY.teamSize);
  if (others.length < MIN_INVITEES || others.length > MAX_INVITEES) throw new Refusal(COPY.teamSize);
  return others;
}

interface MemberJson {
  member_id: string;
  is_staff?: boolean;
  team: TeamJson | null;
}

/** The clicker holds a staff role: staff never create, join or accept a team. */
function refuseStaff(ctx: Pick<ElCtx, "memberRoleIds" | "settings">): void {
  if (isStaff(ctx.memberRoleIds, ctx.settings)) throw new Refusal(COPY.staffNoTeam);
}

/**
 * Reads only: creator and every invitee claimed, not staff and on no live
 * team. Returns the staff ids found (empty when it returns at all), for SQL.
 */
async function checkPeople(ctx: ElCtx, invitees: readonly string[]): Promise<string[]> {
  const me = await ctx.api.call<MemberJson | null>("elemental_bot_member_get", ctx.guildId, ctx.userId);
  if (!me) throw new Refusal(teamErrorText("not_claimed")!);
  if (me.is_staff) throw new Refusal(COPY.staffNoTeam);
  if (me.team) throw new Refusal(teamErrorText("already_teamed")!);
  for (const id of invitees) {
    const m = await ctx.api.call<MemberJson | null>("elemental_bot_member_get", ctx.guildId, id);
    if (!m) throw new Refusal(teamErrorText("invitee_not_claimed", id)!);
    if (m.is_staff) throw new Refusal(teamErrorText("staff_member", id)!);
    if (m.team) throw new Refusal(teamErrorText("invitee_teamed", id)!);
  }
  const staff = await staffIdsAmong(ctx.rt, ctx.guildId, ctx.settings, invitees);
  if (staff.length) throw new Refusal(teamErrorText("staff_member", staff[0])!);
  return staff;
}

/** Shows a refusal or a known SQL code; anything else goes to the wrapper. */
async function answerRefusal(i: ComponentOrModal | ChatInputCommandInteraction, error: unknown): Promise<boolean> {
  if (error instanceof Refusal) {
    if (error.retry) await say(i, { content: error.text, components: [retryRow()] });
    else await notify(i, error.text);
    return true;
  }
  if (error instanceof ElementalError) {
    const text = teamErrorText(error.code, isSnowflake(error.detail) ? error.detail : undefined);
    if (text) {
      const retry = error.code === "pii" || error.code === "bad_project_name";
      if (retry) await say(i, { content: text, components: [retryRow()] });
      else await notify(i, text);
      return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

async function openForm(i: ChatInputCommandInteraction | MessageComponentInteraction, ctx: ElCtx, retry: boolean): Promise<void> {
  requirePaid(ctx);
  if (isStaff(ctx.memberRoleIds, ctx.settings)) {
    await notify(i, COPY.staffNoTeam);
    return;
  }
  const refusal = windowRefusal(ctx.settings);
  if (refusal) {
    await notify(i, refusal);
    return;
  }
  await i.showModal(nameModal(retry));
}

async function onName(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  requirePaid(ctx);
  if (isStaff(ctx.memberRoleIds, ctx.settings)) return notify(i, COPY.staffNoTeam);
  const refusal = windowRefusal(ctx.settings);
  if (refusal) return notify(i, refusal);
  if (!i.isModalSubmit()) return;
  try {
    const name = cleanName(i.fields.getTextInputValue(NAME_INPUT) ?? "");
    checkName(name);
    sweepDrafts();
    const previous = getDraft(ctx);
    const draft: Draft = {
      name,
      element: previous?.element ?? elementOf(ctx.memberRoleIds, ctx.settings),
      invitees: previous?.invitees ?? [],
      at: Date.now(),
    };
    drafts.set(draftKey(ctx), draft);
    await say(i, draftView(draft));
  } catch (error) {
    if (!(await answerRefusal(i, error))) throw error;
  }
}

async function onElement(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const draft = getDraft(ctx);
  if (!draft) return say(i, { content: COPY.draftGone, components: [] });
  const value = i.isStringSelectMenu() ? i.values[0] : undefined;
  if (!isElement(value)) return notify(i, COPY.needElement);
  draft.element = value;
  draft.at = Date.now();
  await say(i, draftView(draft));
}

async function onMembers(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const draft = getDraft(ctx);
  if (!draft) return say(i, { content: COPY.draftGone, components: [] });
  if (!i.isUserSelectMenu()) return;
  if (i.users.some((u) => u.bot)) return notify(i, COPY.noBots);
  draft.invitees = i.values.filter((id) => id !== ctx.userId).slice(0, 10);
  draft.at = Date.now();
  await say(i, draftView(draft));
}

async function onCreate(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const draft = getDraft(ctx);
  if (!draft) return say(i, { content: COPY.draftGone, components: [] });
  try {
    requirePaid(ctx);
    refuseStaff(ctx);
    const refusal = windowRefusal(ctx.settings);
    if (refusal) throw new Refusal(refusal);
    checkName(draft.name);
    if (!draft.element) throw new Refusal(COPY.needElement);
    const invitees = checkInvitees(ctx.userId, draft.invitees);
    const staffIds = await checkPeople(ctx, invitees);

    const team = await ctx.api.call<TeamJson & { repeated?: boolean }>(
      "elemental_bot_team_create",
      ctx.guildId,
      ctx.userId,
      draft.name,
      draft.element,
      invitees,
      staffIds
    );
    drafts.delete(draftKey(ctx));
    // Nothing is posted: each teammate sees the invite only in their own /team invites.
    await say(i, { content: COPY.created({ name: team.project_name, invitees }), components: [] });
  } catch (error) {
    if (!(await answerRefusal(i, error))) throw error;
  }
}

/** Codes after which the invite can never be answered again: its buttons go. */
const CLOSED_CODES = new Set(["team_not_found", "team_archived", "invite_closed", "invite_expired", "team_full", "already_teamed"]);

async function closeInvite(i: ComponentOrModal, content: string): Promise<void> {
  if (!i.isMessageComponent()) return;
  await i.editReply({ content, components: [], allowedMentions: { parse: [] } }).catch(() => undefined);
}

/** /team invites: the person's open invites, in a reply only they see. */
async function showInvites(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  requirePaid(ctx);
  if (isStaff(ctx.memberRoleIds, ctx.settings)) return notify(i, COPY.staffNoTeam);
  await say(i, invitesView(ctx.userId, await openInvites(ctx)));
}

async function onAnswer(i: ComponentOrModal, ctx: ElCtx, args: string[], accept: boolean): Promise<void> {
  const [teamId, inviteeId, elementArg] = args;
  // Only the invitee's click counts: anyone else gets a private line and nothing changes.
  if (!inviteeId || ctx.userId !== inviteeId) return notify(i, COPY.notYours);
  if (!isUuid(teamId)) return notify(i, COPY.inviteClosed);
  try {
    if (!accept) {
      await ctx.api.call("elemental_bot_team_decline", ctx.guildId, teamId, ctx.userId);
      // The private list again, without the declined one, so the other invites stay answerable.
      const rest = await openInvites(ctx).catch(() => []);
      await say(i, invitesView(ctx.userId, rest, COPY.declined));
      return;
    }
    // A staff member never joins a team, whoever invited them; SQL refuses too.
    const staff = isStaff(ctx.memberRoleIds, ctx.settings);
    if (staff) throw new Refusal(COPY.staffNoTeam);
    let element: ElementKey | null = isElement(elementArg) ? elementArg : null;
    if (!element) {
      const team = await ctx.api.call<TeamJson | null>("elemental_bot_team_get", ctx.guildId, teamId);
      element = team && isElement(team.element) ? team.element : null;
    }
    const slots = element ? candidateSlots(element) : [];
    const team = await ctx.api.call<TeamJson & { activated: boolean; joined: boolean; repeated: boolean }>(
      "elemental_bot_team_accept",
      ctx.guildId,
      teamId,
      ctx.userId,
      slots,
      staff
    );
    // Joining a team closes the person's other invites, so the private list closes too.
    if (team.activated) {
      void onTeamLive(ctx.rt, ctx.guildId, ctx.settings.edition, team);
      await closeInvite(i, COPY.activated(team.slot ?? 0));
    } else if (team.joined || (team.repeated && team.slot)) {
      void enqueueTeamChannel(ctx.rt, ctx.guildId, team.team_id);
      await closeInvite(i, COPY.joined(team.slot));
    } else {
      await closeInvite(i, COPY.acceptedWaiting);
    }
  } catch (error) {
    if (error instanceof ElementalError && CLOSED_CODES.has(error.code)) {
      await closeInvite(i, COPY.inviteClosed);
    }
    if (!(await answerRefusal(i, error))) throw error;
  }
}

export const feature: ElementalFeature = {
  name: "teams",
  commands: [
    {
      name: CMD,
      description: COPY.commandDescription,
      options: [
        { type: ApplicationCommandOptionType.Subcommand, name: SUB_CREATE, description: COPY.createDescription },
        { type: ApplicationCommandOptionType.Subcommand, name: SUB_INVITES, description: COPY.invitesDescription },
      ],
    },
  ],
  commandHandlers: {
    [`${CMD} ${SUB_CREATE}`]: { ack: "modal", run: (i, ctx) => openForm(i, ctx, false) },
    [`${CMD} ${SUB_INVITES}`]: { ack: "ephemeral", run: (i, ctx) => showInvites(i, ctx) },
  },
  actions: {
    [ACTIONS.reopen]: {
      ack: "modal",
      run: async (i, ctx) => {
        if (i.isMessageComponent()) await openForm(i, ctx, true);
      },
    },
    [ACTIONS.name]: { ack: "ephemeral", run: (i, ctx) => onName(i, ctx) },
    [ACTIONS.element]: { ack: "update", run: (i, ctx) => onElement(i, ctx) },
    [ACTIONS.members]: { ack: "update", run: (i, ctx) => onMembers(i, ctx) },
    [ACTIONS.create]: { ack: "update", run: (i, ctx) => onCreate(i, ctx) },
    [ACTIONS.accept]: { ack: "update", run: (i, ctx, args) => onAnswer(i, ctx, args, true) },
    [ACTIONS.decline]: { ack: "update", run: (i, ctx, args) => onAnswer(i, ctx, args, false) },
  },
  start(rt) {
    // Teams that went live before a restart (or whose channel failed) get their channel now, then every few minutes.
    const sweep = () => void sweepPendingTeams(rt).catch(() => undefined);
    // The module starts before login: the first sweep waits for the gateway (the bot's own id, the channel cache).
    const client = rt.client as Partial<Pick<Client, "isReady" | "once">>;
    // Web team joins, leaves and renames reach the island every 30 minutes until team changes close (webTeamSync.ts).
    const onReady: (() => void)[] = [sweep];
    const stopWebSync = startWebTeamSync(rt, { whenReady: (run) => void onReady.push(run) });
    const ready = () => onReady.forEach((run) => run());
    if (typeof client.isReady === "function" && !client.isReady() && typeof client.once === "function") {
      client.once(Events.ClientReady, ready);
    } else {
      ready();
    }
    const timer = setInterval(sweep, SWEEP_INTERVAL_MS);
    timer.unref?.();
    // Who left the server or changed staff role or Paid: no member events reach the bot, so look (one run at a time).
    let auditing = false;
    const audit = () => {
      if (auditing) return;
      auditing = true;
      void auditTeamChannels(rt)
        .catch(() => undefined)
        .finally(() => {
          auditing = false;
        });
    };
    const auditTimer = setInterval(audit, AUDIT_INTERVAL_MS);
    auditTimer.unref?.();
    return () => {
      clearInterval(timer);
      clearInterval(auditTimer);
      void stopWebSync();
    };
  },
};
