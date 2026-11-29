import type { AbVariant } from "./ab";
import { FUNNEL_STEPS, type FunnelRow } from "./funnel";

/**
 * The landing page A/B test: A is the old page, B the remake. The server tags
 * each funnel event with the version the browser was shown (event_data.variant,
 * from the el_ab cookie), and only real assignments are tagged; a ?ab= preview
 * is marked preview: true instead. This turns those rows into one comparison
 * per funnel step.
 *
 * A cohort is the browsers (sid) that saw one version of the landing page.
 * Each browser's clock starts at its first tagged landing: a later step counts
 * only if it happened at or after that moment, tagged or not, since the
 * sign-up and pay pages may be opened later. Left out of both cohorts:
 * - a browser tagged with both versions (the cookie is sticky, so rare);
 * - a browser that ever previewed a version with ?ab=;
 * - a browser that had already opened sign-up (or got further) before its
 *   first tagged landing: the version it then saw can't have sent it there.
 *   This is decided by what happened before the browser saw a version, so it
 *   takes the same share out of A and B and doesn't tilt the comparison.
 *
 * Only one row is called: opening sign-up, the step the plan was sized for,
 * and only once each version reaches the plan or sign-up closes, whichever
 * comes first. Calling it at every refresh would find a winner by chance far
 * more often than 1 time in 20. The other rows are shown for reference.
 */

/** People per version the plan asked for: enough to see a 10 point lift in opening sign-up from about 65%. */
export const AB_PLANNED_PER_VARIANT = 350;

/** The one row the plan was sized for, and the only one that gets a call. */
export const AB_PRIMARY_STEP = "join";

/** The primary row's difference counts when its two-sided p-value is under this. */
export const AB_SIGNIFICANCE = 0.05;

/** The split between A and B is flagged when its p-value is under this. */
export const AB_SPLIT_ALERT = 0.01;

/** The steps compared, in funnel order. The first one is the cohort itself. */
export const AB_STEPS = [
  { key: "landing", label: "Saw the page" },
  { key: "join", label: "Opened sign-up" },
  { key: "submitted", label: "Signed up" },
  { key: "paid", label: "Paid" },
] as const;

export type AbStepKey = (typeof AB_STEPS)[number]["key"];

/**
 * The primary row's call. "running, no call yet" until each version reaches
 * the plan or sign-up closes; the other rows are always "for reference only".
 */
export type AbVerdict = "B ahead" | "A ahead" | "no clear difference" | "running, no call yet" | "for reference only";

export type AbArmCount = {
  /** Browsers in this cohort that reached the step. */
  people: number;
  /** people / the cohort's landing count (0..1), or null when the cohort is empty. */
  rate: number | null;
};

export type AbStepResult = {
  key: AbStepKey;
  label: string;
  /** The row the plan was sized for (opening sign-up). */
  primary: boolean;
  a: AbArmCount;
  b: AbArmCount;
  /** B's rate minus A's, in percentage points. Null for the landing row or an empty cohort. */
  diffPoints: number | null;
  /** 95% interval for that difference, in percentage points (Newcombe's hybrid score interval). */
  ci95: { low: number; high: number } | null;
  /** Two-sided p-value of Fisher's exact test. */
  p: number | null;
  /** Null for the landing row. */
  verdict: AbVerdict | null;
};

export type AbSummary = {
  /** The earliest tagged event (ISO timestamp), or null when the test has no data yet. */
  startedAt: string | null;
  /** People per version the plan asked for. */
  planned: number;
  /** Cohort sizes: browsers that saw each version. */
  landings: { a: number; b: number };
  /** The smaller cohort as a share of the plan (0..1, capped at 1). */
  progress: number;
  /** Browsers that saw a version but are left out of both cohorts, by reason. */
  left: {
    /** Tagged with both versions. The cookie is sticky, so this should stay near 0. */
    mixed: number;
    /** Previewed a version with ?ab= at some point. */
    previewed: number;
    /** Had already opened sign-up, signed up or paid before they first saw a version. */
    alreadyIn: number;
  };
  /** Whether sign-up has closed (passed in by the caller). */
  closed: boolean;
  /** Whether the primary row gets its call: each version reached the plan, or sign-up closed. */
  final: boolean;
  /** Sample ratio check: are the cohorts a plausible 50/50 split? */
  split: { p: number | null; flagged: boolean };
  steps: AbStepResult[];
};

