/**
 * Rank and the onsite cut on the Elemental island (Big, 2026-12-07; Linear
 * HAC-118). Pure: data comes from lib/supabase/elemental-island-rank.ts.
 *
 * THE FORMULA (one place, change it here; tests in __tests__/island-rank.test.ts):
 *   1. Only teams at least two staff members or mentors have scored are
 *      ranked (elemental_team_onsite_scores, 0-100, the team notes page's
 *      quick scale). Big, 2026-12-07: "2 staff". One score alone gives no rank.
 *   2. Higher average staff score first.
 *   3. Same average: more filled board evidence columns first (0-7, the
 *      island's tree stage).
 *   4. Still the same: the same rank (1, 2, 2, 4).
 * No decision in Linear (HAC-107 judging) or the board-story-rank branch
 * (approval order of IG Story proof, a different leaderboard) settled it, so
 * this is the brief's default, for Big to change.
 *
 * Zones: rank 1-20 is "onsite" (the top 20 go to Demo Day), 21-30 is "open"
 * (10 more are picked after judging, so not final), everything else "rest".
 * Ties at the edge keep their rank, so a zone can hold one or two more teams.
 * Nothing here is final until judging: the page says so.
 */

export const ONSITE_CUT = 20;
/** How many people must have scored a team before it gets a rank (Big, 2026-12-07). */
export const MIN_SCORERS = 2;
export const OPEN_UNTIL = 30;

export type RankZone = "onsite" | "open" | "rest";

export interface RankInput {
  slot: number;
  /** Every staff member's latest 0-100 score for this team. */
  scores: readonly number[];
  /** Filled board evidence columns, 0..7. */
  counted: number;
}

export interface RankedTeam {
  slot: number;
  rank: number;
  zone: RankZone;
}

export interface IslandRanking {
  /** Ranked teams, best first. */
  ranked: RankedTeam[];
  /** Teams fewer than MIN_SCORERS people have scored (no rank). */
  unrated: number[];
}

/** Sum and count of valid whole-number scores, or null when fewer than MIN_SCORERS people gave one. */
function tally(scores: readonly number[]): { sum: number; n: number } | null {
  const valid = scores.filter((s) => typeof s === "number" && Number.isInteger(s) && s >= 0 && s <= 100);
  return valid.length >= MIN_SCORERS ? { sum: valid.reduce((a, b) => a + b, 0), n: valid.length } : null;
}

export function zoneFor(rank: number): RankZone {
  if (rank <= ONSITE_CUT) return "onsite";
  if (rank <= OPEN_UNTIL) return "open";
  return "rest";
}

/** The ranking. Deterministic: equal teams share a rank and are listed by plot number. */
export function rankIslandTeams(inputs: readonly RankInput[]): IslandRanking {
  const scored: { slot: number; sum: number; n: number; counted: number }[] = [];
  const unrated: number[] = [];
  for (const t of inputs) {
    const score = tally(t.scores);
    if (score === null) unrated.push(t.slot);
    else scored.push({ slot: t.slot, ...score, counted: Number.isFinite(t.counted) ? t.counted : 0 });
  }
  // Averages compared exactly (sumA / nA vs sumB / nB by cross-multiplying whole numbers): no rounding can flip or merge them.
  const byAverage = (a: { sum: number; n: number }, b: { sum: number; n: number }) => b.sum * a.n - a.sum * b.n;
  scored.sort((a, b) => byAverage(a, b) || b.counted - a.counted || a.slot - b.slot);
  const ranked: RankedTeam[] = [];
  scored.forEach((t, i) => {
    const prev = scored[i - 1];
    const rank = prev && byAverage(prev, t) === 0 && prev.counted === t.counted ? ranked[i - 1].rank : i + 1;
    ranked.push({ slot: t.slot, rank, zone: zoneFor(rank) });
  });
  return { ranked, unrated: unrated.sort((a, b) => a - b) };
}

/**
 * Thai copy for the ranking on /hackathon/island. [TH-REVIEW] Plain words,
 * no em dashes. Facts from the brief and lib/hackathon/elemental/guidebook.ts
 * ("20 ทีม ไป Demo Day ส. 12 ธ.ค.").
 */
export const RANK_COPY = {
  heading: "อันดับตอนนี้",
  how: `อันดับมาจากคะแนนเฉลี่ยที่ทีมงานและเมนเทอร์ให้แต่ละทีม ทีมจะมีอันดับเมื่อมีคนให้คะแนนครบ ${MIN_SCORERS} คน ถ้าคะแนนเท่ากัน ทีมที่เขียนบอร์ดครบกว่าอยู่ก่อน อันดับขยับได้ทุกวันจนถึงวันตัดสิน ยังไม่ใช่ผลตัดสิน`,
  onsiteTitle: `ตอนนี้อยู่ใน ${ONSITE_CUT} ทีมแรก (ทีมที่จบใน ${ONSITE_CUT} ทีมแรกได้ไป Demo Day ที่ CSII ส. 12 ธ.ค.)`,
  cutLine: `เส้น ${ONSITE_CUT} ทีมแรก`,
  openTitle: `อันดับ ${ONSITE_CUT + 1} ถึง ${OPEN_UNTIL}: ยังไม่ปิด`,
  openBody: "หลังการตัดสินวันศุกร์ 11 ธ.ค. ทีมงานจะเลือกเพิ่มอีก 10 ทีมไป Demo Day",
  prizes: "รางวัลทั้งหมดตัดสินจากการให้คะแนนผลงานออนไลน์ ทีมที่ไม่ได้ไป Demo Day หรือเดินทางมาไม่ได้ก็ยังชนะได้",
  rest: (n: number) => `อีก ${n} ทีมที่มีคะแนนแล้ว ไม่แสดงอันดับบนหน้านี้`,
  unrated: (n: number) => `อีก ${n} ทีมยังรอคะแนนให้ครบ ${MIN_SCORERS} คน`,
  none: `ยังไม่มีทีมไหนได้คะแนนครบ ${MIN_SCORERS} คน อันดับจะขึ้นเมื่อให้คะแนนครบ`,
  rankCol: "อันดับ",
  mine: "ทีมของคุณ",
  mineRank: (rank: number) => `ทีมของคุณตอนนี้อยู่อันดับ ${rank}`,
  mineUnrated: `ทีมของคุณยังไม่มีอันดับ รอคะแนนให้ครบ ${MIN_SCORERS} คน`,
} as const;
