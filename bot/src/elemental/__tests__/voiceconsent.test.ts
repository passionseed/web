/**
 * @jest-environment node
 */
import { VOICE_NOTICE, VOICE_NOTICE_URL, VOICE_NOTICE_VERSION, voiceNoticeDiscordText } from "../../../../lib/elemental/voice/notice";
import type { ComponentOrModal, ElCtx } from "../context";
import { ACTIONS, CONSENT_FN, answer, feature, noticePostEdition, postNoticeOnce, voiceNoticeMessage, type NoticePorts } from "../features/voiceconsent";
import { parseCid } from "../ids";
import { FEATURES, buildRegistry } from "../registry";

// Made-up snowflakes only.
const GUILD = "100000000000000001";
const STUDENT = "200000000000000002";

describe("the voice-notice post", () => {
  const message = voiceNoticeMessage();
  const buttons = message.components[0].components as { custom_id?: string; url?: string; label?: string }[];

  it("carries the notice, the line for parents, a link to the page and the two choices", () => {
    expect(message.content).toBe(voiceNoticeDiscordText());
    expect(message.content).toContain(VOICE_NOTICE.th.title);
    expect(message.content).toContain(VOICE_NOTICE.discord.forwardToParents);
    expect(buttons.map((b) => b.label)).toEqual([VOICE_NOTICE.discord.ok, VOICE_NOTICE.discord.notOk, VOICE_NOTICE.discord.readButton]);
    expect(buttons[2].url).toBe(VOICE_NOTICE_URL);
    expect(VOICE_NOTICE_URL).toMatch(/\/hackathon\/elemental\/terms#voice-log$/);
    expect(message.content.length).toBeLessThanOrEqual(2000);
  });

  it("keeps working after a restart: stateless ids that a fresh registry routes to this feature", () => {
    const parsed = buttons.slice(0, 2).map((b) => parseCid(b.custom_id));
    expect(parsed).toEqual([
      { action: ACTIONS.ok, args: [] },
      { action: ACTIONS.notOk, args: [] },
    ]);
    // A restart builds the registry from scratch; the posted ids still resolve.
    const reg = buildRegistry(FEATURES);
    expect(reg.actions.get(ACTIONS.ok)).toBe(feature.actions?.[ACTIONS.ok]);
    expect(reg.actions.get(ACTIONS.notOk)).toBe(feature.actions?.[ACTIONS.notOk]);
    // Anyone may answer (no staff gate), and only they see the answer.
    for (const a of Object.values(ACTIONS)) {
      expect(feature.actions?.[a]?.gate).toBeUndefined();
      expect(feature.actions?.[a]?.ack).toBe("ephemeral");
    }
    expect(feature.commandHandlers).toBeUndefined();
  });
});

it("a click saves that person's choice with the notice version and tells only them", async () => {
  const call = jest.fn(async () => ({ choice: "not_ok", changed: true, deleted: 1 }));
  const editReply = jest.fn(async () => undefined);
  const i = { deferred: true, replied: false, editReply } as unknown as ComponentOrModal;
  const ctx = { api: { call }, guildId: GUILD, userId: STUDENT } as unknown as ElCtx;
  await answer("not_ok")(i, ctx);
  expect(call).toHaveBeenCalledWith(CONSENT_FN, GUILD, STUDENT, "not_ok", VOICE_NOTICE_VERSION);
  expect(JSON.stringify(editReply.mock.calls[0])).toContain(VOICE_NOTICE.discord.savedNotOk);
});

describe("posting once per edition (ELEMENTAL_VOICE_NOTICE_POST)", () => {
  const NEWS = "400000000000000009";
  function ports(claims: string[], send: NoticePorts["send"] = async () => ({ messageId: "500000000000000001", channelName: "news" })) {
    const calls: string[] = [];
    const p: NoticePorts = {
      claim: jest.fn(async () => {
        const c = claims.shift() ?? "posted";
        calls.push(`claim:${c}`);
        return c;
      }),
      posted: jest.fn(async () => calls.push("posted")),
      release: jest.fn(async () => calls.push("release")),
      send: jest.fn(async (...a: Parameters<NoticePorts["send"]>) => {
        calls.push("send");
        return send(...a);
      }),
    };
    return { p, calls };
  }
  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  it("is off unless the flag names an edition", () => {
    expect(noticePostEdition({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(noticePostEdition({ ELEMENTAL_VOICE_NOTICE_POST: " " } as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(noticePostEdition({ ELEMENTAL_VOICE_NOTICE_POST: "elemental-2026" } as unknown as NodeJS.ProcessEnv)).toBe("elemental-2026");
  });

  it("claims, sends, records; after a restart the claim says posted and nothing is sent again", async () => {
    const { p, calls } = ports(["go", "posted"]);
    expect(await postNoticeOnce(p, GUILD, NEWS)).toBe("posted");
    expect(await postNoticeOnce(p, GUILD, NEWS)).toBe("already");
    expect(calls).toEqual(["claim:go", "send", "posted", "claim:posted"]);
  });

  it("posts nothing without a news channel, and releases the claim when the channel can't be used", async () => {
    const none = ports(["go"]);
    expect(await postNoticeOnce(none.p, GUILD, null)).toBe("no_channel");
    expect(none.calls).toEqual([]);
    const gone = ports(["go"], async () => null);
    expect(await postNoticeOnce(gone.p, GUILD, NEWS)).toBe("no_channel");
    expect(gone.calls).toEqual(["claim:go", "send", "release"]);
    const broken = ports(["go"], async () => {
      throw Object.assign(new Error("Missing Access"), { code: 50001 });
    });
    expect(await postNoticeOnce(broken.p, GUILD, NEWS)).toBe("failed");
    expect(broken.calls).toEqual(["claim:go", "send", "release"]);
  });

  it("waits while another start holds the claim", async () => {
    const { p, calls } = ports(["busy"]);
    expect(await postNoticeOnce(p, GUILD, NEWS)).toBe("busy");
    expect(calls).toEqual(["claim:busy"]);
  });
});
