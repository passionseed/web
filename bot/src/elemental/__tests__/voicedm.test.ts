/**
 * @jest-environment node
 */
import { VOICE_NOTICE, VOICE_NOTICE_VERSION } from "../../../../lib/elemental/voice/notice";
import { DM_GAP_MS, NoticeDmQueue, classifyDmError, noticeDmEdition, type DmPorts } from "../features/voicedm";
import { ACTIONS, CONSENT_FN, handleDmChoice, voiceNoticeMessage } from "../features/voiceconsent";
import { cid } from "../ids";

// Made-up snowflakes only.
const GUILD = "100000000000000001";
const ROOM = "400000000000000001";
const A = "200000000000000002";
const B = "200000000000000003";

/** A fake database with the SQL's rules: answered or asked people are never claimed again. */
function fakeDb(answered: string[] = []) {
  const asks = new Map<string, string>();
  return {
    asks,
    claim: async (_g: string, u: string) => {
      if (answered.includes(u)) return "answered";
      if (asks.has(u)) return "asked";
      asks.set(u, "sending");
      return "go";
    },
    result: async (_g: string, u: string, o: string) => {
      if (o === "release") asks.delete(u);
      else asks.set(u, o);
    },
  };
}

function setup(db: ReturnType<typeof fakeDb>, send: DmPorts["send"] = async () => undefined) {
  const sent: string[] = [];
  const sleeps: number[] = [];
  const ports: DmPorts = {
    claim: db.claim,
    result: db.result,
    send: async (g, u) => {
      sent.push(u);
      await send(g, u);
    },
  };
  let t = 0;
  const queue = new NoticeDmQueue(ports, { now: () => t, sleep: async (ms) => void sleeps.push(ms), pauseMs: 3_600_000 });
  return { queue, sent, sleeps, advance: (ms: number) => (t += ms) };
}

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it("is off unless the flag names an edition", () => {
  expect(noticeDmEdition({} as unknown as NodeJS.ProcessEnv)).toBeNull();
  expect(noticeDmEdition({ ELEMENTAL_VOICE_NOTICE_DM: "elemental-2026" } as unknown as NodeJS.ProcessEnv)).toBe("elemental-2026");
});

it("never DMs someone who already answered", async () => {
  const { queue, sent } = setup(fakeDb([A]));
  queue.enqueue(GUILD, A, ROOM);
  await queue.drain();
  expect(sent).toEqual([]);
});

it("sends one DM across two joins and a restart, one per second", async () => {
  const db = fakeDb();
  const first = setup(db);
  first.queue.enqueue(GUILD, A, ROOM);
  first.queue.enqueue(GUILD, A, ROOM);
  first.queue.enqueue(GUILD, B, ROOM);
  await first.queue.drain();
  expect(first.sent).toEqual([A, B]);
  expect(first.sleeps).toEqual([DM_GAP_MS, DM_GAP_MS]);
  // A restart: a fresh queue, the same database.
  const again = setup(db);
  again.queue.enqueue(GUILD, A, ROOM);
  await again.queue.drain();
  expect(again.sent).toEqual([]);
  expect(db.asks.get(A)).toBe("sent");
});

it("records closed DMs and never retries them", async () => {
  const db = fakeDb();
  const { queue, sent } = setup(db, async () => {
    throw Object.assign(new Error("Cannot send messages to this user"), { code: 50007 });
  });
  queue.enqueue(GUILD, A, ROOM);
  await queue.drain();
  queue.enqueue(GUILD, A, ROOM);
  await queue.drain();
  expect(sent).toEqual([A]);
  expect(db.asks.get(A)).toBe("closed");
  expect(queue.counts.closed).toBe(1);
});

it("pauses an hour on a rate limit and releases that claim so they are asked later", async () => {
  const db = fakeDb();
  let limited = true;
  const { queue, sent, sleeps } = setup(db, async () => {
    if (limited) throw Object.assign(new Error("Too many"), { status: 429 });
  });
  queue.enqueue(GUILD, A, ROOM);
  await queue.drain();
  expect(db.asks.has(A)).toBe(false);
  limited = false;
  queue.enqueue(GUILD, A, ROOM);
  await queue.drain();
  expect(sleeps).toContain(3_600_000);
  expect(sent).toEqual([A, A]);
  expect(db.asks.get(A)).toBe("sent");
});

it("classifies Discord's answers", () => {
  expect(classifyDmError({ code: 50007 })).toBe("closed");
  expect(classifyDmError({ code: 40003 })).toBe("pause");
  expect(classifyDmError({ code: 40004, status: 403 })).toBe("pause");
  expect(classifyDmError({ name: "RateLimitError" })).toBe("pause");
  expect(classifyDmError(new Error("boom"))).toBe("failed");
});

describe("the DM's buttons", () => {
  it("carry the server and keep the #news buttons as they were", () => {
    const dm = voiceNoticeMessage(GUILD).components[0].components as { custom_id?: string }[];
    expect(dm[0].custom_id).toBe(cid(ACTIONS.ok, GUILD));
    expect(dm[1].custom_id).toBe(cid(ACTIONS.notOk, GUILD));
    expect(voiceNoticeMessage(GUILD).content.startsWith(VOICE_NOTICE.discord.dmIntro)).toBe(true);
    const news = voiceNoticeMessage().components[0].components as { custom_id?: string }[];
    expect(news[0].custom_id).toBe(cid(ACTIONS.ok));
  });

  it("a press in a DM records the choice like #news, for a configured server only", async () => {
    const call = jest.fn(async () => ({ choice: "ok" }));
    const editReply = jest.fn(async () => undefined);
    const deferReply = jest.fn(async () => undefined);
    const rt = { api: { call }, env: { guildIds: [GUILD] } } as never;
    const press = (customId: string) => ({ customId, user: { id: A }, deferReply, editReply }) as never;
    expect(await handleDmChoice(rt, press(cid(ACTIONS.ok, GUILD)))).toBe(true);
    expect(call).toHaveBeenCalledWith(CONSENT_FN, GUILD, A, "ok", VOICE_NOTICE_VERSION);
    expect(JSON.stringify(editReply.mock.calls[0])).toContain(VOICE_NOTICE.discord.savedOk);
    expect(await handleDmChoice(rt, press(cid(ACTIONS.ok, "100000000000000099")))).toBe(false);
    expect(await handleDmChoice(rt, press(cid(ACTIONS.ok)))).toBe(false);
    expect(call).toHaveBeenCalledTimes(1);
  });
});
