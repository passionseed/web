import { ELEMENT_KEYS, type ElementKey } from "@/lib/elemental/core/elements";
import { MIN_SCORERS, rankIslandTeams, type RankZone } from "@/lib/hackathon/elemental/island-rank";

/**
 * Every live Elemental team on one staff page (Big, 2026-12-07): who is on
 * top and who is falling behind, with a link to each team's notes page and
 * board. Pure: data comes from lib/supabase/elemental-team-standings.ts.
 *
 * Rank and zone are the island's (island-rank.ts), so staff see the same
 * order students see. On top of that, a team is "lagging" when its board has
 * been quiet for QUIET_MS or it has filled at most THIN_COLUMNS evidence
 * columns: the teams a mentor should check on first.
 */

export const QUIET_MS = 2 * 60 * 60_000;
export const THIN_COLUMNS = 1;
export const EVIDENCE_COLUMNS = 7;

export type StandingInput = {
  slot: number;
  element: ElementKey;
  /** "water-03" */
  plot: string;
  label: string;
  /** hackathon_event_teams.id: the notes page key. Null before the team is linked. */
  teamId: string | null;
  /** The island's filled evidence columns (0..7), the rank's tie-break. */
  counted: number;
  /** Every staff member's latest 0-100 onsite score. */
  scores: readonly number[];
  /** Newest board note or /tester entry (ms), or null. */
  lastEdited: number | null;
  boardHref: string | null;
  /** Staff who talked to the team: a mentor talk that already happened, or a note or memo. One entry per person and kind. */
  contacts: readonly Contact[];
  /** The signed-in viewer has given this team an onsite score. */
  scoredByViewer: boolean;
  /** Mentor talks booked for this team that have not ended yet (pending or accepted). */
  talks: readonly TalkSlot[];
  /** Invited to the Demo Day on Sat 12 Dec (elemental_teams.demo_day_invited_at). */
  demoDay: boolean;
};

export type TalkSlot = {
  mentor: string;
  /** Start (ms). */
  at: number;
  minutes: number;
  status: "pending" | "confirmed";
  /** The signed-in viewer is this mentor. */
  mine: boolean;
};

export type Contact = {
  name: string;
  /** talk: a mentor talk that has ended; note: a note the team reads; memo: a staff-only note (shown, but owes no score). */
  kind: "talk" | "note" | "memo";
  /** When (ms): the talk's slot, or the person's latest note. */
  at: number;
  /** The signed-in viewer is this person. */
  mine: boolean;
};

export type LagReason = "quiet" | "thin";

export type Standing = StandingInput & {
  rank: number | null;
  zone: RankZone | null;
  /** Rounded average, or null below MIN_SCORERS scores. */
  average: number | null;
  scorers: number;
  lag: LagReason[];
  /** Someone talked to the team but it has fewer than MIN_SCORERS scores, so no rank yet. */
  talkedUngraded: boolean;
  /** The viewer talked to the team and has not scored it. */
  youOwe: boolean;
  /** An accepted talk going on right now. */
  talkingNow: TalkSlot | null;
  /** The next talk still to come (accepted or waiting for the mentor). */
  nextTalk: TalkSlot | null;
};

/** The talk on now (accepted, started, not ended) and the next one to come. */
export function talkStatus(talks: readonly TalkSlot[], nowMs: number): { talkingNow: TalkSlot | null; nextTalk: TalkSlot | null } {
  const sorted = [...talks].sort((a, b) => a.at - b.at);
  const talkingNow = sorted.find((t) => t.status === "confirmed" && t.at <= nowMs && nowMs < t.at + t.minutes * 60_000) ?? null;
  const nextTalk = sorted.find((t) => t.at > nowMs) ?? null;
  return { talkingNow, nextTalk };
}

function validScores(scores: readonly number[]): number[] {
  return scores.filter((s) => typeof s === "number" && Number.isInteger(s) && s >= 0 && s <= 100);
}

