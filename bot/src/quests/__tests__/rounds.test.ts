/**
 * @jest-environment node
 */
import { MessageFlags, type Client } from "discord.js";

import { ACTION_HANDLERS } from "..";
import { QuestDbError, QuestError, type QuestApi, type Session } from "../api";
import type { Ctx } from "../context";
import { T } from "../copy";
import { LEARNED_MIN, R } from "../rounds-copy";
import { I } from "../island/copy";
import {
  ENCOUNTER_EVERY,
  ROUND_MARKER,
  encounterAt,
  isLongRounds,
  roundAt,
  roundKey,
  roundView,
  setLongRounds,
  startRounds,
  type Evening,
  type RoundAt,
  type RoundDeps,
} from "../rounds";
import { CALL, GUESTS, REVEAL, ROUND_GUEST, STAFF_GUEST, staffGuest } from "../callCopy";
import { guestReveal } from "../handlers/rounds";
import { boardFixture, side, SIDE_IDS } from "../test-helpers/board";
import { renderView } from "../ui";
import { bodyText, customIds, viewText } from "../test-helpers/view";

const MIN = 60_000;
/** 2026-11-13 10:00 Bangkok (03:00 UTC). */
const TEN = Date.UTC(2026, 10, 13, 3, 0, 0);

describe("roundAt", () => {
  it("runs two rounds an hour on the clock: focus :00 to :25 and :30 to :55, rest after each", () => {
    const at = (m: number) => roundAt(TEN + m * MIN + 30_000);
    expect([0, 24, 25, 29, 30, 54, 55, 59].map((m) => at(m).phase)).toEqual(["focus", "focus", "rest", "rest", "focus", "focus", "rest", "rest"]);
    expect(at(0).round).toBe(at(29).round);
    expect(at(30).round).toBe(at(0).round + 1);
    expect(at(10).restAt).toBe((TEN + 25 * MIN) / 1000);
    expect(at(10).nextAt).toBe((TEN + 30 * MIN) / 1000);
    expect(at(40).restAt).toBe((TEN + 55 * MIN) / 1000);
  });
});

describe("roundAt, long", () => {
  it("runs one round an hour: focus :00 to :50, rest :50 to :00", () => {
    const at = (m: number) => roundAt(TEN + m * MIN + 30_000, true);
    expect([0, 49, 50, 59].map((m) => at(m).phase)).toEqual(["focus", "focus", "rest", "rest"]);
    expect(at(10).restAt).toBe((TEN + 50 * MIN) / 1000);
    expect(at(10).nextAt).toBe((TEN + 60 * MIN) / 1000);
    expect(at(10).long).toBe(true);
  });
});

describe("roundView", () => {
  it("focus says time together counts (20261130150000); in a SHIFT cohort week it says nothing about time", () => {
    const focus = viewText(renderView(roundView(roundAt(TEN)), { ephemeral: false }));
    expect(focus).toContain("นั่งกับเพื่อนครบ 15 นาทีนับเป็นวันที่ลงมือ");
    expect(focus).not.toContain("ไม่มีใครนับเวลาของคุณ");
    const cohort = viewText(renderView(roundView(roundAt(TEN), null, { cohortWeek: true }), { ephemeral: false }));
    expect(cohort).not.toContain("นับเวลา");
    expect(cohort).toContain("ทุกอย่างที่เขียนเห็นแค่คุณ");
    expect(cohort).toContain(ROUND_MARKER);
  });

  it("focus: when the rest starts, 🎯, the marker, nobody's minutes", () => {
    const p = renderView(roundView(roundAt(TEN)), { ephemeral: false });
    expect(p.flags).toBe(MessageFlags.IsComponentsV2);
    expect(bodyText(p).startsWith(`### ${R.focusTitle}\n`)).toBe(true);
    expect(viewText(p)).toContain(`<t:${(TEN + 25 * MIN) / 1000}:t>`);
    expect(viewText(p)).toContain(ROUND_MARKER);
    expect(customIds(p)).toEqual(["sq|rd_aim", "sq|rd_long|1"]);
  });

  it("rest: a diffuse-mode tip that changes each round, ✍️ first", () => {
    const a = renderView(roundView(roundAt(TEN + 26 * MIN)), { ephemeral: false });
    const b = renderView(roundView(roundAt(TEN + 56 * MIN)), { ephemeral: false });
    expect(bodyText(a).startsWith(`### ${R.restTitle}\n`)).toBe(true);
    expect(customIds(a).slice(0, 2)).toEqual(["sq|rd_close", "sq|rd_aim"]);
    expect(viewText(a)).not.toBe(viewText(b));
    expect(R.tips.some((tip) => viewText(a).includes(tip))).toBe(true);
  });

  it("copy has no em dash and no streak wording", () => {
    const text = JSON.stringify(R);
    expect(text).not.toContain("—");
    expect(text).not.toContain("น้องๆ");
    expect(text).not.toContain("ปลูก");
    expect(text).not.toMatch(/สตรีค|streak|ติดต่อกัน/);
  });
});

/** The rest of a round, by its number. */
const restOf = (round: number): RoundAt => ({ round, phase: "rest", restAt: 0, nextAt: 60, long: false });
/** The first rounds from TEN's whose rest carries an encounter, and one whose rest does not. */
const FIRST = roundAt(TEN).round;
const withEncounter = Array.from({ length: 200 }, (_, k) => FIRST + k).filter((r) => encounterAt(r));
const without = Array.from({ length: 200 }, (_, k) => FIRST + k).find((r) => !encounterAt(r))!;

