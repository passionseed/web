/**
 * @jest-environment node
 */
import { ApplicationCommandType, InteractionContextType, MessageFlags, PermissionFlagsBits, type Client } from "discord.js";

import type { ElementalApi } from "../api";
import { createEvents, createSettingsCache, SETTINGS_FN, type ElementalFeature, type ElementalRuntime } from "../context";
import { COMMON } from "../copy/common";
import { TEAM_LOOKUP } from "../copy/teamlookup";
import { handleElementalInteraction } from "../index";
import { createKeyedQueue } from "../queue";
import { FEATURES, MAX_USER_COMMANDS, buildRegistry, registry } from "../registry";
import {
  LOOKUP_BUDGET,
  LOOKUP_FN,
  TEAM_BOARDS_URL,
  TEAM_LOOKUP_COMMAND,
  feature,
  lookupText,
  type LookupReply,
} from "../features/teamlookup";

// Made-up snowflakes and UUIDs only, no names.
const GUILD = "100000000000000001";
const STAFFER = "210000000000000001";
const TARGET = "220000000000000001";
const ROLE = {
  host: "300000000000000001",
  helper: "300000000000000002",
  mentor: "300000000000000003",
  judge: "300000000000000004",
  safety: "300000000000000005",
  paid: "300000000000000006",
};
const M = ["230000000000000001", "230000000000000002", "230000000000000003"];
const CHAN = "700000000000000001";
const VOICE = "700000000000000002";

const TEAM: LookupReply = {
  claimed: true,
  is_staff: false,
  team: { slot: 7, element: "water", project_name: "Rain *Lab*", channel_id: CHAN, voice_channel_id: VOICE, member_ids: M },
  mentor: { accepted: 2, next: { slot: "2026-12-08T03:00:00Z", mentor_name: "Mentor A", status: "confirmed", room: 3 } },
  testers: 4,
  board_edited_at: "2026-12-07T10:00:00Z",
  handin_at: null,
  handin_late: false,
};

function setup(reply: LookupReply | null = TEAM) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const api: ElementalApi = {
    call: jest.fn(async (fn: string, ...args: unknown[]) => {
      calls.push({ fn, args });
      if (fn === SETTINGS_FN) return { edition: "elemental-2026", edition_kind: "event", tester_cap: 10, roles: ROLE };
      if (fn === LOOKUP_FN) return reply;
      throw new Error(`unexpected ${fn}`);
    }) as ElementalApi["call"],
    rows: jest.fn(async () => []) as ElementalApi["rows"],
  };
  const rt: ElementalRuntime = {
    client: {} as Client,
    api,
    env: { guildIds: [GUILD], databaseUrl: "postgresql://stub", cardUrl: null, cardSecret: null },
    settings: createSettingsCache(api),
    queues: {
      channels: createKeyedQueue("channels", { sleep: async () => undefined, onRetry: () => undefined }),
      canvas: createKeyedQueue("canvas", { sleep: async () => undefined, onRetry: () => undefined }),
    },
    events: createEvents(),
    connected: () => true,
  } as ElementalRuntime;
  return { rt, calls };
}

type Sent = { how: string; payload: unknown }[];

/** A right-click > Apps interaction on a member. */
function userCommand(o: { roles?: string[]; target?: string; bot?: boolean; name?: string } = {}) {
  const sent: Sent = [];
  const i: Record<string, unknown> = {
    guildId: GUILD,
    channelId: CHAN,
    user: { id: STAFFER },
    member: { roles: o.roles ?? [ROLE.host] },
    commandName: o.name ?? TEAM_LOOKUP_COMMAND,
    targetUser: { id: o.target ?? TARGET, bot: o.bot ?? false },
    deferred: false,
    replied: false,
    inGuild: () => true,
    isAutocomplete: () => false,
    isChatInputCommand: () => false,
    isMessageComponent: () => false,
    isModalSubmit: () => false,
    isUserContextMenuCommand: () => true,
    deferReply: jest.fn(async (p: unknown) => {
      i.deferred = true;
      sent.push({ how: "deferReply", payload: p });
    }),
    reply: jest.fn(async (p: unknown) => {
      i.replied = true;
      sent.push({ how: "reply", payload: p });
    }),
    editReply: jest.fn(async (p: unknown) => void sent.push({ how: "editReply", payload: p })),
    followUp: jest.fn(async (p: unknown) => void sent.push({ how: "followUp", payload: p })),
    deleteReply: jest.fn(async () => undefined),
  };
  return { i: i as never, sent };
}