/** erfc(x), Numerical Recipes' Chebyshev fit: relative error under 1.2e-7 everywhere. */
function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

/** Two-sided p-value for a standard normal z. */
export function twoSidedP(z: number): number {
  return Math.min(1, erfc(Math.abs(z) / Math.SQRT2));
}

/** 97.5th percentile of the standard normal, for a 95% interval. */
const Z_95 = 1.959963984540054;

/** ln(0!) to ln(n!). */
function logFactorials(n: number): number[] {
  const out = [0];
  for (let i = 1; i <= n; i++) out.push(out[i - 1] + Math.log(i));
  return out;
}

/**
 * Fisher's exact test, two-sided: xA of nA against xB of nB. The p-value adds
 * every table with the same totals that is no more likely than the one seen
 * (as R's fisher.test does). Exact at any count, so a handful of sign-ups
 * can't look like a win the way they can under a z-test.
 */
export function fisherExactP(xA: number, nA: number, xB: number, nB: number): number {
  const n = nA + nB;
  const k = xA + xB;
  const lf = logFactorials(n);
  const logChoose = (m: number, r: number) => lf[m] - lf[r] - lf[m - r];
  const logTotal = logChoose(n, k);
  const prob = (x: number) => Math.exp(logChoose(nA, x) + logChoose(nB, k - x) - logTotal);
  const seen = prob(xA) * (1 + 1e-7);
  let p = 0;
  for (let x = Math.max(0, k - nB); x <= Math.min(k, nA); x++) {
    const px = prob(x);
    if (px <= seen) p += px;
  }
  return Math.min(1, p);
}