describe("encounters", () => {
  it("come on about one rest in three, chosen by the round number alone, so a restart shows the same one", () => {
    const rounds = Array.from({ length: 3000 }, (_, k) => FIRST + k);
    const share = rounds.filter((r) => encounterAt(r)).length / rounds.length;
    expect(share).toBeGreaterThan(1 / ENCOUNTER_EVERY - 0.05);
    expect(share).toBeLessThan(1 / ENCOUNTER_EVERY + 0.05);
    for (const r of rounds.slice(0, 50)) expect(encounterAt(r)).toBe(encounterAt(r));
    // Every moment from the lore turns up, and not on a fixed beat.
    const keys = new Set(rounds.map((r) => encounterAt(r)?.key).filter(Boolean));
    expect([...keys].sort()).toEqual(R.encounters.map((e) => e.key).sort());
    const gaps = new Set(withEncounter.slice(1).map((r, k) => r - withEncounter[k]));
    expect(gaps.size).toBeGreaterThan(1);
    expect(encounterAt(Number.NaN)).toBeNull();
  });

  it("puts the encounter on the rest for everyone: its lines, its button with the round, the fine print, the marker", () => {
    const round = withEncounter[0];
    const encounter = encounterAt(round)!;
    const p = renderView(roundView(restOf(round)), { ephemeral: false });
    expect(p.flags).toBe(MessageFlags.IsComponentsV2);
    expect(bodyText(p)).toContain(encounter.text);
    expect(bodyText(p)).toContain(R.encounterFine);
    expect(viewText(p)).toContain(ROUND_MARKER);
    expect(viewText(p)).toContain(encounter.button);
    expect(customIds(p)).toEqual(["sq|rd_close", "sq|rd_aim", `sq|rd_enc|${round}`, "sq|rd_long|1"]);
    // A restart draws the same message.
    expect(JSON.stringify(renderView(roundView(restOf(round)), { ephemeral: false }))).toBe(JSON.stringify(p));
    // Nobody is named or pinged.
    expect(p.allowedMentions).toEqual({ parse: [] });
    expect(viewText(p)).not.toMatch(/<@|@everyone|@here/);
  });

  it("leaves most rests, and every focus, without one", () => {
    const rest = renderView(roundView(restOf(without)), { ephemeral: false });
    expect(customIds(rest)).toEqual(["sq|rd_close", "sq|rd_aim", "sq|rd_long|1"]);
    expect(bodyText(rest)).not.toContain(R.encounterFine);
    const focus = renderView(roundView({ ...restOf(withEncounter[0]), phase: "focus" }), { ephemeral: false });
    expect(customIds(focus)).toEqual(["sq|rd_aim", "sq|rd_long|1"]);
  });

  it("has one to two lines each, in the house style", () => {
    for (const e of R.encounters) {
      expect(e.text.split("\n").length).toBeLessThanOrEqual(2);
      expect(e.button.length).toBeLessThanOrEqual(80);
      expect(`${e.text}${e.button}${e.found}`).not.toMatch(/—|น้องๆ|ปลูก|เหรียญ|coin/i);
    }
  });
});

// ---------------------------------------------------------------------------
// The evening guest (schema 21, call.ts)
// ---------------------------------------------------------------------------

/** 2026-11-13 Bangkok: 19:00 is 12:00 UTC. */
const NIGHT = "2026-11-13";
const LIT = Date.UTC(2026, 10, 13, 12, 0, 0);
const EVENING: Evening = {
  day: NIGHT,
  guest: "gull",
  litAt: LIT / 1000,
  guestFrom: LIT / 1000 + 25 * 60,
  dropEnd: LIT / 1000 + 30 * 60,
  guestUntil: LIT / 1000 + 120 * 60,
  drop: null,
};
/** The same evening once the night is settled (2 teams got a look). */
const SETTLED: Evening = { ...EVENING, drop: { teams: 2 } };
/** The round at a Bangkok time on NIGHT ("19:25"). */
const roundAtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return roundAt(LIT + ((h - 19) * 60 + m) * MIN + 30_000);
};
const shown = (hhmm: string, evening: Evening | null = EVENING) => renderView(roundView(roundAtTime(hhmm), evening), { ephemeral: false });

describe("the evening guest on the rounds", () => {
  it("19:00 is the round the 18:50 call promised (round % 48 = 24 on the Bangkok clock), and it carries the teaser", () => {
    expect(roundAtTime("19:00").round % 48).toBe(24);
    const p = shown("19:00");
    expect(viewText(p)).toContain(ROUND_GUEST.teaser);
    expect(customIds(p)).toEqual(["sq|rd_aim", "sq|rd_long|1"]);
  });

  it("the guest's rest says who counts (anyone at the fire until 19:30), with no check yet: nothing is settled", () => {
    const p = shown("19:25");
    expect(viewText(p)).toContain(GUESTS.gull.arrive);
    expect(viewText(p)).toContain(ROUND_GUEST.sit(EVENING.dropEnd));
    expect(viewText(p)).toContain(ROUND_GUEST.fine);
    expect(customIds(p)).toEqual(["sq|rd_close", "sq|rd_aim", "sq|rd_long|1"]);
  });

  it("each rest of the stay carries the guest instead of any encounter: arrival first, then still here, with the private check once settled", () => {
    for (const time of ["19:25", "19:55", "20:25", "20:55"]) {
      const p = shown(time, SETTLED);
      const g = GUESTS.gull;
      expect(viewText(p)).toContain(time === "19:25" ? g.arrive : g.still);
      expect(viewText(p)).toContain(ROUND_GUEST.fine);
      expect(viewText(p)).not.toContain(R.encounterFine);
      expect(viewText(p)).not.toContain(ROUND_GUEST.sit(EVENING.dropEnd));
      expect(customIds(p)).toEqual(["sq|rd_close", "sq|rd_aim", `sq|rd_guest|${NIGHT}`, "sq|rd_long|1"]);
      for (const e of R.encounters) expect(viewText(p)).not.toContain(e.text);
    }
  });

  it("the focus rounds of the stay carry the guest's still line and the check, so someone arriving mid-focus can meet it", () => {
    for (const time of ["19:30", "20:00", "20:30"]) {
      const p = shown(time, SETTLED);
      expect(viewText(p)).toContain(GUESTS.gull.still);
      expect(customIds(p)).toEqual(["sq|rd_aim", `sq|rd_guest|${NIGHT}`, "sq|rd_long|1"]);
    }
    // 19:30 before the bot's settling check: the guest, no check yet.
    expect(customIds(shown("19:30"))).toEqual(["sq|rd_aim", "sq|rd_long|1"]);
  });

  it("always shows how many teams got a look once the night is settled (never which), and a friendly line for none", () => {
    for (const n of [1, 3]) {
      const p = shown("19:30", { ...EVENING, drop: { teams: n } });
      expect(viewText(p)).toContain(ROUND_GUEST.dropped(GUESTS.gull, n));
      expect(viewText(p)).toContain(`**${n}** ทีม`);
    }
    const none = shown("20:25", { ...EVENING, drop: { teams: 0 } });
    expect(viewText(none)).toContain(ROUND_GUEST.dropped(GUESTS.gull, 0));
    expect(customIds(none)).toEqual(["sq|rd_close", "sq|rd_aim", `sq|rd_guest|${NIGHT}`, "sq|rd_long|1"]);
  });

  it("a staff night: the rest names the staff who are the guest, then says they came tonight (never that they are still here)", () => {
    const staff: Evening = { ...EVENING, guest: STAFF_GUEST, staffNames: ["Ann", "Ben"] };
    const g = staffGuest(["Ann", "Ben"]);
    const arriving = viewText(shown("19:25", staff));
    expect(arriving).toContain("🌟 คืนนี้ Ann และ Ben มาเป็นแขกที่กองไฟ");
    expect(arriving).toContain(g.brought!);
    expect(arriving).toContain(ROUND_GUEST.sit(EVENING.dropEnd));
    for (const k of Object.values(GUESTS)) expect(arriving).not.toContain(k.arrive);
    const later = viewText(shown("20:25", { ...staff, drop: { teams: 1 } }));
    expect(later).toContain(g.still);
    expect(later).toContain("🎁 Ann และ Ben ทิ้งของไว้ให้ **1** ทีม");
  });

  it("a guest that turns into staff mid-rest is a new key: the round message is edited to name them", () => {
    const at = roundAtTime("19:25");
    const staff: Evening = { ...EVENING, guest: STAFF_GUEST, staffNames: ["Ann"] };
    expect(roundKey(at, staff)).not.toBe(roundKey(at, EVENING));
    expect(roundKey(at, { ...staff, staffNames: ["Ann", "Ben"] })).not.toBe(roundKey(at, staff));
  });

  it("leaves 18:55, 21:00 onward, guest-less nights and no evening exactly as before", () => {
    for (const time of ["18:30", "18:55", "21:00", "21:25", "21:30"]) {
      expect(shown(time)).toEqual(shown(time, null));
    }
    expect(shown("19:25", { ...EVENING, guest: null })).toEqual(shown("19:25", null));
    expect(viewText(shown("19:00", null))).not.toContain(ROUND_GUEST.teaser);
  });
});