const reg = buildRegistry([feature]);
const last = (sent: Sent) => sent.filter((s) => s.how !== "deferReply").at(-1)?.payload as { content?: string; allowedMentions?: unknown };

async function rightClick(rt: ElementalRuntime, o: Parameters<typeof userCommand>[0] = {}, r = reg) {
  const made = userCommand(o);
  await handleElementalInteraction(rt, made.i, r);
  return made;
}

describe("registry: user context-menu commands", () => {
  test("builds ทีมของคนนี้ as a guild-only user command, staff-visible, no description", () => {
    expect(reg.commands).toEqual([]);
    expect(reg.contextMenus).toEqual([
      {
        name: TEAM_LOOKUP_COMMAND,
        type: ApplicationCommandType.User,
        contexts: [InteractionContextType.Guild],
        default_member_permissions: PermissionFlagsBits.ManageEvents.toString(),
      },
    ]);
    expect(reg.userCommands.get(TEAM_LOOKUP_COMMAND)).toBeDefined();
    expect([...TEAM_LOOKUP_COMMAND].length).toBeLessThanOrEqual(32);
  });

  test("the real registry includes it, and refuses duplicates and more than Discord allows", () => {
    expect(registry().contextMenus.map((c) => c.name)).toContain(TEAM_LOOKUP_COMMAND);
    expect(buildRegistry(FEATURES).userCommands.has(TEAM_LOOKUP_COMMAND)).toBe(true);
    const twin: ElementalFeature = { name: "twin", userCommands: feature.userCommands };
    expect(() => buildRegistry([feature, twin])).toThrow(/Duplicate elemental user command/);
    const many: ElementalFeature = {
      name: "many",
      userCommands: Object.fromEntries(Array.from({ length: MAX_USER_COMMANDS + 1 }, (_, n) => [`c${n}`, feature.userCommands![TEAM_LOOKUP_COMMAND]])),
    };
    expect(() => buildRegistry([many])).toThrow(/Discord allows/);
  });
});

describe("dispatch and gate", () => {
  test.each([
    ["host", ROLE.host],
    ["safety", ROLE.safety],
    ["helper", ROLE.helper],
    ["mentor", ROLE.mentor],
  ])("%s gets the team, ephemeral, with the actor and target sent to SQL", async (_, role) => {
    const { rt, calls } = setup();
    const { sent } = await rightClick(rt, { roles: [role] });
    expect(sent[0]).toEqual({ how: "deferReply", payload: { flags: MessageFlags.Ephemeral } });
    expect(last(sent).content).toContain("ทีม 07");
    expect(calls.find((c) => c.fn === LOOKUP_FN)?.args).toEqual([GUILD, STAFFER, TARGET]);
  });

  test.each([
    ["a judge alone", [ROLE.judge]],
    ["a student", [ROLE.paid]],
    ["no roles", []],
  ])("%s is refused before any lookup", async (_, roles) => {
    const { rt, calls } = setup();
    const { sent } = await rightClick(rt, { roles });
    expect(sent[0].how).toBe("deferReply");
    expect(last(sent).content).toBe(COMMON.staffOnly);
    expect(calls.some((c) => c.fn === LOOKUP_FN)).toBe(false);
  });

  test("a bot target gets one line, no lookup", async () => {
    const { rt, calls } = setup();
    const { sent } = await rightClick(rt, { bot: true });
    expect(last(sent).content).toBe(TEAM_LOOKUP.bot);
    expect(calls.some((c) => c.fn === LOOKUP_FN)).toBe(false);
  });

  test("an unknown user command answers not available instead of timing out", async () => {
    const { rt } = setup();
    const { sent } = await rightClick(rt, { name: "other" });
    expect(last(sent).content).toBe(COMMON.notAvailable);
  });

  test("mentions in the answer never ping", async () => {
    const { rt } = setup();
    const { sent } = await rightClick(rt);
    expect(last(sent).allowedMentions).toEqual({ parse: [] });
    expect(last(sent).content).toContain(`<@${M[0]}>`);
  });
});