/** A contact that reached the team itself (a finished talk or a team note). A memo stays among staff. */
export function reachedTeam(c: Contact): boolean {
  return c.kind !== "memo";
}

export function lagReasons(input: Pick<StandingInput, "counted" | "lastEdited">, nowMs: number): LagReason[] {
  const out: LagReason[] = [];
  if (input.lastEdited === null || nowMs - input.lastEdited >= QUIET_MS) out.push("quiet");
  if (input.counted <= THIN_COLUMNS) out.push("thin");
  return out;
}

/**
 * Ranked teams first (island order), then unrated ones: more evidence first,
 * then the most recently active, then plot number.
 */
export function buildStandings(inputs: readonly StandingInput[], nowMs: number): Standing[] {
  const ranking = rankIslandTeams(inputs.map((t) => ({ slot: t.slot, scores: t.scores, counted: t.counted })));
  const rankOf = new Map(ranking.ranked.map((r) => [r.slot, r]));
  const rows: Standing[] = inputs.map((t) => {
    const valid = validScores(t.scores);
    const r = rankOf.get(t.slot);
    return {
      ...t,
      rank: r?.rank ?? null,
      zone: r?.zone ?? null,
      average: valid.length >= MIN_SCORERS ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null,
      scorers: valid.length,
      lag: lagReasons(t, nowMs),
      talkedUngraded: t.contacts.some(reachedTeam) && valid.length < MIN_SCORERS,
      youOwe: t.contacts.some((c) => c.mine && reachedTeam(c)) && !t.scoredByViewer,
      ...talkStatus(t.talks, nowMs),
    };
  });
  const order = new Map(ranking.ranked.map((r, i) => [r.slot, i]));
  return rows.sort((a, b) => {
    const ai = order.get(a.slot);
    const bi = order.get(b.slot);
    if (ai !== undefined && bi !== undefined) return ai - bi;
    if (ai !== undefined) return -1;
    if (bi !== undefined) return 1;
    return b.counted - a.counted || (b.lastEdited ?? 0) - (a.lastEdited ?? 0) || a.slot - b.slot;
  });
}

/**
 * Teams split by element, in the island's element order (ELEMENT_KEYS), each
 * keeping standings order. Elements without a team are left out. The Demo Day
 * tab uses it: the 30 teams are picked per element (Big, 2026-12-09).
 */
export function byElement(standings: readonly Standing[]): { element: ElementKey; rows: Standing[] }[] {
  return ELEMENT_KEYS.map((element) => ({ element, rows: standings.filter((s) => s.element === element) })).filter((g) => g.rows.length > 0);
}

/** Teams in standings order that have a notes page: the notes page's team switcher. */
export function switcherTeams(standings: readonly Standing[]): { teamId: string; label: string; plot: string; rank: number | null }[] {
  return standings.flatMap((s) => (s.teamId ? [{ teamId: s.teamId, label: s.label, plot: s.plot, rank: s.rank }] : []));
}