/**
 * A voice channel's chat that records what the loop does. Never the real
 * cohort calendar here (TEN falls in a SHIFT round's week): a test day is no
 * SHIFT round unless a test says so.
 */
function world(start = TEN, evening?: () => Evening | null, inSession: (day: string) => boolean = () => false) {
  let now = start;
  let sitters = 0;
  let room: string | null = "700000000000000001";
  const log: string[] = [];
  const posted: { id: string; text: string; deleted: boolean }[] = [];
  /** Error codes the next edits fail with, in turn. */
  const editFailures: number[] = [];
  let next = 1;
  const message = (text: string, mine = true) => {
    const m = {
      id: `m${next++}`,
      text,
      deleted: false,
      author: { id: mine ? "bot" : "someone" },
      components: [{ text }],
      edit: async (payload: unknown) => {
        const code = editFailures.shift();
        if (code !== undefined) {
          log.push(`edit ${m.id} failed ${code}`);
          throw Object.assign(new Error("edit failed"), { code });
        }
        m.text = JSON.stringify(payload);
        m.components = [{ text: m.text }];
        log.push(`edit ${m.id}`);
      },
      delete: async () => {
        m.deleted = true;
        log.push(`delete ${m.id}`);
      },
    };
    return m;
  };
  const leftover = message(`old round ${ROUND_MARKER}`);
  const other = message("someone's message", false);
  const channel = {
    id: room!,
    send: async (payload: unknown) => {
      const m = message(JSON.stringify(payload));
      posted.push(m);
      log.push(`send ${m.id}`);
      return m as never;
    },
    messages: { fetch: async () => new Map([[leftover.id, leftover as never], [other.id, other as never]]) },
  };
  const chimes: string[] = [];
  /** How many rest music plans the voice refuses next (something still playing). */
  let refusals = 0;
  const music: { channelId: string; startAt: number; endAt: number; long: boolean; stillWanted: () => boolean }[] = [];
  const deps: RoundDeps = {
    now: () => now,
    channelOf: (id) => (id === channel.id ? (channel as never) : null),
    botId: () => "bot",
    chime: (id, kind) => chimes.push(`${kind} ${id}`),
    restMusic: (plan) => {
      music.push(plan);
      if (refusals > 0) {
        refusals--;
        return false;
      }
      return true;
    },
    ...(evening ? { evening } : {}),
    inSession,
  };
  const loop = startRounds({} as Client, { status: () => ({ channel: room, sitters }) }, deps);
  return {
    loop,
    log,
    chimes,
    music,
    posted,
    leftover,
    other,
    at: (minutes: number) => (now = start + minutes * MIN),
    sit: (n: number) => (sitters = n),
    failEdits: (...codes: number[]) => editFailures.push(...codes),
    refuseMusic: (n: number) => (refusals = n),
    close: () => (room = null),
  };
}