describe("lookupText", () => {
  test("a team member: team, rooms, members, mentor, testers, board, hand-in, link", () => {
    const text = lookupText(TARGET, TEAM, 10);
    expect(text).toContain("**ทีม 07 · Rain \\*Lab\\***");
    expect(text).toContain("ธาตุน้ำ");
    expect(text).toContain(`<#${CHAN}>`);
    expect(text).toContain(`<#${VOICE}>`);
    expect(text).toContain(`สมาชิก 3 คน: <@${M[0]}> <@${M[1]}> <@${M[2]}>`);
    expect(text).toContain("นัด Mentor ที่ตอบรับแล้ว 2 นัด");
    expect(text).toContain("Mentor A");
    expect(text).toContain("ตอบรับแล้ว ห้อง 3");
    expect(text).toContain("4/10");
    expect(text).toContain(`<t:${Date.parse("2026-12-07T10:00:00Z") / 1000}:R>`);
    expect(text).toContain(TEAM_LOOKUP.notHandedIn);
    expect(text).toContain(`<${TEAM_BOARDS_URL}?el=water>`);
    expect(text).not.toMatch(/—/);
  });

  test("hand-in late and no talk to come", () => {
    const text = lookupText(TARGET, { ...TEAM, mentor: { accepted: 0, next: null }, handin_at: "2026-12-09T05:00:00Z", handin_late: true }, 10);
    expect(text).toContain(TEAM_LOOKUP.mentorNone);
    expect(text).toContain("(ส่งช้า)");
  });

  test("staff, not on a team, not claimed: one line each", () => {
    expect(lookupText(TARGET, { claimed: true, is_staff: true, team: null }, 10)).toBe(TEAM_LOOKUP.staff(TARGET));
    expect(lookupText(TARGET, { claimed: true, is_staff: false, team: null }, 10)).toBe(TEAM_LOOKUP.noTeam(TARGET));
    expect(lookupText(TARGET, { claimed: false }, 10)).toBe(TEAM_LOOKUP.notClaimed(TARGET));
    expect(lookupText(TARGET, null, 10)).toBe(TEAM_LOOKUP.notClaimed(TARGET));
  });

  test("fields outside the allowlist never reach Discord; bad ids are dropped", () => {
    const leaky = {
      ...TEAM,
      registration_id: "00000000-0000-4000-8000-00000000aa01",
      school: "Made-up School",
      team: { ...TEAM.team, member_ids: [...M, "not-an-id"], full_name: "Made Up Name" },
    } as unknown as LookupReply;
    const text = lookupText(TARGET, leaky, 10);
    expect(text).not.toContain("aa01");
    expect(text).not.toContain("Made-up School");
    expect(text).not.toContain("Made Up Name");
    expect(text).not.toContain("not-an-id");
  });

  test("stays under Discord's cap with long names", () => {
    const long = { ...TEAM, team: { ...TEAM.team, project_name: "ก".repeat(5000) }, mentor: { accepted: 1, next: { ...TEAM.mentor!.next!, mentor_name: "M".repeat(5000) } } };
    expect(lookupText(TARGET, long, 10).length).toBeLessThanOrEqual(LOOKUP_BUDGET);
  });
});