export function quietFor(lastEdited: number | null, nowMs: number): string {
  if (lastEdited === null) return "ยังไม่เริ่ม";
  const min = Math.max(0, Math.floor((nowMs - lastEdited) / 60_000));
  if (min < 1) return "เมื่อกี้";
  if (min < 60) return `${min} นาทีก่อน`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} ชม.ก่อน` : `${Math.floor(h / 24)} วันก่อน`;
}

export const STANDINGS_COPY = {
  title: "ภาพรวมทุกทีม",
  lead: "เรียงตามอันดับเดียวกับที่น้องเห็นบนเกาะ ทีมที่ยังไม่มีอันดับอยู่ท้าย กดชื่อทีมเพื่อเขียนความเห็นหรือส่งข้อความเข้าช่องทีม",
  rule: `อันดับใช้คะแนนจากทีมงานอย่างน้อย ${MIN_SCORERS} คน ทีมที่ต้องตาม: บอร์ดเงียบเกิน 2 ชั่วโมง หรือเติมหลักฐานได้ไม่เกิน ${THIN_COLUMNS} ช่อง`,
  all: "ทุกทีม",
  talkedUngraded: "คุยแล้ว ยังไม่ได้คะแนน",
  youOwe: "คุณคุยแล้ว ยังไม่ให้คะแนน",
  noTalkedUngraded: "ทุกทีมที่คุยแล้วได้คะแนนครบแล้ว",
  noYouOwe: "คุณให้คะแนนทุกทีมที่คุยด้วยแล้ว",
  talkedWith: "คุยแล้ว:",
  talkingNowTab: "กำลังคุย",
  upcomingTab: "มีนัดคุย",
  noTalkingNow: "ตอนนี้ไม่มีทีมที่กำลังคุยกับเมนเทอร์",
  noUpcoming: "ยังไม่มีนัดที่กำลังจะถึง",
  talkingNow: (mentor: string) => `กำลังคุยกับ ${mentor}`,
  nextTalk: (time: string, mentor: string, pending: boolean) => `นัดคุย ${time} กับ ${mentor}${pending ? " (รอเมนเทอร์ตอบรับ)" : ""}`,
  contactKind: { talk: "คุยจบแล้ว", note: "โน้ตถึงทีม", memo: "โน้ตทีมงาน" } as Record<Contact["kind"], string>,
  needsScore: "ยังไม่ได้คะแนน",
  youOweBadge: "คุณยังไม่ให้คะแนน",
  lagging: "ทีมที่ต้องตาม",
  // The Demo Day teams come from the qualifying pitch (Big, 2026-12-08), not from this rank: see the demoDay* lines.
  zone: { onsite: "อันดับ 1 ถึง 20", open: "อันดับ 21 ถึง 30", rest: "อันดับอื่น" } as Record<RankZone, string>,
  unrated: `ยังไม่มีอันดับ (คะแนนจากทีมงานยังไม่ถึง ${MIN_SCORERS} คน)`,
  scoreLine: (avg: number | null, n: number) => (avg === null ? (n === 0 ? "ยังไม่มีคะแนน" : `ให้คะแนนแล้ว ${n} คน`) : `${avg}% จาก ${n} คน`),
  columns: (n: number) => `หลักฐาน ${n}/${EVIDENCE_COLUMNS}`,
  lagBadge: { quiet: "บอร์ดเงียบ", thin: "หลักฐานน้อย" } as Record<LagReason, string>,
  notes: "ความเห็น / ส่งข้อความ",
  board: "เปิดบอร์ด",
  noTeams: "ยังไม่มีทีม",
  demoDayTab: "ไป Demo Day",
  demoDayTitle: "ทีมที่ได้รับเชิญไป Demo Day ส. 12 ธ.ค. (คัดจากรอบคัดเลือก อ. 8 ธ.ค.)",
  demoDayBadge: "ไป Demo Day",
  demoDayElement: (element: string, n: number) => `${element} ${n} ทีม`,
  noDemoDay: "ยังไม่มีรายชื่อทีมที่ไป Demo Day",
  noLagging: "ตอนนี้ไม่มีทีมที่ต้องตาม",
  failed: "ตอนนี้โหลดภาพรวมไม่ได้ ลองใหม่อีกครั้งในอีกสักครู่",
  gaps: (talks: boolean, notes: boolean) =>
    `ตอนนี้โหลด${talks && notes ? "นัดคุยกับเมนเทอร์และคนเขียนโน้ต" : talks ? "นัดคุยกับเมนเทอร์" : "คนเขียนโน้ต"}ไม่ได้ แท็บเรื่องการคุยอาจยังไม่ครบ ลองรีเฟรชอีกครั้งในอีกสักครู่`,
  allTeams: "ภาพรวมทุกทีม",
  prev: "ทีมก่อนหน้า",
  next: "ทีมถัดไป",
  pick: "เลือกทีม",
  openBoard: "เปิด whiteboard ของทีมนี้",
} as const;
