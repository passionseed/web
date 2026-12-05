/**
 * Elemental workshop feedback (Big, 2026-12-05): one short, anonymous form
 * per live workshop, at /hackathon/elemental/feedback?w=<key>. Pure, so it
 * is tested. Storage: lib/supabase/elemental-workshop-feedback.ts.
 *
 * Times are what actually ran. The interview workshop moved from 10:00 to
 * 13:00-14:30 on the day (Big, 2026-12-05); the schedule in facts.ts still
 * shows the planned 10:00.
 */

export type WorkshopKey = "interview" | "build" | "present";

export type Workshop = {
  key: WorkshopKey;
  th: string;
  en: string;
  /** Bangkok date and time it ran, for the page header. */
  whenTh: string;
  hostTh: string;
  /** When the form opens: the workshop's start, Bangkok time. */
  opensAt: string;
};

export const WORKSHOPS: readonly Workshop[] = [
  {
    key: "interview",
    th: "สัมภาษณ์และหากลุ่มลูกค้า",
    en: "Interviews and finding users",
    whenTh: "ส. 5 ธ.ค. 13:00-14:30",
    hostTh: "พี่เปา",
    opensAt: "2026-12-05T13:00:00+07:00",
  },
  {
    key: "build",
    th: "สร้างผลงาน",
    en: "Building",
    whenTh: "ส. 5 ธ.ค. 19:00-20:00",
    hostTh: "เศรษฐ์ฐคุณ อมรรัตนศิริ",
    opensAt: "2026-12-05T19:00:00+07:00",
  },
  {
    key: "present",
    th: "การนำเสนอ",
    en: "Presenting",
    whenTh: "จ. 7 ธ.ค. 19:00",
    hostTh: "DooDee Future",
    opensAt: "2026-12-07T19:00:00+07:00",
  },
];

export function workshopByKey(key: unknown): Workshop | null {
  return WORKSHOPS.find((w) => w.key === key) ?? null;
}

/** Workshops that have started, newest first: the picker when no ?w= is given. */
export function openWorkshops(now: Date): Workshop[] {
  return WORKSHOPS.filter((w) => new Date(w.opensAt).getTime() <= now.getTime()).reverse();
}

export type Pace = "slow" | "right" | "fast";
export const PACES: readonly { value: Pace; th: string }[] = [
  { value: "slow", th: "ช้าไป" },
  { value: "right", th: "พอดี" },
  { value: "fast", th: "เร็วไป" },
];

export const QUESTIONS = {
  overall: "ภาพรวม เวิร์กช็อปนี้เป็นยังไง",
  usefulness: "เอาไปใช้กับโปรเจกต์ของทีมได้แค่ไหน",
  pace: "ความเร็ว",
  best: "อะไรที่ได้ไปมากที่สุด",
  improve: "ครั้งหน้าควรปรับอะไร",
  teamName: "ชื่อทีม (ไม่ใส่ก็ได้)",
} as const;

export const TEXT_MAX = 1500;
export const TEAM_MAX = 80;

export type WorkshopFeedbackInput = {
  workshop: WorkshopKey;
  responseId: string;
  overall: number;
  usefulness: number;
  pace: Pace;
  best: string | null;
  improve: string | null;
  teamName: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function score(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 5 ? v : null;
}

function text(v: unknown, max: number): string | null | false {
  if (v === undefined || v === null) return null;
  if (typeof v !== "string") return false;
  const t = v.trim();
  if (!t) return null;
  return t.length > max ? false : t;
}

export function checkWorkshopFeedback(
  body: unknown,
): { ok: true; value: WorkshopFeedbackInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "ส่งไม่สำเร็จ ลองอีกครั้ง" };
  const b = body as Record<string, unknown>;
  const workshop = workshopByKey(b.workshop);
  if (!workshop) return { ok: false, error: "ไม่พบเวิร์กช็อปนี้" };
  if (typeof b.responseId !== "string" || !UUID.test(b.responseId)) return { ok: false, error: "ส่งไม่สำเร็จ ลองรีเฟรชหน้า" };
  const overall = score(b.overall);
  const usefulness = score(b.usefulness);
  if (!overall || !usefulness) return { ok: false, error: "ให้คะแนนสองข้อแรกก่อนส่ง" };
  const pace = PACES.find((p) => p.value === b.pace)?.value;
  if (!pace) return { ok: false, error: "เลือกความเร็วก่อนส่ง" };
  const best = text(b.best, TEXT_MAX);
  const improve = text(b.improve, TEXT_MAX);
  const teamName = text(b.teamName, TEAM_MAX);
  if (best === false || improve === false) return { ok: false, error: `ตอบได้ไม่เกิน ${TEXT_MAX} ตัวอักษรต่อข้อ` };
  if (teamName === false) return { ok: false, error: `ชื่อทีมยาวเกิน ${TEAM_MAX} ตัวอักษร` };
  return {
    ok: true,
    value: { workshop: workshop.key, responseId: b.responseId.toLowerCase(), overall, usefulness, pace, best, improve, teamName },
  };
}

export type WorkshopFeedbackRow = {
  workshop: string;
  overall: number;
  usefulness: number;
  pace: string;
  best: string | null;
  improve: string | null;
  teamName: string | null;
  createdAt: string;
};

export type WorkshopSummary = {
  workshop: Workshop;
  count: number;
  overallAvg: number | null;
  usefulnessAvg: number | null;
  pace: Record<Pace, number>;
  rows: WorkshopFeedbackRow[];
};

const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

/** One summary per workshop, in schedule order, with its answers newest first. */
export function summarizeWorkshopFeedback(rows: readonly WorkshopFeedbackRow[]): WorkshopSummary[] {
  return WORKSHOPS.map((workshop) => {
    const mine = rows
      .filter((r) => r.workshop === workshop.key)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const pace: Record<Pace, number> = { slow: 0, right: 0, fast: 0 };
    for (const r of mine) if (r.pace in pace) pace[r.pace as Pace] += 1;
    return {
      workshop,
      count: mine.length,
      overallAvg: avg(mine.map((r) => r.overall)),
      usefulnessAvg: avg(mine.map((r) => r.usefulness)),
      pace,
      rows: mine,
    };
  });
}