describe("startRounds", () => {
  const open: { loop: { stop: () => Promise<void> } }[] = [];
  afterEach(async () => {
    for (const w of open.splice(0)) await w.loop.stop();
    await setLongRounds(false);
  });
  const make = () => {
    const w = world();
    open.push(w);
    return w;
  };

  it("chimes as a focus and a rest start, never for a late arrival, and never with nobody at the fire", async () => {
    const w = make();
    w.at(0);
    await w.loop.tick();
    expect(w.chimes).toEqual([]);
    w.sit(1);
    w.at(0.5);
    await w.loop.tick();
    expect(w.chimes).toEqual(["focus 700000000000000001"]);
    w.at(10);
    await w.loop.tick();
    w.at(25.2);
    await w.loop.tick();
    expect(w.chimes).toEqual(["focus 700000000000000001", "rest 700000000000000001"]);
    w.at(27);
    await w.loop.tick();
    expect(w.chimes).toHaveLength(2);
  });

  it("does not chime for someone who sits down mid-round", async () => {
    const w = make();
    w.sit(1);
    w.at(7);
    await w.loop.tick();
    expect(w.log.at(-1)).toMatch(/^send /);
    expect(w.chimes).toEqual([]);
  });

  it("starts the rest music once, a minute before the rest, and stops wanting it when the fire empties", async () => {
    const w = make();
    w.sit(1);
    w.at(1);
    await w.loop.tick();
    w.at(23.5);
    await w.loop.tick();
    expect(w.music).toEqual([]);
    w.at(23.7);
    await w.loop.tick();
    w.at(24.2);
    await w.loop.tick();
    expect(w.music).toHaveLength(1);
    expect(w.music[0]).toMatchObject({ channelId: "700000000000000001", startAt: TEN + 24 * MIN, endAt: TEN + 30 * MIN, long: false });
    expect(w.music[0].stillWanted()).toBe(true);
    w.sit(0);
    expect(w.music[0].stillWanted()).toBe(false);
  });

  it("⏳ switches the whole fire to 50 and 10, redraws the message without a chime, and the music follows", async () => {
    const w = make();
    w.sit(2);
    w.at(0.2);
    await w.loop.tick();
    expect(w.chimes).toHaveLength(1);
    w.at(10);
    await setLongRounds(true);
    expect(isLongRounds()).toBe(true);
    expect(w.log.at(-1)).toBe("edit m3");
    expect(w.posted[0].text).toContain(R.focusTitleLong);
    expect(w.posted[0].text).toContain("sq|rd_long");
    w.at(26);
    await w.loop.tick();
    expect(w.posted[0].text).toContain(R.focusTitleLong);
    expect(w.chimes).toHaveLength(1);
    w.at(48.8);
    await w.loop.tick();
    expect(w.music.at(-1)).toMatchObject({ startAt: TEN + 49 * MIN, endAt: TEN + 60 * MIN, long: true });
    await setLongRounds(false);
    expect(w.music.at(-1)!.stillWanted()).toBe(false);
  });

  it("on the long rhythm, does not chime for someone who sits down mid-focus", async () => {
    const w = make();
    await setLongRounds(true);
    w.sit(1);
    w.at(10);
    await w.loop.tick();
    expect(w.posted[0].text).toContain(R.focusTitleLong);
    expect(w.chimes).toEqual([]);
  });

  it("chimes the rest when a switch moves the fire into its rest, with no music for that rest", async () => {
    const w = make();
    w.sit(1);
    w.at(30.2);
    await w.loop.tick();
    expect(w.chimes).toEqual(["focus 700000000000000001"]);
    w.at(50.2);
    await setLongRounds(true);
    expect(w.posted.at(-1)!.text).toContain(R.restTitleLong);
    expect(w.chimes).toEqual(["focus 700000000000000001", "rest 700000000000000001"]);
    expect(w.music).toEqual([]);
  });

  it("tries the rest music again when the voice was still busy", async () => {
    const w = make();
    w.sit(1);
    w.at(1);
    await w.loop.tick();
    w.refuseMusic(1);
    w.at(23.7);
    await w.loop.tick();
    w.at(23.8);
    await w.loop.tick();
    w.at(23.9);
    await w.loop.tick();
    expect(w.music).toHaveLength(2);
  });

  it("plans the rest music again after ⏳ there and back inside the music window", async () => {
    const w = make();
    w.sit(1);
    w.at(1);
    await w.loop.tick();
    w.at(23.7);
    await w.loop.tick();
    w.at(24);
    await setLongRounds(true);
    w.at(24.05);
    await setLongRounds(false);
    expect(w.music.map((m) => m.long)).toEqual([false, false]);
    expect(w.music[1].stillWanted()).toBe(true);
  });

  it("leaves the music out when it is too late to start it on time", async () => {
    const w = make();
    w.sit(1);
    w.at(24.5);
    await w.loop.tick();
    expect(w.music).toEqual([]);
  });

  it("a ⏳ press while the fire is empty holds the long rhythm for another 5 minutes", async () => {
    const w = make();
    w.sit(1);
    w.at(1);
    await w.loop.tick();
    w.sit(0);
    w.at(3);
    await w.loop.tick();
    w.at(7);
    expect(await setLongRounds(true)).toBe(true);
    w.at(11);
    await w.loop.tick();
    expect(isLongRounds()).toBe(true);
    w.at(12.1);
    await w.loop.tick();
    expect(isLongRounds()).toBe(false);
  });

  it("goes back to the normal rhythm after the fire has been empty for 5 minutes", async () => {
    const w = make();
    w.sit(1);
    w.at(1);
    await w.loop.tick();
    await setLongRounds(true);
    w.sit(0);
    w.at(3);
    await w.loop.tick();
    w.at(7);
    await w.loop.tick();
    expect(isLongRounds()).toBe(true);
    w.at(8.1);
    await w.loop.tick();
    expect(isLongRounds()).toBe(false);
  });

  it("in a SHIFT cohort week the round it posts never says nobody counts your time", async () => {
    const days: string[] = [];
    const w = world(TEN, undefined, (day) => {
      days.push(day);
      return true;
    });
    open.push(w);
    w.sit(1);
    await w.loop.tick();
    expect(days).toContain("2026-11-13");
    expect(w.posted[0].text).toContain(R.focusTitle);
    expect(w.posted[0].text).not.toContain("นับเวลา");
  });

  it("posts nothing while nobody sits at the fire", async () => {
    const w = make();
    await w.loop.tick();
    expect(w.log).toEqual([]);
  });

  it("posts once a round, edits it to the rest, then replaces it; its own leftovers go, nobody else's", async () => {
    const w = make();
    w.sit(2);
    w.at(3);
    await w.loop.tick();
    expect(w.log).toEqual(["delete m1", "send m3"]);
    expect([w.leftover.deleted, w.other.deleted]).toEqual([true, false]);
    w.at(10);
    await w.loop.tick();
    expect(w.log).toHaveLength(2);
    w.at(26);
    await w.loop.tick();
    expect(w.log.at(-1)).toBe("edit m3");
    expect(w.posted[0].text).toContain(R.btnClose);
    w.at(31);
    await w.loop.tick();
    expect(w.log.slice(-2)).toEqual(["delete m3", "send m4"]);
  });

  it("retries a failed edit on the same message, and posts anew only when the message is gone", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    const w = make();
    w.sit(1);
    await w.loop.tick();
    w.failEdits(500);
    w.at(26);
    await w.loop.tick();
    await w.loop.tick();
    expect(w.log.slice(-2)).toEqual(["edit m3 failed 500", "edit m3"]);
    expect(w.posted).toHaveLength(1);
    w.at(31);
    await w.loop.tick();
    w.failEdits(10008);
    w.at(56);
    await w.loop.tick();
    await w.loop.tick();
    expect(w.log.slice(-2)).toEqual(["edit m4 failed 10008", "send m5"]);
    warn.mockRestore();
  });

  it("keeps the round's message when the fire empties, and removes it once that round is over", async () => {
    const w = make();
    w.sit(1);
    await w.loop.tick();
    w.sit(0);
    w.at(20);
    await w.loop.tick();
    expect(w.log.filter((l) => l.startsWith("delete m3"))).toEqual([]);
    w.at(30);
    await w.loop.tick();
    expect(w.log.at(-1)).toBe("delete m3");
    w.at(35);
    await w.loop.tick();
    expect(w.log.at(-1)).toBe("delete m3");
  });

  it("removes its message on stop", async () => {
    const w = world();
    w.sit(1);
    await w.loop.tick();
    await w.loop.stop();
    expect(w.log.at(-1)).toBe("delete m3");
  });

  it("a guest learned late (the drop's count, or the call loop's first read after a restart) costs exactly one edit", async () => {
    let evening: Evening | null = null;
    const w = world(LIT + 25 * MIN + 10_000, () => evening);
    open.push(w);
    w.sit(1);
    await w.loop.tick();
    expect(w.log).toEqual(["delete m1", "send m3"]);
    evening = EVENING;
    await w.loop.tick();
    await w.loop.tick();
    expect(w.log.slice(2)).toEqual(["edit m3"]);
    evening = { ...EVENING, drop: { teams: 2 } };
    await w.loop.tick();
    await w.loop.tick();
    expect(w.log.slice(2)).toEqual(["edit m3", "edit m3"]);
    expect(w.posted[0].text).toContain(ROUND_GUEST.dropped(GUESTS.gull, 2));
    // Round messages never ping, sent or edited.
    expect(w.posted[0].text).toContain('"allowedMentions":{"parse":[]}');
  });

  it("an evening that throws is no evening: the rounds go on", async () => {
    const w = world(TEN, () => {
      throw new Error("boom");
    });
    open.push(w);
    w.sit(1);
    await w.loop.tick();
    expect(w.log).toEqual(["delete m1", "send m3"]);
  });
});

