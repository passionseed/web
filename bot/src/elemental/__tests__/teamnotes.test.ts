/**
 * @jest-environment node
 */
import { BODY_MAX, MESSAGE_MAX, feature, isPostable, postBody, postDueNotes, postFlagOn, type DueNote, type TeamNotesPorts } from "../features/teamnotes";

const NOTE = "6f1c2a9e-0b8d-4f5e-9a7c-1d2e3f4a5b6c";
const NOTE2 = "7a2d3b0f-1c9e-4a6f-8b8d-2e3f4a5b6c7d";
const TEAM = "8b3e4c1a-2d0f-4b7a-9c9e-3f4a5b6c7d8e";
const CHANNEL = "123456789012345678";
const GUILD = "223456789012345678";

const row = (over: Partial<DueNote> = {}): DueNote => ({
  note_id: NOTE,
  kind: "team",
  channel_id: CHANNEL,
  hackathon_team_id: TEAM,
  body: "ลองไปคุยกับคนใช้จริงอีก 3 คน",
  ...over,
});

function ports(rows: DueNote[], opts: { failPost?: boolean; failMark?: boolean } = {}) {
  const posts: { channelId: string; content: string; mentions: unknown }[] = [];
  const marks: string[][] = [];
  const dueSince: Date[] = [];
  const p: TeamNotesPorts = {
    due: async (_g, since) => {
      dueSince.push(since);
      return rows;
    },
    post: async (channelId, body) => {
      if (opts.failPost) throw Object.assign(new Error("x"), { code: 50013 });
      posts.push({ channelId, content: String(body.content), mentions: body.allowed_mentions });
    },
    mark: async (_g, ids) => {
      if (opts.failMark) throw new Error("db");
      marks.push(ids);
      return ids.length;
    },
  };
  return { p, posts, marks, dueSince };
}

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => undefined);
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("memos never reach Discord", () => {
  test("isPostable refuses a memo, an unknown kind and a missing kind", () => {
    expect(isPostable(row())).toBe(true);
    expect(isPostable(row({ kind: "memo" }))).toBe(false);
    expect(isPostable(row({ kind: "TEAM" }))).toBe(false);
    expect(isPostable({ ...row(), kind: undefined as unknown as string })).toBe(false);
  });

  test("a memo the database wrongly returned is neither posted nor marked", async () => {
    const { p, posts, marks } = ports([row({ note_id: NOTE2, kind: "memo", body: "เฉพาะทีมงาน: ทีมนี้ยังอ่อน" }), row()]);
    expect(await postDueNotes(p, [GUILD], new Set())).toBe(1);
    expect(posts).toHaveLength(1);
    expect(posts[0].content).not.toContain("เฉพาะทีมงาน");
    expect(marks).toEqual([[NOTE]]);
  });

  test("a row with no real channel is skipped", async () => {
    const { p, posts } = ports([row({ channel_id: null }), row({ channel_id: "general" })]);
    expect(await postDueNotes(p, [GUILD], new Set())).toBe(0);
    expect(posts).toEqual([]);
  });
});

describe("postBody", () => {
  test("quotes the note, links the notes page and pings nobody", () => {
    const body = postBody(row({ body: "@everyone ดีมาก\nบรรทัดสอง" }));
    expect(body.allowed_mentions).toEqual({ parse: [] });
    expect(body.content).toContain("> @everyone ดีมาก\n> บรรทัดสอง");
    expect(body.content).toContain(`/hackathon/elemental/team-notes/${TEAM}`);
  });

  test("escapes markdown and cuts a long note", () => {
    const body = postBody(row({ body: `**bold** ${"ก".repeat(BODY_MAX + 50)}` }));
    expect(body.content).toContain("\\*\\*bold\\*\\*");
    expect(String(body.content).length).toBeLessThan(2000);
  });

  test("a newline-heavy or markdown-heavy note still fits Discord's limit, link kept", () => {
    for (const body of ["\n".repeat(1400) + "x", "a\n".repeat(800), "*_".repeat(800)]) {
      const content = String(postBody(row({ body })).content);
      expect(content.length).toBeLessThanOrEqual(MESSAGE_MAX);
      expect(content).toContain(`/hackathon/elemental/team-notes/${TEAM}`);
    }
  });

  test("no link when the team id is not a uuid", () => {
    expect(postBody(row({ hackathon_team_id: null })).content).not.toContain("http");
  });
});

describe("postDueNotes", () => {
  test("marks each note right after its own post, and asks only for notes since the switch-on", async () => {
    const since = new Date("2026-12-08T10:00:00Z");
    const { p, posts, marks, dueSince } = ports([row(), row({ note_id: NOTE2 })]);
    expect(await postDueNotes(p, [GUILD], new Set(), since)).toBe(2);
    expect(posts.map((x) => x.channelId)).toEqual([CHANNEL, CHANNEL]);
    expect(marks).toEqual([[NOTE], [NOTE2]]);
    expect(dueSince).toEqual([since]);
  });

  test("a failed post is not marked, so it is tried again next time", async () => {
    const { p, marks } = ports([row()], { failPost: true });
    expect(await postDueNotes(p, [GUILD], new Set())).toBe(0);
    expect(marks).toEqual([]);
  });

  test("a failed mark never posts the same note twice", async () => {
    const posted = new Set<string>();
    const { p, posts } = ports([row()], { failMark: true });
    await postDueNotes(p, [GUILD], posted);
    await postDueNotes(p, [GUILD], posted);
    expect(posts).toHaveLength(1);
  });
});

describe("the flag", () => {
  test("on only for exactly 1", () => {
    expect(postFlagOn({})).toBe(false);
    expect(postFlagOn({ ELEMENTAL_TEAM_NOTES_POST: "0" })).toBe(false);
    expect(postFlagOn({ ELEMENTAL_TEAM_NOTES_POST: "true" })).toBe(false);
    expect(postFlagOn({ ELEMENTAL_TEAM_NOTES_POST: "1" })).toBe(true);
  });

  test("off: the feature starts nothing and reads nothing", () => {
    const old = process.env.ELEMENTAL_TEAM_NOTES_POST;
    delete process.env.ELEMENTAL_TEAM_NOTES_POST;
    const rt = { api: { rows: jest.fn(), call: jest.fn() }, client: {}, env: { guildIds: [GUILD] } };
    expect(feature.start?.(rt as never)).toBeUndefined();
    expect(rt.api.rows).not.toHaveBeenCalled();
    if (old !== undefined) process.env.ELEMENTAL_TEAM_NOTES_POST = old;
  });
});
