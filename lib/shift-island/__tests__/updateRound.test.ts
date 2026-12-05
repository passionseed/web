import { openDayOf, roundView, updateRoundFrom } from "../updateRound";

const RAW = {
  time: "19:10",
  today: "2026-12-01",
  can_book: true,
  tonight: { day: "2026-12-01", booked: false, attended: false, count: 3, round_at: 1764591000, end_at: 1764593100, phase: "open" },
  next: null,
};

describe("updateRoundFrom", () => {
  it("reads the database's state: totals, the caller's seat, never who", () => {
    expect(updateRoundFrom(RAW)).toEqual({
      time: "19:10",
      today: "2026-12-01",
      canBook: true,
      tonight: { day: "2026-12-01", booked: false, attended: false, count: 3, roundAt: 1764591000, endAt: 1764593100, phase: "open" },
      next: null,
    });
  });

  it("is null for nothing to show or a wrong shape", () => {
    expect(updateRoundFrom(null)).toBeNull();
    expect(updateRoundFrom({ ...RAW, tonight: null, next: null })).toBeNull();
    expect(updateRoundFrom({ ...RAW, time: "7pm" })).toBeNull();
    expect(updateRoundFrom({ ...RAW, tonight: { ...RAW.tonight, phase: "soon" } })).toBeNull();
    expect(updateRoundFrom({ ...RAW, tonight: { ...RAW.tonight, count: -1 } })).toBeNull();
  });

  it("keeps tomorrow alone when tonight is not in the answer", () => {
    const s = updateRoundFrom({ ...RAW, tonight: null, next: { day: "2026-12-02", booked: true, count: 2 } });
    expect(s?.next).toEqual({ day: "2026-12-02", booked: true, count: 2 });
    expect(openDayOf(s!)).toBe("2026-12-02");
  });
});

describe("roundView", () => {
  const base = updateRoundFrom(RAW)!;
  const t = base.tonight!;

  it("before the round: book tonight, or the seat at it", () => {
    expect(roundView(base)).toEqual({ result: null, card: { kind: "book", day: "2026-12-01", tonight: true, count: 3 } });
    expect(roundView({ ...base, tonight: { ...t, booked: true } }).card?.kind).toBe("booked");
  });

  it("on now: join with a seat, listen without one", () => {
    expect(roundView({ ...base, tonight: { ...t, phase: "live", booked: true } }).result).toBe("live");
    expect(roundView({ ...base, tonight: { ...t, phase: "live" } }).result).toBe("listen");
    expect(roundView({ ...base, tonight: { ...t, phase: "live", booked: true, attended: true } }).result).toBe("joined");
  });

  it("over: joined or away above tomorrow's booking; nothing to say without a seat", () => {
    const next = { day: "2026-12-02", booked: false, count: 0 };
    const away = roundView({ ...base, tonight: { ...t, phase: "over", booked: true }, next });
    expect(away).toEqual({ result: "away", card: { kind: "book", day: "2026-12-02", tonight: false, count: 0 } });
    expect(roundView({ ...base, tonight: { ...t, phase: "over" }, next }).result).toBeNull();
    // The season's last night is over: nothing left to book.
    expect(roundView({ ...base, tonight: { ...t, phase: "over" }, next: null }).card).toBeNull();
  });
});