// ---------------------------------------------------------------------------
// The buttons
// ---------------------------------------------------------------------------

function session(): Session {
  return {
    member_id: "m",
    onboarded: true,
    roles: [],
    current_project_id: null,
    unread: 0,
    prefs: null,
    settings: {
      student_role_ids: ["555"],
      awards: true,
      redemption: false,
      sharing: false,
      reminders: false,
      reward_terms: null,
      redemption_terms: null,
      squads: true,
    },
  };
}

function ctx(call: (fn: string, ...args: unknown[]) => unknown = () => null): Ctx {
  const api = { call: jest.fn(async (fn: string, ...args: unknown[]) => (fn === "shift_quest_schema_version" ? call(fn, ...args) ?? 11 : call(fn, ...args))), rows: jest.fn() };
  return { api: api as unknown as QuestApi, userId: "1111111111", name: "x", memberRoleIds: ["555"], session: session() };
}
const calls = (c: Ctx) => (c.api.call as jest.Mock).mock.calls;

function interaction(kind: "button" | "modal", fields: Record<string, string> = {}) {
  const sent: { how: string; payload: unknown }[] = [];
  const modals: { custom_id?: string; components?: unknown[] }[] = [];
  const i: Record<string, unknown> = {
    id: "2",
    deferred: false,
    replied: false,
    customId: "sq|x",
    message: { content: "", embeds: [] },
    isChatInputCommand: () => false,
    isMessageComponent: () => kind === "button",
    isButton: () => kind === "button",
    isStringSelectMenu: () => false,
    isModalSubmit: () => kind === "modal",
    fields: { getTextInputValue: (id: string) => fields[id] ?? "" },
    reply: async (payload: unknown) => {
      i.replied = true;
      sent.push({ how: "reply", payload });
    },
    deferReply: async (payload: unknown) => {
      i.deferred = true;
      sent.push({ how: "deferReply", payload });
    },
    editReply: async (payload: unknown) => sent.push({ how: "editReply", payload }),
    followUp: async (payload: unknown) => sent.push({ how: "followUp", payload }),
    update: async (payload: unknown) => sent.push({ how: "update", payload }),
    deferUpdate: async () => sent.push({ how: "deferUpdate", payload: null }),
    showModal: async (m: { toJSON: () => { custom_id?: string } }) => modals.push(m.toJSON()),
  };
  return { i: i as never, sent, modals };
}