/** Wilson score 95% interval for x of n. */
function wilson(x: number, n: number): { low: number; high: number } {
  const p = x / n;
  const z2 = Z_95 * Z_95;
  const scale = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / scale;
  const half = (Z_95 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / scale;
  return { low: Math.max(0, center - half), high: Math.min(1, center + half) };
}

/**
 * Compare B against A for one step: xA of nA people in A, xB of nB in B.
 * Fisher's exact test for the p-value; Newcombe's hybrid score interval
 * (from each side's Wilson interval) for the difference, which stays honest
 * at small counts where the plain normal interval is too narrow.
 */
export function compareProportions(
  xA: number,
  nA: number,
  xB: number,
  nB: number,
): { diffPoints: number; ci95: { low: number; high: number }; p: number } | null {
  if (nA <= 0 || nB <= 0) return null;
  const pA = xA / nA;
  const pB = xB / nB;
  const diff = pB - pA;
  const wA = wilson(xA, nA);
  const wB = wilson(xB, nB);
  const low = diff - Math.sqrt((pB - wB.low) ** 2 + (wA.high - pA) ** 2);
  const high = diff + Math.sqrt((wB.high - pB) ** 2 + (pA - wA.low) ** 2);
  return { diffPoints: diff * 100, ci95: { low: low * 100, high: high * 100 }, p: fisherExactP(xA, nA, xB, nB) };
}

/**
 * Sample ratio check: how likely a split this uneven is when each browser has
 * a 50/50 chance. Binomial test by normal approximation, with a continuity
 * correction so small counts aren't flagged too eagerly.
 */
export function splitP(a: number, b: number): number | null {
  const n = a + b;
  if (n <= 0) return null;
  const z = Math.max(0, Math.abs(a - b) - 1) / Math.sqrt(n);
  return twoSidedP(z);
}

/** Steps that mean a browser was already in sign-up: everything in the funnel after the landing page. */
const SIGNUP_STEPS = new Set<string>(FUNNEL_STEPS.map((s) => s.key).filter((k) => k !== "landing"));

type AbEvent = { sid: string; step: string; variant: AbVariant | null; preview: boolean; at: number };

function parse(row: FunnelRow): AbEvent | null {
  const d = row.event_data;
  if (!d || typeof d !== "object") return null;
  const { sid, step, variant, preview } = d as Record<string, unknown>;
  if (typeof sid !== "string" || !sid || typeof step !== "string") return null;
  const at = Date.parse(row.created_at);
  if (!Number.isFinite(at)) return null;
  return { sid, step, variant: variant === "a" || variant === "b" ? variant : null, preview: preview === true, at };
}

/** A browser's first tagged landing: when, and every version it was tagged with. */
type Entry = { at: number; variants: Set<AbVariant> };

/**
 * Count each version's cohort through the funnel and compare B with A at every
 * step. Pass closed: true once sign-up has closed, so the primary row gets its
 * call even if the plan wasn't reached.
 */
export function summarizeAbTest(rows: FunnelRow[], { closed = false }: { closed?: boolean } = {}): AbSummary {
  const entries = new Map<string, Entry>();
  const previewed = new Set<string>();
  /** step -> sid -> its first and last time at that step. */
  const times = new Map<string, Map<string, { first: number; last: number }>>();
  let started: { at: number; iso: string } | null = null;

  for (const row of rows) {
    const e = parse(row);
    if (!e) continue;
    if (e.variant && (!started || e.at < started.at)) started = { at: e.at, iso: row.created_at };
    if (e.preview) previewed.add(e.sid);
    if (e.step === "landing" && e.variant) {
      const entry = entries.get(e.sid);
      if (!entry) entries.set(e.sid, { at: e.at, variants: new Set([e.variant]) });
      else {
        entry.variants.add(e.variant);
        entry.at = Math.min(entry.at, e.at);
      }
    }
    if (!times.has(e.step)) times.set(e.step, new Map());
    const bySid = times.get(e.step)!;
    const t = bySid.get(e.sid);
    if (!t) bySid.set(e.sid, { first: e.at, last: e.at });
    else {
      t.first = Math.min(t.first, e.at);
      t.last = Math.max(t.last, e.at);
    }
  }

  const left = { mixed: 0, previewed: 0, alreadyIn: 0 };
  const cohort = { a: new Map<string, number>(), b: new Map<string, number>() };
  const inSignupBefore = (sid: string, at: number) => {
    for (const step of SIGNUP_STEPS) {
      const t = times.get(step)?.get(sid);
      if (t && t.first < at) return true;
    }
    return false;
  };
  for (const [sid, entry] of entries) {
    if (entry.variants.size > 1) left.mixed++;
    else if (previewed.has(sid)) left.previewed++;
    else if (inSignupBefore(sid, entry.at)) left.alreadyIn++;
    else cohort[[...entry.variants][0]].set(sid, entry.at);
  }

  const nA = cohort.a.size;
  const nB = cohort.b.size;
  const final = closed || (nA >= AB_PLANNED_PER_VARIANT && nB >= AB_PLANNED_PER_VARIANT);
  /** Browsers in a cohort that reached the step at or after they first saw their version. */
  const countIn = (members: Map<string, number>, step: string) => {
    const bySid = times.get(step);
    if (!bySid) return 0;
    let n = 0;
    for (const [sid, since] of members) if ((bySid.get(sid)?.last ?? -Infinity) >= since) n++;
    return n;
  };
  const arm = (people: number, n: number): AbArmCount => ({ people, rate: n > 0 ? people / n : null });

  const steps = AB_STEPS.map((s): AbStepResult => {
    const landing = s.key === "landing";
    const primary = s.key === AB_PRIMARY_STEP;
    const xA = landing ? nA : countIn(cohort.a, s.key);
    const xB = landing ? nB : countIn(cohort.b, s.key);
    const test = landing ? null : compareProportions(xA, nA, xB, nB);
    let verdict: AbVerdict | null = null;
    if (!landing && !primary) verdict = "for reference only";
    else if (primary) {
      if (!test || !final) verdict = "running, no call yet";
      else if (test.p < AB_SIGNIFICANCE && test.diffPoints !== 0) verdict = test.diffPoints > 0 ? "B ahead" : "A ahead";
      else verdict = "no clear difference";
    }
    return {
      key: s.key,
      label: s.label,
      primary,
      a: arm(xA, nA),
      b: arm(xB, nB),
      diffPoints: test?.diffPoints ?? null,
      ci95: test?.ci95 ?? null,
      p: test?.p ?? null,
      verdict,
    };
  });

  const ratio = splitP(nA, nB);
  return {
    startedAt: started?.iso ?? null,
    planned: AB_PLANNED_PER_VARIANT,
    landings: { a: nA, b: nB },
    progress: Math.min(1, Math.min(nA, nB) / AB_PLANNED_PER_VARIANT),
    left,
    closed,
    final,
    split: { p: ratio, flagged: ratio !== null && ratio < AB_SPLIT_ALERT },
    steps,
  };
}
