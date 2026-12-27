/**
 * @jest-environment node
 */
import type { Client } from "discord.js";

import { ElementalError, type ElementalApi } from "../api";
import { createEvents, createSettingsCache, SETTINGS_FN, type ElementalRuntime } from "../context";
import { SHIFT_HIGH } from "../copy/shiftHigh";
import {
  BRANCH_ACTION,
  CARD_SUB,
  EVIDENCE_ACTION,
  GRANT_ACTION,
  GRANT_FN,
  LEVEL_ACTION,
  LINK_URL,
  LOOKUP_COMMAND,
  MINE_ACTION,
  SKILL_ACTION,
  STUDENT_ACTION,
  VIEW_FN,
  branchPicker,
  cardMessage,
  feature,
  levelPicker,
  progressText,
  skillPicker,
  toView,
  type ViewReply,
} from "../features/shifthigh";
import { cid } from "../ids";
import { handleElementalInteraction } from "../index";
import { createKeyedQueue } from "../queue";
import { buildRegistry, registry } from "../registry";
import { BRANCHES, SKILLS, skillById } from "../../../../lib/content/shift-high";

// Made-up snowflakes only, no names.
const GUILD = "100000000000000001";
const MENTOR = "210000000000000001";
const STUDENT = "220000000000000001";
const CHAN = "700000000000000001";
const SKILL = SKILLS[0];

const LINKED_MENTOR: ViewReply = { linked: true, mentor: true, target_linked: true, station: 2, levels: { [SKILL.id]: 1 } };

type Views = (viewer: string, target: string) => unknown;

function setup(views: Views, grant: () => unknown = () => ({ granted: true })) {
  const calls: { fn: string; args: unknown[] }[] = [];
  const posts: { route: string; body: unknown }[] = [];
  const api: ElementalApi = {
    call: jest.fn(async (fn: string, ...args: unknown[]) => {
      calls.push({ fn, args });
      if (fn === SETTINGS_FN) return { edition: "elemental-2026", edition_kind: "event", roles: {} };
      if (fn === VIEW_FN) return views(args[1] as string, args[2] as string);
      if (fn === GRANT_FN) return grant();
      throw new Error(`unexpected ${fn}`);
    }) as ElementalApi["call"],
    rows: jest.fn(async () => []) as ElementalApi["rows"],
  };
  const client = {
    rest: { post: jest.fn(async (route: string, opts: { body: unknown }) => void posts.push({ route, body: opts.body })) },
  } as unknown as Client;
  const rt = {
    client,
    api,
    env: { guildIds: [GUILD], databaseUrl: "postgresql://stub", cardUrl: null, cardSecret: null },
    settings: createSettingsCache(api),
    queues: {
      channels: createKeyedQueue("channels", { sleep: async () => undefined, onRetry: () => undefined }),
      canvas: createKeyedQueue("canvas", { sleep: async () => undefined, onRetry: () => undefined }),
    },
    events: createEvents(),
    connected: () => true,
  } as unknown as ElementalRuntime;
  return { rt, calls, posts };
}

type Kind = "button" | "string" | "user" | "modal";
type Sent = { how: string; payload: unknown }[];