describe("round buttons", () => {
  afterEach(async () => {
    await setLongRounds(false);
  });

  it("⏳ sets the rhythm the button names, so two quick presses agree", async () => {
    for (const _ of [1, 2]) {
      const b = interaction("button");
      await ACTION_HANDLERS.get("rd_long")!(b.i, ctx(), ["1"]);
      expect(b.sent.at(-1)).toEqual({ how: "editReply", payload: { content: R.longOn } });
    }
    expect(isLongRounds()).toBe(true);
    const back = interaction("button");
    await ACTION_HANDLERS.get("rd_long")!(back.i, ctx(), ["0"]);
    expect(back.sent.at(-1)).toEqual({ how: "editReply", payload: { content: R.longOff } });
    expect(isLongRounds()).toBe(false);
  });

  it("⏳ on a message from before the button named its rhythm toggles", async () => {
    await ACTION_HANDLERS.get("rd_long")!(interaction("button").i, ctx(), []);
    expect(isLongRounds()).toBe(true);
  });

  it("🎯 opens the intention form and starts a work session with it, privately", async () => {
    const a = interaction("button");
    await ACTION_HANDLERS.get("rd_aim")!(a.i, ctx(), []);
    expect(a.modals[0].custom_id).toBe("sq|rd_aim_go");

    const c = ctx();
    const b = interaction("modal", { intention: "ทำหน้า login" });
    await ACTION_HANDLERS.get("rd_aim_go")!(b.i, c, []);
    expect(calls(c)).toEqual([["shift_quest_work_start", "1111111111", "ทำหน้า login"]]);
    // Answered at once (deferred, private), then filled in.
    expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply"]);
    expect((b.sent[0].payload as { flags: number }).flags & MessageFlags.Ephemeral).toBeTruthy();
    expect(bodyText(b.sent[1].payload as never)).toContain("ทำหน้า login");
  });

  it("🎯 again with a round still open closes it without a reflection first", async () => {
    let started = 0;
    const c = ctx((fn) => {
      if (fn === "shift_quest_work_start" && started++ === 0) throw new QuestError("session_open");
      if (fn === "shift_quest_work_end") return { intention: "เก่า" };
      return null;
    });
    await ACTION_HANDLERS.get("rd_aim_go")!(interaction("modal", { intention: "ใหม่" }).i, c, []);
    expect(calls(c).map((x) => x[0])).toEqual(["shift_quest_work_start", "shift_quest_work_end", "shift_quest_work_start"]);
    expect(calls(c)[1]).toEqual(["shift_quest_work_end", "1111111111", null]);
  });

  it("✍️ asks what was learned (at least 10 characters) and where it is stuck", async () => {
    const a = interaction("button");
    await ACTION_HANDLERS.get("rd_close")!(a.i, ctx(), []);
    const json = JSON.stringify(a.modals[0]);
    expect(a.modals[0].custom_id).toBe("sq|rd_close_go|");
    expect(json).toContain('"min_length":10');
    expect(json).toContain(R.closeStuck);
  });

  it("✍️ saves a private journal entry under the round's intention, and offers help for a stuck note", async () => {
    const c = ctx((fn) => {
      if (fn === "shift_quest_work_end") return { id: "s", intention: "ทำหน้า login" };
      if (fn === "shift_quest_progress_add") return "3f1c2a64-1d2b-4c3d-9e8f-0a1b2c3d4e51";
      return null;
    });
    const b = interaction("modal", { learned: "เข้าใจ session cookie แล้ว", stuck: "redirect วน" });
    await ACTION_HANDLERS.get("rd_close_go")!(b.i, c, []);
    expect(calls(c)).toEqual([
      ["shift_quest_schema_version"],
      ["shift_quest_work_end", "1111111111", "เข้าใจ session cookie แล้ว"],
      ["shift_quest_progress_add", "1111111111", "ทำหน้า login", "เข้าใจ session cookie แล้ว", null, "redirect วน", null, "private", null],
    ]);
    expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply"]);
    expect((b.sent[0].payload as { flags: number }).flags & MessageFlags.Ephemeral).toBeTruthy();
    expect(customIds(b.sent[1].payload as never)).toEqual(["sq|prog_help|3f1c2a64-1d2b-4c3d-9e8f-0a1b2c3d4e51"]);
    expect(viewText(b.sent[1].payload as never)).toContain(R.closed);
  });

  it("✍️ without a round started still saves, under the campfire's name, with no help button when not stuck", async () => {
    const c = ctx((fn) => {
      if (fn === "shift_quest_work_end") throw new QuestError("no_session");
      if (fn === "shift_quest_progress_add") return "3f1c2a64-1d2b-4c3d-9e8f-0a1b2c3d4e52";
      return null;
    });
    const b = interaction("modal", { learned: "ลองใช้ git rebase ครั้งแรก" });
    await ACTION_HANDLERS.get("rd_close_go")!(b.i, c, []);
    expect(calls(c)[2].slice(0, 6)).toEqual(["shift_quest_progress_add", "1111111111", R.changedDefault, "ลองใช้ git rebase ครั้งแรก", null, null]);
    expect(customIds(b.sent[1].payload as never)).toEqual([]);
  });

  const SESSION = "3f1c2a64-1d2b-4c3d-9e8f-0a1b2c3d4e51";

  it.each([SESSION, null])("captures the open session %s with one read before showing the form", async (id) => {
    const c = ctx((fn) => fn === "shift_quest_work_open" ? id : null);
    const a = interaction("button");
    await ACTION_HANDLERS.get("rd_close")!(a.i, c, []);
    expect(calls(c)).toEqual([["shift_quest_work_open", c.userId]]);
    expect(a.modals[0].custom_id).toBe(`sq|rd_close_go|${id ?? ""}`);
    expect(a.modals[0].custom_id!.length).toBeLessThanOrEqual(100);
  });

  it("opens on older schemas, but propagates other session-read failures", async () => {
    const old = ctx(() => { throw new QuestDbError("shift_quest_work_open", "42883"); });
    const a = interaction("button");
    await ACTION_HANDLERS.get("rd_close")!(a.i, old, []);
    expect(a.modals[0].custom_id).toBe("sq|rd_close_go|");
    const failed = ctx(() => { throw new QuestDbError("shift_quest_work_open", "08006"); });
    const b = interaction("button");
    await expect(ACTION_HANDLERS.get("rd_close")!(b.i, failed, [])).rejects.toThrow();
    expect(b.modals).toEqual([]);
  });

  it.each([[SESSION], [""], []])("schema 12 submits the captured session, including stale and empty IDs: %j", async (...args) => {
    const b = interaction("modal", { learned: "เข้าใจ session cookie แล้ว", stuck: "redirect วน" });
    const c = ctx((fn) => {
      expect(b.sent[0].how).toBe("deferReply");
      if (fn === "shift_quest_schema_version") return 12;
      if (fn === "shift_quest_round_close") return SESSION;
      throw new Error(`Unexpected call ${fn}`);
    });
    await ACTION_HANDLERS.get("rd_close_go")!(b.i, c, args);
    expect(calls(c)).toEqual([
      ["shift_quest_schema_version"],
      ["shift_quest_round_close", c.userId, args[0] || null, "เข้าใจ session cookie แล้ว", "redirect วน"],
    ]);
    expect(customIds(b.sent[1].payload as never)).toEqual([`sq|prog_help|${SESSION}`]);
    // The schema is cached per API, as with roots.
    await ACTION_HANDLERS.get("rd_close_go")!(b.i, c, args);
    expect(calls(c).filter(([fn]) => fn === "shift_quest_schema_version")).toHaveLength(1);
  });

  it("never falls back to actor-only close after an atomic write fails; a retry keeps the captured ID", async () => {
    let fail = true;
    const c = ctx((fn) => {
      if (fn === "shift_quest_schema_version") return 12;
      if (fn === "shift_quest_round_close") {
        if (fail) throw new QuestError("busy");
        return SESSION;
      }
      throw new Error(`Unexpected call ${fn}`);
    });
    const submit = () => ACTION_HANDLERS.get("rd_close_go")!(interaction("modal", { learned: "ลองใช้ git rebase ครั้งแรก" }).i, c, [SESSION]);
    await expect(submit()).rejects.toThrow("sq:busy");
    fail = false;
    await submit();
    expect(calls(c).map(([fn]) => fn)).toEqual(["shift_quest_schema_version", "shift_quest_round_close", "shift_quest_round_close"]);
    expect(calls(c).slice(1).map((call) => call[2])).toEqual([SESSION, SESSION]);
  });

  it("is for students who have started", async () => {
    const c = ctx();
    c.session = { ...c.session, member_id: null, onboarded: false };
    await expect(ACTION_HANDLERS.get("rd_close")!(interaction("button").i, c, [])).rejects.toThrow(T.notStarted);
  });
});

