import {
  AB_PLANNED_PER_VARIANT,
  compareProportions,
  fisherExactP,
  splitP,
  summarizeAbTest,
  type AbStepKey,
  type AbSummary,
} from "../ab-summary";
import type { FunnelRow } from "../funnel";

// Reference values below were worked out independently of this code: Fisher's
// exact p from exact binomial coefficients (rational arithmetic), Newcombe's
// interval from the Wilson formula, and the split check from erfc.

let counter = 0;
/** A fresh browser id shaped like the real ones (a UUID from localStorage). */
const newSid = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`;

const event = (sid: string, step: string, at: string, extra: Record<string, string | boolean> = {}): FunnelRow => ({
  event_data: { sid, step, host: "passionseed.org", ...extra },
  created_at: at,
});

/**
 * `n` browsers shown version `variant`. The first `join` of them open sign-up,
 * the first `submitted` sign up and the first `paid` pay. Later steps carry the
 * variant tag too (the cookie is site-wide), except paid, which comes in untagged
 * the way a pay page opened later can.
 */
function cohort(
  variant: "a" | "b",
  n: number,
  { join = 0, submitted = 0, paid = 0 }: { join?: number; submitted?: number; paid?: number } = {},
  day = "2026-11-30",
): FunnelRow[] {
  const rows: FunnelRow[] = [];
  for (let i = 0; i < n; i++) {
    const sid = newSid();
    rows.push(event(sid, "landing", `${day}T05:00:00Z`, { variant, source: "ig" }));
    if (variant === "b" && i < join) rows.push(event(sid, "cta_click", `${day}T05:01:00Z`, { variant, detail: "hero" }));
    if (i < join) rows.push(event(sid, "join", `${day}T05:02:00Z`, { variant, source: "ig" }));
    if (i < join) rows.push(event(sid, "screen:about", `${day}T05:03:00Z`, { variant }));
    if (i < submitted) rows.push(event(sid, "submitted", `${day}T05:10:00Z`, { variant, mode: "solo" }));
    if (i < paid) rows.push(event(sid, "paid", `${day}T06:00:00Z`));
  }
  return rows;
}

const step = (summary: AbSummary, key: AbStepKey) => summary.steps.find((s) => s.key === key)!;

describe("summarizeAbTest", () => {
  it("has nothing to say with no rows", () => {
    const s = summarizeAbTest([]);
    expect(s.startedAt).toBeNull();
    expect(s.landings).toEqual({ a: 0, b: 0 });
    expect(s.left).toEqual({ mixed: 0, previewed: 0, alreadyIn: 0 });
    expect(s.final).toBe(false);
    expect(s.closed).toBe(false);
    expect(s.progress).toBe(0);
    expect(s.planned).toBe(AB_PLANNED_PER_VARIANT);
    expect(s.split).toEqual({ p: null, flagged: false });
    expect(s.steps.map((r) => r.key)).toEqual(["landing", "join", "submitted", "paid"]);
    expect(s.steps.map((r) => r.primary)).toEqual([false, true, false, false]);
    expect(s.steps.map((r) => r.verdict)).toEqual([null, "running, no call yet", "for reference only", "for reference only"]);
    for (const r of s.steps) {
      expect(r.a).toEqual({ people: 0, rate: null });
      expect(r.b).toEqual({ people: 0, rate: null });
      expect(r.diffPoints).toBeNull();
      expect(r.ci95).toBeNull();
      expect(r.p).toBeNull();
    }
  });

  it("ignores untagged rows and anything that isn't a real a or b", () => {
    const before = newSid();
    const junk = newSid();
    const rows: FunnelRow[] = [
      // From before the test: no variant.
      event(before, "landing", "2026-11-28T03:00:00Z"),
      event(before, "join", "2026-11-28T03:01:00Z"),
      // A stray value must not count.
      event(junk, "landing", "2026-11-29T03:00:00Z", { variant: "qa-a" }),
      event(junk, "landing", "2026-11-29T03:00:00Z", { variant: "c" }),
      { event_data: null, created_at: "2026-11-29T03:00:00Z" },
      { event_data: { step: "landing", variant: "a" }, created_at: "2026-11-29T03:00:00Z" },
      { event_data: { sid: newSid(), step: "landing", variant: "a" }, created_at: "not a date" },
      { event_data: "landing", created_at: "2026-11-29T03:00:00Z" },
    ];
    const s = summarizeAbTest(rows);
    expect(s.startedAt).toBeNull();
    expect(s.landings).toEqual({ a: 0, b: 0 });
    expect(step(s, "join").a.people).toBe(0);
    expect(step(s, "join").b.people).toBe(0);
  });

  it("starts at the earliest tagged event, whatever order the rows come in", () => {
    const sid = newSid();
    const rows: FunnelRow[] = [
      event(sid, "join", "2026-11-30T09:00:00Z", { variant: "b" }),
      event(sid, "landing", "2026-11-30T08:59:00Z", { variant: "b" }),
      event(newSid(), "landing", "2026-11-30T11:00:00Z", { variant: "a" }),
      // Earlier, but untagged: not part of the test.
      event(newSid(), "landing", "2026-11-29T01:00:00Z"),
    ];
    expect(summarizeAbTest(rows).startedAt).toBe("2026-11-30T08:59:00Z");
  });

  it("drops a browser seen in both versions from both, and counts it as mixed", () => {
    const both = newSid();
    const rows: FunnelRow[] = [
      ...cohort("a", 3, { join: 1 }),
      ...cohort("b", 2, { join: 2 }),
      event(both, "landing", "2026-11-30T05:00:00Z", { variant: "a" }),
      event(both, "landing", "2026-12-01T05:00:00Z", { variant: "b" }),
      event(both, "join", "2026-12-01T05:01:00Z", { variant: "b" }),
    ];
    const s = summarizeAbTest(rows);
    expect(s.left).toEqual({ mixed: 1, previewed: 0, alreadyIn: 0 });
    expect(s.landings).toEqual({ a: 3, b: 2 });
    expect(step(s, "join").a.people).toBe(1);
    expect(step(s, "join").b.people).toBe(2);
  });

  it("follows a cohort to later steps, tagged or not, once per browser", () => {
    const twice = newSid();
    const outsider = newSid();
    const quizzer = newSid();
    const rows: FunnelRow[] = [
      ...cohort("a", 2),
      // Saw A and opened sign-up twice.
      event(twice, "landing", "2026-11-30T10:00:00Z", { variant: "a" }),
      event(twice, "landing", "2026-11-30T12:00:00Z", { variant: "a" }),
      event(twice, "join", "2026-11-30T10:01:00Z", { variant: "a" }),
      event(twice, "join", "2026-11-30T12:01:00Z", { variant: "a" }),
      // Took the quiz and landed before the test: that doesn't count as being in sign-up already.
      event(quizzer, "quiz_done", "2026-11-28T10:00:00Z", { detail: "water" }),
      event(quizzer, "landing", "2026-11-28T10:05:00Z"),
      event(quizzer, "landing", "2026-11-30T10:00:00Z", { variant: "a" }),
      // Opened sign-up a day later from an old tab: untagged, still counts.
      event(quizzer, "join", "2026-12-01T10:00:00Z"),
      // Opened sign-up without ever landing in the test: belongs to no cohort.
      event(outsider, "join", "2026-11-30T10:00:00Z", { variant: "b" }),
      event(outsider, "submitted", "2026-11-30T10:05:00Z", { variant: "b" }),
    ];
    const s = summarizeAbTest(rows);
    expect(s.landings).toEqual({ a: 4, b: 0 });
    expect(s.left).toEqual({ mixed: 0, previewed: 0, alreadyIn: 0 });
    expect(step(s, "join").a).toEqual({ people: 2, rate: 0.5 });
    expect(step(s, "join").b).toEqual({ people: 0, rate: null });
    expect(step(s, "submitted").b.people).toBe(0);
  });

  it("leaves out a browser that was already in sign-up before it first saw a version", () => {
    const returningPayer = newSid();
    const invited = newSid();
    const fresh = newSid();
    const rows: FunnelRow[] = [
      // Signed up and paid on 20 Nov, then came back to the page during the test and drew A.
      event(returningPayer, "landing", "2026-11-20T03:00:00Z"),
      event(returningPayer, "join", "2026-11-20T03:01:00Z"),
      event(returningPayer, "submitted", "2026-11-20T03:10:00Z"),
      event(returningPayer, "paid", "2026-11-20T04:00:00Z"),
      event(returningPayer, "landing", "2026-12-01T03:00:00Z", { variant: "a" }),
      event(returningPayer, "paid", "2026-12-01T03:05:00Z", { variant: "a" }),
      // Came straight to sign-up from a friend's invite link, then looked at the page (B).
      event(invited, "join", "2026-11-30T03:00:00Z", { variant: "b", source: "team" }),
      event(invited, "landing", "2026-11-30T03:02:00Z", { variant: "b" }),
      event(invited, "submitted", "2026-11-30T03:10:00Z", { variant: "b" }),
      // A new visitor to B who leaves.
      event(fresh, "landing", "2026-11-30T05:00:00Z", { variant: "b" }),
    ];
    const s = summarizeAbTest(rows);
    expect(s.left).toEqual({ mixed: 0, previewed: 0, alreadyIn: 2 });
    expect(s.landings).toEqual({ a: 0, b: 1 });
    for (const key of ["join", "submitted", "paid"] as const) {
      expect(step(s, key).a.people).toBe(0);
      expect(step(s, key).b.people).toBe(0);
    }
  });

  it("leaves out a browser that ever previewed with ?ab=, even one counted before", () => {
    const switched = newSid();
    const rows: FunnelRow[] = [
      ...cohort("a", 2),
      // Drawn into B, then previewed A (?ab=a) and signed up while looking at it.
      event(switched, "landing", "2026-11-30T05:00:00Z", { variant: "b" }),
      event(switched, "landing", "2026-11-30T06:00:00Z", { preview: true }),
      event(switched, "join", "2026-11-30T06:01:00Z", { preview: true }),
      event(switched, "submitted", "2026-11-30T06:10:00Z", { preview: true }),
    ];
    const s = summarizeAbTest(rows);
    expect(s.left).toEqual({ mixed: 0, previewed: 1, alreadyIn: 0 });
    expect(s.landings).toEqual({ a: 2, b: 0 });
    expect(step(s, "join").b.people).toBe(0);
  });

  it("calls the main row only once sign-up has closed (or the plan is reached), with rates out of each cohort's landings", () => {
    const rows = [
      ...cohort("a", 200, { join: 100, submitted: 40, paid: 20 }),
      ...cohort("b", 200, { join: 140, submitted: 52, paid: 30 }),
    ];
    const running = summarizeAbTest(rows);
    expect(running.final).toBe(false);
    expect(step(running, "join").verdict).toBe("running, no call yet");

    const s = summarizeAbTest(rows, { closed: true });
    expect(s.final).toBe(true);
    expect(s.split.flagged).toBe(false);
    expect(step(s, "landing")).toMatchObject({ a: { people: 200, rate: 1 }, b: { people: 200, rate: 1 }, p: null, verdict: null });

    const join = step(s, "join");
    expect(join.primary).toBe(true);
    expect(join.a).toEqual({ people: 100, rate: 0.5 });
    expect(join.b).toEqual({ people: 140, rate: 0.7 });
    expect(join.diffPoints).toBeCloseTo(20, 9);
    expect(join.p).toBeCloseTo(6.468148e-5, 9);
    expect(join.ci95!.low).toBeCloseTo(10.4228, 3);
    expect(join.ci95!.high).toBeCloseTo(29.0676, 3);
    expect(join.verdict).toBe("B ahead");

    // 26% vs 20% signed up: shown, never called.
    const submitted = step(s, "submitted");
    expect(submitted.primary).toBe(false);
    expect(submitted.a.rate).toBeCloseTo(0.2, 12);
    expect(submitted.b.rate).toBeCloseTo(0.26, 12);
    expect(submitted.p).toBeCloseTo(0.191066, 5);
    expect(submitted.ci95!.low).toBeCloseTo(-2.2607, 3);
    expect(submitted.ci95!.high).toBeCloseTo(14.1658, 3);
    expect(submitted.verdict).toBe("for reference only");

    expect(step(s, "paid").a.rate).toBeCloseTo(0.1, 12);
    expect(step(s, "paid").b.rate).toBeCloseTo(0.15, 12);
    expect(step(s, "paid").verdict).toBe("for reference only");
  });

  it("calls it for A when the old page does better", () => {
    const s = summarizeAbTest([...cohort("a", 200, { join: 130 }), ...cohort("b", 200, { join: 104 })], { closed: true });
    const join = step(s, "join");
    expect(join.diffPoints).toBeCloseTo(-13, 9);
    expect(join.p).toBeCloseTo(0.0110803, 6);
    expect(join.ci95!.low).toBeCloseTo(-22.3212, 3);
    expect(join.ci95!.high).toBeCloseTo(-3.3428, 3);
    expect(join.verdict).toBe("A ahead");
  });

  it("finds no clear difference when the versions are about the same", () => {
    const s = summarizeAbTest([...cohort("a", 100, { join: 65 }), ...cohort("b", 100, { join: 66 })], { closed: true });
    const join = step(s, "join");
    expect(join.diffPoints).toBeCloseTo(1, 9);
    expect(join.p).toBeCloseTo(1, 9);
    expect(join.ci95!.low).toBeCloseTo(-12.0038, 3);
    expect(join.ci95!.high).toBeCloseTo(13.9569, 3);
    expect(join.verdict).toBe("no clear difference");
  });

  it("matches reference values for uneven cohorts just short of significance", () => {
    const s = summarizeAbTest([...cohort("a", 150, { join: 90 }), ...cohort("b", 160, { join: 112 })], { closed: true });
    const join = step(s, "join");
    expect(join.diffPoints).toBeCloseTo(10, 9);
    expect(join.p).toBeCloseTo(0.0739240, 6);
    expect(join.ci95!.low).toBeCloseTo(-0.6046, 3);
    expect(join.ci95!.high).toBeCloseTo(20.3442, 3);
    expect(join.verdict).toBe("no clear difference");
    expect(s.progress).toBeCloseTo(150 / 350, 12);
  });

  it("makes no call before the plan is reached or sign-up closes, however big the gap", () => {
    const s = summarizeAbTest([...cohort("a", 20, { join: 12 }), ...cohort("b", 20, { join: 4 })]);
    const join = step(s, "join");
    expect(join.p).toBeCloseTo(0.0224774, 6);
    expect(s.final).toBe(false);
    expect(join.verdict).toBe("running, no call yet");
  });

  it("makes the call once both versions reach the plan, even before sign-up closes", () => {
    const s = summarizeAbTest([...cohort("a", 350, { join: 245 }), ...cohort("b", 350, { join: 280 })]);
    const join = step(s, "join");
    expect(s.final).toBe(true);
    expect(join.p).toBeCloseTo(0.00293677, 7);
    expect(join.ci95!.low).toBeCloseTo(3.5873, 3);
    expect(join.ci95!.high).toBeCloseTo(16.3109, 3);
    expect(join.verdict).toBe("B ahead");
  });

  it("doesn't make a handful of payments look like a win", () => {
    // 0 vs 4 paid of 30: a z-test said p 0.038; the exact p is 0.112 and the range includes 0.
    const s = summarizeAbTest([...cohort("a", 30, { join: 20, submitted: 5 }), ...cohort("b", 30, { join: 20, submitted: 5, paid: 4 })], {
      closed: true,
    });
    const paid = step(s, "paid");
    expect(paid.p).toBeCloseTo(0.1123996, 6);
    expect(paid.ci95!.low).toBeCloseTo(-0.5675, 3);
    expect(paid.ci95!.high).toBeCloseTo(29.6813, 3);
    expect(paid.verdict).toBe("for reference only");
  });

  it("flags a split that is too uneven for a fair coin", () => {
    const off = summarizeAbTest([...cohort("a", 300), ...cohort("b", 200)]);
    // (|300 - 200| - 1) / sqrt(500) = 4.4274, p = 9.54e-6.
    expect(off.split.p).toBeCloseTo(9.5369e-6, 9);
    expect(off.split.flagged).toBe(true);

    const fine = summarizeAbTest([...cohort("a", 260), ...cohort("b", 240)]);
    // (20 - 1) / sqrt(500) = 0.8497, p = 0.3955.
    expect(fine.split.p).toBeCloseTo(0.39549, 4);
    expect(fine.split.flagged).toBe(false);
  });

  it("caps progress at the plan", () => {
    const s = summarizeAbTest([...cohort("a", 360), ...cohort("b", 400)]);
    expect(s.progress).toBe(1);
  });
});

describe("compareProportions", () => {
  it("needs people on both sides", () => {
    expect(compareProportions(0, 0, 3, 10)).toBeNull();
    expect(compareProportions(3, 10, 0, 0)).toBeNull();
  });

  it("finds nothing to tell apart when both are 0% or both are 100%, with an honest range", () => {
    const none = compareProportions(0, 40, 0, 50)!;
    expect(none.diffPoints).toBe(0);
    expect(none.p).toBe(1);
    expect(none.ci95.low).toBeCloseTo(-8.7622, 3);
    expect(none.ci95.high).toBeCloseTo(7.1348, 3);
    const all = compareProportions(40, 40, 50, 50)!;
    expect(all.p).toBe(1);
    expect(all.ci95.low).toBeCloseTo(-7.1348, 3);
    expect(all.ci95.high).toBeCloseTo(8.7622, 3);
  });
});

describe("fisherExactP", () => {
  it("matches exact reference values", () => {
    expect(fisherExactP(1, 60, 7, 60)).toBeCloseTo(0.0612453, 6);
    expect(fisherExactP(20, 100, 30, 100)).toBeCloseTo(0.1412067, 6);
    expect(fisherExactP(0, 30, 4, 30)).toBeCloseTo(0.1123996, 6);
  });

  it("is symmetric and never above 1", () => {
    expect(fisherExactP(7, 60, 1, 60)).toBeCloseTo(fisherExactP(1, 60, 7, 60), 12);
    expect(fisherExactP(5, 10, 5, 10)).toBe(1);
  });
});

describe("splitP", () => {
  it("is empty with no one in the test", () => {
    expect(splitP(0, 0)).toBeNull();
  });

  it("doesn't flag a small lopsided start", () => {
    // 7 to 0: (7 - 1) / sqrt(7) = 2.2678, p = 0.0233 (exact binomial: 0.0156).
    expect(splitP(7, 0)).toBeCloseTo(0.023342, 5);
    // 10 to 0 is rare enough: p = 0.0044.
    expect(splitP(10, 0)).toBeCloseTo(0.0044265, 6);
  });

  it("is 1 for an even split and symmetric", () => {
    expect(splitP(50, 50)).toBe(1);
    expect(splitP(120, 180)).toBeCloseTo(splitP(180, 120)!, 12);
    expect(splitP(180, 120)).toBeCloseTo(0.00065834, 7);
  });
});