/** A button, select menu or modal submit on a message, from `user`. */
function component(customId: string, o: { kind?: Kind; values?: string[]; user?: string; evidence?: string; targetBot?: boolean } = {}) {
  const kind = o.kind ?? "button";
  const sent: Sent = [];
  const i: Record<string, unknown> = {
    guildId: GUILD,
    channelId: CHAN,
    customId,
    user: { id: o.user ?? MENTOR },
    member: { roles: [] },
    values: o.values ?? [],
    users: { first: () => ({ bot: o.targetBot ?? false }) },
    fields: { getTextInputValue: () => o.evidence ?? "" },
    deferred: false,
    replied: false,
    inGuild: () => true,
    isAutocomplete: () => false,
    isChatInputCommand: () => false,
    isUserContextMenuCommand: () => false,
    isMessageComponent: () => kind !== "modal",
    isModalSubmit: () => kind === "modal",
    isFromMessage: () => true,
    isButton: () => kind === "button",
    isStringSelectMenu: () => kind === "string",
    isUserSelectMenu: () => kind === "user",
    deferReply: jest.fn(async (p: unknown) => {
      i.deferred = true;
      sent.push({ how: "deferReply", payload: p });
    }),
    deferUpdate: jest.fn(async () => {
      i.deferred = true;
      sent.push({ how: "deferUpdate", payload: null });
    }),
    showModal: jest.fn(async (m: unknown) => {
      i.replied = true;
      sent.push({ how: "showModal", payload: m });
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
type Msg = { content?: string; components?: { components: Record<string, unknown>[] }[] };
const last = (sent: Sent) => sent.filter((s) => !s.how.startsWith("defer")).at(-1) as { how: string; payload: Msg } | undefined;
const json = (v: unknown) => JSON.stringify(v);

async function press(rt: ElementalRuntime, customId: string, o: Parameters<typeof component>[1] = {}) {
  const made = component(customId, o);
  await handleElementalInteraction(rt, made.i, reg);
  return made;
}

describe("registry", () => {
  test("the real registry has the card tool, the right-click lookup and every step", () => {
    const real = registry();
    const el = real.commands.find((c) => c.name === "el");
    expect(el?.options?.map((o) => o.name)).toContain(CARD_SUB);
    expect(real.contextMenus.map((c) => c.name)).toContain(LOOKUP_COMMAND);
    for (const action of [MINE_ACTION, GRANT_ACTION, STUDENT_ACTION, BRANCH_ACTION, SKILL_ACTION, LEVEL_ACTION, EVIDENCE_ACTION]) {
      expect(real.actions.has(action)).toBe(true);
    }
    expect([...LOOKUP_COMMAND].length).toBeLessThanOrEqual(32);
  });

  test("every custom id fits Discord's 100 characters, even for the longest skill id", () => {
    const longest = [...SKILLS].sort((a, b) => b.id.length - a.id.length)[0];
    expect(() => cid(EVIDENCE_ACTION, "12345678901234567890", longest.id, 6)).not.toThrow();
    expect(() => cid(LEVEL_ACTION, "12345678901234567890", longest.id)).not.toThrow();
  });

  test("the pickers stay inside Discord's limits", () => {
    expect(BRANCHES.length).toBeLessThanOrEqual(25);
    for (const branch of BRANCHES) {
      const picker = skillPicker(STUDENT, branch.id, {});
      expect(picker).not.toBeNull();
      const options = picker!.components[0].components[0] as { options: { label: string; description: string }[] };
      expect(options.options.length).toBeGreaterThan(0);
      for (const o of options.options) {
        expect(o.label.length).toBeLessThanOrEqual(100);
        expect(o.description.length).toBeLessThanOrEqual(100);
      }
    }
    for (const skill of SKILLS) {
      const picker = levelPicker(STUDENT, skill, 0);
      expect(picker.content.length).toBeLessThanOrEqual(2000);
      const select = picker.components[0].components[0] as { options: { label: string; description: string; default: boolean }[] };
      expect(select.options.filter((o) => o.default)).toHaveLength(1);
      for (const o of select.options) expect(o.label.length).toBeLessThanOrEqual(100);
    }
    expect(json(branchPicker(STUDENT))).toContain(cid(BRANCH_ACTION, STUDENT));
  });
});

describe("toView and progressText", () => {
  test("drops unknown skills and caps levels at the skill's max", () => {
    const v = toView({ linked: true, mentor: false, target_linked: true, station: 3, levels: { [SKILL.id]: 99, "not-a-skill": 2, [SKILLS[1].id]: "2" } });
    expect(v.levels).toEqual({ [SKILL.id]: SKILL.levels.length });
    expect(toView(null)).toEqual({ linked: false, mentor: false, target_linked: null, station: null, levels: {} });
  });

  test("lists every branch, the station and a total, and nothing but skill names and levels", () => {
    const text = progressText({ ...LINKED_MENTOR, levels: { [SKILL.id]: 2 } }, { self: true });
    for (const b of BRANCHES) expect(text).toContain(b.name);
    expect(text).toContain(SHIFT_HIGH.skillPart(SKILL.name, 2, SKILL.levels.length));
    expect(text).toContain("สถานี 2");
    expect(text).toContain(SHIFT_HIGH.total(2, 1, SKILLS.length));
    expect(progressText({ ...LINKED_MENTOR, station: null }, { self: true })).toContain(SHIFT_HIGH.noStation);
  });

  test("the card has the three buttons and pings nobody", () => {
    const card = cardMessage();
    expect(json(card)).toContain(cid(MINE_ACTION));
    expect(json(card)).toContain(cid(GRANT_ACTION));
    expect(card.allowed_mentions).toEqual({ parse: [] });
  });
});

describe("my skills", () => {
  test("not linked: the link page and a button to look again", async () => {
    const { rt } = setup(() => ({ linked: false, mentor: false }));
    const { sent } = await press(rt, cid(MINE_ACTION), { user: STUDENT });
    expect(sent[0]).toEqual({ how: "deferReply", payload: expect.objectContaining({ flags: expect.anything() }) });
    const msg = last(sent)!.payload;
    expect(msg.content).toBe(SHIFT_HIGH.notLinked);
    expect(json(msg)).toContain(LINK_URL);
    expect(json(msg)).toContain(cid(MINE_ACTION));
  });

  test("linked: asks about themselves only, privately", async () => {
    const { rt, calls } = setup(() => ({ ...LINKED_MENTOR, mentor: false }));
    const { sent } = await press(rt, cid(MINE_ACTION), { user: STUDENT });
    expect(calls.find((c) => c.fn === VIEW_FN)?.args).toEqual([GUILD, STUDENT, STUDENT]);
    expect(last(sent)!.payload.content).toContain(SHIFT_HIGH.mineTitle);
  });
});

describe("granting a level", () => {
  test("a student who is not a mentor is refused at the start", async () => {
    const { rt } = setup(() => ({ linked: true, mentor: false, target_linked: true, levels: {} }));
    const { sent } = await press(rt, cid(GRANT_ACTION), { user: STUDENT });
    expect(last(sent)!.payload.content).toBe(SHIFT_HIGH.notMentor);
  });

  test("a forged step from a non-mentor gets the refusal too", async () => {
    const { rt } = setup(() => ({ linked: true, mentor: false, target_linked: null, levels: {} }));
    const { sent } = await press(rt, cid(BRANCH_ACTION, STUDENT), { kind: "string", values: [BRANCHES[0].id], user: STUDENT });
    expect(last(sent)!.payload.content).toBe(SHIFT_HIGH.notMentor);
  });

  test("a student with no account: the mentor is told, and picks again", async () => {
    const { rt } = setup(() => ({ linked: true, mentor: true, target_linked: false, levels: {} }));
    const { sent } = await press(rt, cid(STUDENT_ACTION), { kind: "user", values: [STUDENT] });
    const msg = last(sent)!.payload;
    expect(msg.content).toBe(SHIFT_HIGH.studentNotLinked(STUDENT));
    expect(json(msg)).toContain(cid(STUDENT_ACTION));
  });

  test("the whole flow: student, branch, skill, level, evidence, then a public level-up with no evidence", async () => {
    const { rt, calls, posts } = setup(() => LINKED_MENTOR);

    let step = await press(rt, cid(GRANT_ACTION));
    expect(last(step.sent)!.payload.content).toBe(SHIFT_HIGH.pickStudent);

    step = await press(rt, cid(STUDENT_ACTION), { kind: "user", values: [STUDENT] });
    expect(step.sent[0].how).toBe("deferUpdate");
    expect(json(last(step.sent)!.payload)).toContain(cid(BRANCH_ACTION, STUDENT));

    step = await press(rt, cid(BRANCH_ACTION, STUDENT), { kind: "string", values: [SKILL.branch] });
    expect(json(last(step.sent)!.payload)).toContain(SKILL.id);

    step = await press(rt, cid(SKILL_ACTION, STUDENT), { kind: "string", values: [SKILL.id] });
    const levels = last(step.sent)!.payload;
    expect(json(levels)).toContain(cid(LEVEL_ACTION, STUDENT, SKILL.id));

    step = await press(rt, cid(LEVEL_ACTION, STUDENT, SKILL.id), { kind: "string", values: ["2"] });
    expect(step.sent.map((s) => s.how)).toEqual(["showModal"]);
    expect(json(step.sent[0].payload)).toContain(cid(EVIDENCE_ACTION, STUDENT, SKILL.id, 2));

    const evidence = "คุยกับผู้ใช้จริง   5 คน";
    step = await press(rt, cid(EVIDENCE_ACTION, STUDENT, SKILL.id, 2), { kind: "modal", evidence });
    expect(calls.find((c) => c.fn === GRANT_FN)?.args).toEqual([GUILD, MENTOR, STUDENT, SKILL.id, 2, "คุยกับผู้ใช้จริง 5 คน"]);
    expect(posts).toHaveLength(1);
    const post = posts[0].body as { content: string; allowed_mentions: unknown };
    expect(posts[0].route).toContain(CHAN);
    expect(post.content).toBe(SHIFT_HIGH.levelUp(STUDENT, MENTOR, SKILL.name, 2, SKILL.levels.length, SKILL.levels[1].title));
    expect(post.content).not.toContain("5 คน");
    expect(post.allowed_mentions).toEqual({ users: [STUDENT] });
    expect(last(step.sent)!.payload.content).toBe(SHIFT_HIGH.granted(STUDENT, SKILL.name, 2, SKILL.levels[1].title));
  });

  test("a level the student already holds: no post", async () => {
    const { rt, posts } = setup(() => LINKED_MENTOR, () => ({ granted: false }));
    const { sent } = await press(rt, cid(EVIDENCE_ACTION, STUDENT, SKILL.id, 1), { kind: "modal", evidence: "เห็นแล้ว" });
    expect(posts).toHaveLength(0);
    expect(last(sent)!.payload.content).toBe(SHIFT_HIGH.already(STUDENT, SKILL.name, 1));
  });

  test("the database's refusals become their own lines", async () => {
    const { rt, posts } = setup(
      () => LINKED_MENTOR,
      () => {
        throw new ElementalError("not_mentor");
      }
    );
    const { sent } = await press(rt, cid(EVIDENCE_ACTION, STUDENT, SKILL.id, 1), { kind: "modal", evidence: "เห็นแล้ว" });
    expect(posts).toHaveLength(0);
    expect(json(sent)).toContain(SHIFT_HIGH.notMentor);
  });

  test("a level past the skill's max, or an unknown skill, never reaches the database", async () => {
    const { rt, calls } = setup(() => LINKED_MENTOR);
    const max = skillById(SKILL.id)!.levels.length;
    await press(rt, cid(EVIDENCE_ACTION, STUDENT, SKILL.id, max + 1), { kind: "modal", evidence: "x" });
    await press(rt, cid(EVIDENCE_ACTION, STUDENT, "no-such-skill", 1), { kind: "modal", evidence: "x" });
    expect(calls.some((c) => c.fn === GRANT_FN)).toBe(false);
  });
});