describe("the encounter's button", () => {
  const round = withEncounter[0];
  const press = async (c: Ctx, r: number | string = round) => {
    const b = interaction("button");
    await ACTION_HANDLERS.get("rd_enc")!(b.i, c, [String(r)]);
    return b;
  };

  it("answers privately with the note: one side quest the presser can take, read from the board, never an edit of the round message", async () => {
    const c = ctx((fn) => (fn === "shift_quest_board" ? boardFixture() : null));
    const b = await press(c);
    expect(calls(c)).toEqual([["shift_quest_board", "1111111111"]]);
    expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply"]);
    expect((b.sent[0].payload as { flags: number }).flags & MessageFlags.Ephemeral).toBeTruthy();
    const card = b.sent[1].payload as never;
    expect(bodyText(card)).toContain(encounterAt(round)!.found);
    expect(bodyText(card)).toContain(R.encounterNoteFine);
    // Only a side quest open to take: never the one in progress or the locked one.
    const ids = customIds(card);
    const take = ids.find((id) => id.startsWith("sq|qb_take|"))!;
    expect([SIDE_IDS[0], SIDE_IDS[3]]).toContain(take.split("|")[2]);
    expect(ids).toContain(`sq|qb_send|${take.split("|")[2]}`);
  });

  it("offers everyone at the fire the same quest in a round, when it is open to them", async () => {
    const picks = new Set<string>();
    for (const user of ["1", "2", "3"]) {
      const c = ctx((fn) => (fn === "shift_quest_board" ? boardFixture({ side: [side(0), side(1), side(2), side(3)] }) : null));
      c.userId = user;
      picks.add(customIds((await press(c)).sent[1].payload as never).find((id) => id.startsWith("sq|qb_take|"))!);
    }
    expect(picks.size).toBe(1);
  });

  it("says so, and points to the board or a plot, when no side quest is open to the presser", async () => {
    const none = ctx((fn) => (fn === "shift_quest_board" ? boardFixture({ side: [side(2, { locked: true, missing_milestones: [3] })] }) : null));
    let card = (await press(none)).sent[1].payload as never;
    expect(bodyText(card)).toContain(R.encounterNone);
    expect(customIds(card)).toEqual(["sq|is_board", "sq|is_view"]);

    const noPlot = ctx((fn) => (fn === "shift_quest_board" ? boardFixture({ project: null }) : null));
    card = (await press(noPlot)).sent[1].payload as never;
    expect(bodyText(card)).toContain(R.encounterNoPlot);
    expect(customIds(card)).toEqual(["sq|is_claim", "sq|is_view"]);
  });

  it("does nothing for a round without an encounter or a forged round, and is for students who have started", async () => {
    for (const r of [without, "abc", "-1", ""]) {
      const c = ctx();
      const b = await press(c, r);
      expect([r, b.sent, calls(c)]).toEqual([r, [], []]);
    }
    const c = ctx();
    c.session = { ...c.session, member_id: null, onboarded: false };
    await expect(press(c)).rejects.toThrow(T.notStarted);
  });
});


describe("the evening guest's 🎁 check", () => {
  const DAY = "2026-11-18";
  const GIFT = "3f1c2a64-1d2b-4c3d-9e8f-0a1b2c3d4e53";
  const status = (over: Record<string, unknown>) => ({ day: DAY, guest: "boat", looks: ["leaf:seaglass", "bark:driftwood"], ...over });
  const press = async (answer: unknown, day = DAY) => {
    const c = ctx((fn) => {
      if (fn === "shift_quest_schema_version") return 21;
      if (fn === "shift_quest_guest_status") {
        if (answer instanceof Error) throw answer;
        return answer;
      }
      if (fn === "shift_quest_tree_get") {
        return {
          seed: "oak",
          equipped: {},
          owned: ["shape:round", "leaf:forest", "bark:oak", "bloom:cream"],
          gifts: [{ id: GIFT, options: ["leaf:seaglass"] }],
          roots: {},
          stage: 1,
        };
      }
      return null;
    });
    const b = interaction("button");
    await ACTION_HANDLERS.get("rd_guest")!(b.i, c, [day]);
    return { b, c };
  };

  it("won, with the gift waiting: says what the guest left, privately, then the team's gift card to take it", async () => {
    const { b, c } = await press(status({ state: "won", look: "leaf:seaglass", gift: { id: GIFT, options: ["leaf:seaglass"] } }));
    expect(calls(c)[0]).toEqual(["shift_quest_guest_status", "1111111111"]);
    expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply", "followUp"]);
    expect((b.sent[0].payload as { flags: number }).flags & MessageFlags.Ephemeral).toBeTruthy();
    const reveal = viewText(b.sent[1].payload as never);
    expect(reveal).toContain(REVEAL.wonTitle(GUESTS.boat));
    expect(reveal).toContain("แก้วทะเล");
    expect(reveal).toContain(REVEAL.wonWaiting);
    const card = b.sent[2].payload as never;
    expect(viewText(card)).toContain(REVEAL.heading(GUESTS.boat));
    expect(customIds(card)).toContain(`sq|tr_pick|${GIFT}|0`);
    expect((card as { flags: number }).flags & MessageFlags.Ephemeral).toBeTruthy();
  });

  it("won and already taken: says so, no gift card", async () => {
    const { b } = await press(status({ state: "won", look: "leaf:seaglass", gift: null }));
    expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply"]);
    expect(viewText(b.sent[1].payload as never)).toContain(REVEAL.wonTaken);
  });

  it.each([
    ["lost", REVEAL.lostTitle(GUESTS.boat), REVEAL.lost],
    ["full", REVEAL.fullTitle(GUESTS.boat), REVEAL.full(GUESTS.boat)],
    ["away", REVEAL.awayTitle(GUESTS.boat), REVEAL.away],
    // Settled, the bot missed more than a minute of the rest, and never saw the team: never "away".
    ["unseen", REVEAL.unseenTitle(GUESTS.boat), REVEAL.unseen],
    ["arriving", REVEAL.arrivingTitle, REVEAL.arriving],
    // Settled with the room never read during the rest (the bot was away): never "your team was not there".
    ["quiet", REVEAL.quietTitle(GUESTS.boat), REVEAL.quiet],
    ["noplot", REVEAL.awayTitle(GUESTS.boat), REVEAL.noPlot],
  ])("%s: a warm private line about the presser's own team, never a name", async (state, title, line) => {
    const { b } = await press(status({ state }));
    const text = viewText(b.sent[1].payload as never);
    expect(text).toContain(title);
    expect(text).toContain(line);
    expect(text).not.toMatch(/พลาด|ยังไม่ได้/);
    expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply"]);
    if (state === "noplot") expect(customIds(b.sent[1].payload as never)).toEqual(["sq|is_claim"]);
  });

  it("a staff night: the private answer and the gift card name the staff who were the guest, and their looks", async () => {
    const staff = (over: Record<string, unknown>) =>
      status({ guest: STAFF_GUEST, staff_names: ["Ann"], looks: ["leaf:ember", "bloom:starlit"], ...over });
    const { b } = await press(staff({ state: "won", look: "leaf:ember", gift: { id: GIFT, options: ["leaf:ember"] } }));
    const reveal = viewText(b.sent[1].payload as never);
    expect(reveal).toContain("🎁 Ann ทิ้งของไว้ให้ทีมคุณ");
    expect(reveal).toContain("ถ่านไฟแดง");
    expect(reveal).toContain(REVEAL.fine);
    expect(viewText(b.sent[2].payload as never)).toContain("ของจาก Ann");
    const lost = viewText(renderView(guestReveal(staff({ state: "lost" }), DAY)));
    expect(lost).toContain("🌟 คืนนี้ Ann แค่แวะมาทักทายทีมคุณ");
    expect(lost).toContain(REVEAL.looks(["สีใบ ถ่านไฟแดง", "ดอก แสงดาว"]));
    // Unnamed staff (no display name on record): still the staff's night.
    expect(viewText(renderView(guestReveal(staff({ state: "away", staff_names: [] }), DAY)))).toContain("พี่ทีม SHIFT");
  });

  it("unseen never reads as away: the bot says it could not see the fire for a while", () => {
    const text = viewText(renderView(guestReveal(status({ state: "unseen" }), DAY)));
    expect(text).toContain(REVEAL.unseen);
    expect(text).not.toContain(REVEAL.away);
    expect(text).toContain(REVEAL.looks(["สีใบ แก้วทะเล", "เปลือกไม้ ไม้ลอยน้ำ"]));
  });

  it("lists what the guest brought on a night without a look", () => {
    expect(viewText(renderView(guestReveal(status({ state: "lost" }), DAY)))).toContain(REVEAL.looks(["สีใบ แก้วทะเล", "เปลือกไม้ ไม้ลอยน้ำ"]));
  });

  it("answers that the guest has gone: an old button, a gone night, or a database without the guest (42883)", async () => {
    const answers: [unknown, string][] = [
      [status({ state: "won", look: "leaf:seaglass" }), "2026-11-17"],
      [{ state: "gone", day: DAY }, DAY],
      [new QuestDbError("shift_quest_guest_status", "42883"), DAY],
      [status({ state: "won", guest: "dragon" }), DAY],
    ];
    for (const [answer, day] of answers) {
      const { b } = await press(answer, day);
      expect(viewText(b.sent[1].payload as never)).toContain(REVEAL.goneTitle);
      expect(b.sent.map((x) => x.how)).toEqual(["deferReply", "editReply"]);
    }
    await expect(press(new QuestDbError("shift_quest_guest_status", "08006"))).rejects.toThrow();
  });

  it("ignores a forged day, and is for students who have started", async () => {
    for (const day of ["", "tonight", "2026-11-1"]) {
      const { b, c } = await press(status({ state: "lost" }), day);
      expect([b.sent, calls(c)]).toEqual([[], []]);
    }
    const c = ctx();
    c.session = { ...c.session, member_id: null, onboarded: false };
    await expect(ACTION_HANDLERS.get("rd_guest")!(interaction("button").i, c, [DAY])).rejects.toThrow(T.notStarted);
  });

  it("keeps the check's button under Discord's limits", () => {
    expect(CALL.btnCheck.length).toBeLessThanOrEqual(80);
  });
});

