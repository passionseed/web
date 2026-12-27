/**
 * @jest-environment node
 */
import fs from "node:fs";
import path from "node:path";

import { createKeyedQueue } from "../queue";
import {
  VoiceLog,
  guildsToCloseOnStop,
  presentIn,
  voiceChange,
  voiceFlags,
  voiceLogOn,
  type PresentEntry,
  type VoiceChange,
  type VoiceStateLike,
} from "../features/voicelog";

// Made-up snowflakes only.
const GUILD = "100000000000000001";
const ROOM = "400000000000000001";
const HALL = "400000000000000002";
const STUDENT = "200000000000000002";
const AT = new Date("2026-12-07T03:00:00Z");

function state(over: Partial<VoiceStateLike> = {}): VoiceStateLike {
  return {
    id: STUDENT,
    channelId: null,
    selfMute: false,
    selfDeaf: false,
    serverMute: false,
    serverDeaf: false,
    selfVideo: false,
    streaming: false,
    guild: { id: GUILD },
    member: { user: { bot: false } },
    ...over,
  };
}

describe("voiceChange", () => {
  it("logs a join, a leave, a move and a state change", () => {
    expect(voiceChange(state(), state({ channelId: ROOM }), AT)).toEqual({
      guildId: GUILD,
      userId: STUDENT,
      channelId: ROOM,
      flags: voiceFlags(state()),
      at: AT,
    });
    expect(voiceChange(state({ channelId: ROOM }), state(), AT)?.channelId).toBeNull();
    expect(voiceChange(state({ channelId: ROOM }), state({ channelId: HALL }), AT)?.channelId).toBe(HALL);
    expect(voiceChange(state({ channelId: ROOM }), state({ channelId: ROOM, selfMute: true }), AT)?.flags.self_mute).toBe(true);
    expect(voiceChange(state({ channelId: ROOM }), state({ channelId: ROOM, selfVideo: true }), AT)?.flags.camera).toBe(true);
    expect(voiceChange(state({ channelId: ROOM }), state({ channelId: ROOM, streaming: true }), AT)?.flags.streaming).toBe(true);
  });

  it("ignores bots and updates that change nothing stored", () => {
    expect(voiceChange(state(), state({ channelId: ROOM, member: { user: { bot: true } } }), AT)).toBeNull();
    expect(voiceChange(state({ channelId: ROOM }), state({ channelId: ROOM }), AT)).toBeNull();
    expect(voiceChange(state(), state(), AT)).toBeNull();
    // No cached member (no Server Members intent): the user cache still says bot.
    expect(voiceChange(state({ member: null }), state({ channelId: ROOM, member: null }), AT, (id) => id === STUDENT)).toBeNull();
  });
});

it("presentIn lists people in a channel, never bots", () => {
  const present = presentIn([state({ channelId: ROOM }), state({ id: "200000000000000003" }), state({ id: "200000000000000004", channelId: HALL, member: { user: { bot: true } } })]);
  expect(present).toEqual([{ user_id: STUDENT, channel_id: ROOM, state: voiceFlags(state()) }]);
  // A state with no cached member is still dropped when the user cache says bot.
  expect(presentIn([state({ channelId: ROOM, member: null })], (id) => id === STUDENT)).toEqual([]);
});

it("is off unless ELEMENTAL_VOICE_LOG=1", () => {
  expect(voiceLogOn({} as unknown as NodeJS.ProcessEnv)).toBe(false);
  expect(voiceLogOn({ ELEMENTAL_VOICE_LOG: "true" } as unknown as NodeJS.ProcessEnv)).toBe(false);
  expect(voiceLogOn({ ELEMENTAL_VOICE_LOG: "1" } as unknown as NodeJS.ProcessEnv)).toBe(true);
});

describe("VoiceLog", () => {
  function setup(fail?: () => Error) {
    const calls: string[] = [];
    const ports = {
      event: jest.fn(async (c: VoiceChange) => {
        calls.push(`event:${c.channelId}`);
        if (fail) throw fail();
      }),
      resync: jest.fn(async (_g: string, present: PresentEntry[]) => {
        calls.push(`resync:${present.length}`);
        return { closed: 0, opened: present.length, refreshed: 0 };
      }),
      closeAll: jest.fn(async () => {
        calls.push("closeAll");
        return 0;
      }),
    };
    // No retries: a failure is logged and dropped.
    const log = new VoiceLog(ports, createKeyedQueue("voicelog-test", { maxAttempts: 1 }));
    return { log, ports, calls };
  }

  it("writes in arrival order per guild, resync included", async () => {
    const { log, calls } = setup();
    const join = voiceChange(state(), state({ channelId: ROOM }), AT)!;
    const leave = voiceChange(state({ channelId: ROOM }), state(), AT)!;
    await Promise.all([log.onChange(join), log.resync(GUILD, [], AT), log.onChange(leave)]);
    expect(calls).toEqual([`event:${ROOM}`, "resync:0", "event:null"]);
  });

  it("never throws into the gateway handler when the database fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const { log } = setup(() => Object.assign(new Error("db"), { code: "42883" }));
    await expect(log.onChange(voiceChange(state(), state({ channelId: ROOM }), AT)!)).resolves.toBeUndefined();
    // Logs the function and the code, never an id.
    expect(warn.mock.calls.flat().join(" ")).not.toContain(STUDENT);
    warn.mockRestore();
  });

  it("closes every open stay on a clean stop, after queued writes", async () => {
    const { log, calls } = setup();
    void log.onChange(voiceChange(state(), state({ channelId: ROOM }), AT)!);
    await log.stop([GUILD], () => AT);
    expect(calls).toEqual([`event:${ROOM}`, "closeAll"]);
  });
});

it("a stop while disconnected closes nothing (the next resync ends those stays at their last sighting)", () => {
  expect(guildsToCloseOnStop(true, [GUILD])).toEqual([GUILD]);
  expect(guildsToCloseOnStop(false, [GUILD])).toEqual([]);
});

it("no Elemental bot file joins a voice channel or touches audio", () => {
  const dir = path.join(__dirname, "..");
  const files = (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts") && !f.includes("__tests__"));
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), "utf8");
    expect({ f, voice: /from\s+["']@discordjs\/voice["']|require\(\s*["']@discordjs\/voice|import\(\s*["']@discordjs\/voice|joinVoiceChannel\s*\(|\.receiver\./.test(src) }).toEqual({ f, voice: false });
  }
});