describe("island reflections", () => {
  it("opens the shared learned and optional stuck form", async () => {
    const b = interaction("button");
    await ACTION_HANDLERS.get("is_reflect")!(b.i, ctx(), []);
    const campfire = interaction("button");
    await ACTION_HANDLERS.get("rd_close")!(campfire.i, ctx(), []);
    expect(b.modals[0].custom_id).toBe("sq|is_reflect_go");
    expect(b.modals[0].components).toEqual(campfire.modals[0].components);
    expect(JSON.stringify(b.modals[0])).toContain(`"min_length":${LEARNED_MIN}`);
    expect(JSON.stringify(b.modals[0])).toContain('"max_length":1000');
  });

  it.each(["", "ติด API"])("defers privately before database access, saves without changing any work session (stuck: %s)", async (stuck) => {
    const b = interaction("modal", { learned: "ลองใช้ git rebase ครั้งแรก", stuck });
    const id = "3f1c2a64-1d2b-4c3d-9e8f-0a1b2c3d4e51";
    const c = ctx((fn) => {
      expect(b.sent[0]).toEqual({ how: "deferReply", payload: { flags: MessageFlags.Ephemeral } });
      return fn === "shift_quest_island" ? { project: { id: "p" } } : id;
    });
    await ACTION_HANDLERS.get("is_reflect_go")!(b.i, c, []);
    expect(calls(c)).toEqual([
      ["shift_quest_island", c.userId],
      ["shift_quest_progress_add", c.userId, I.reflectionChanged, "ลองใช้ git rebase ครั้งแรก", null, stuck || null, null, "private", null],
    ]);
    expect(b.sent.map((s) => s.how)).toEqual(["deferReply", "editReply"]);
    const card = b.sent[1].payload as never;
    expect(viewText(card)).toContain(R.closedTitle);
    expect(viewText(card)).toContain(R.closed);
    expect(viewText(card)).toContain(R.closedFine);
    expect(customIds(card)).toEqual(stuck ? [`sq|prog_help|${id}`] : []);
  });

  it("offers a plot if the project is missing at submit time, without saving an unattached note", async () => {
    const c = ctx(() => ({ project: null }));
    const b = interaction("modal", { learned: "ลองใช้ git rebase ครั้งแรก" });
    await ACTION_HANDLERS.get("is_reflect_go")!(b.i, c, []);
    expect(calls(c)).toEqual([["shift_quest_island", c.userId]]);
    expect(bodyText(b.sent[1].payload as never)).toContain(I.noPlot);
    expect(customIds(b.sent[1].payload as never)).toEqual(["sq|is_claim", "sq|is_view"]);
  });

  it("lets the normal router handle RPC refusals after deferring", async () => {
    const c = ctx((fn) => {
      if (fn === "shift_quest_island") return { project: { id: "p" } };
      throw new QuestError("not_student");
    });
    const b = interaction("modal", { learned: "ลองใช้ git rebase ครั้งแรก" });
    await expect(ACTION_HANDLERS.get("is_reflect_go")!(b.i, c, [])).rejects.toThrow("sq:not_student");
    expect(b.sent.map((s) => s.how)).toEqual(["deferReply"]);
  });

  it.each(["is_reflect", "is_reflect_go"])("%s requires an onboarded student", async (action) => {
    const c = ctx();
    c.session = { ...c.session, member_id: null, onboarded: false };
    await expect(ACTION_HANDLERS.get(action)!(interaction(action === "is_reflect" ? "button" : "modal").i, c, [])).rejects.toThrow(T.notStarted);
    expect(calls(c)).toEqual([]);
  });
});
