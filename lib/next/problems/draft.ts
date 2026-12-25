import type { DayPart, Problem } from "../types";
import { OWN_ANNOYANCE_ID, annoyance } from "./content";
import { whyNotText } from "../world/text";
import { thaiDays, thaiMinutes } from "./count";

/** A problem being told. Kept in the browser, so a customer walking in loses nothing. */
export interface ProblemDraft {
  kindId: string | null;
  /** Only for "own": the title in the owner's words. */
  ownTitle: string;
  days: number[];
  timesPerDay: number | null;
  minutesEach: number | null;
  bahtEach: number | null;
  /** A choice id, or "typed" with the words in todayText. */
  todayId: string | null;
  todayText: string;
  ownWords: string;
  freeTimes: DayPart[];
  /** The tip from another owner that started this. */
  tipId?: string;
}

export const EMPTY_DRAFT: ProblemDraft = {
  kindId: null, ownTitle: "", days: [], timesPerDay: null, minutesEach: null, bahtEach: null,
  todayId: null, todayText: "", ownWords: "", freeTimes: [],
};

export const STEPS = ["pick", "tool", "often", "cost", "today", "check"] as const;
export type Step = (typeof STEPS)[number];

export const FREE_TIMES: { id: DayPart; text: string }[] = [
  { id: "morning", text: "เช้า" },
  { id: "afternoon", text: "บ่าย" },
  { id: "evening", text: "เย็น ก่อนปิด" },
];

/** One draft per person: switching people in the preview never mixes two owners' answers. */
const draftKey = (personId: string) => `passionseed:next:problem-draft:${personId}`;

/** Whatever was saved, made safe: a key from an older version or a broken value becomes empty. */
export function readDraft(raw: string | null): ProblemDraft {
  if (!raw) return EMPTY_DRAFT;
  try {
    const saved = JSON.parse(raw) as Partial<ProblemDraft>;
    if (!saved || typeof saved !== "object") return EMPTY_DRAFT;
    const draft = { ...EMPTY_DRAFT, ...saved };
    if (!Array.isArray(draft.days) || !Array.isArray(draft.freeTimes)) return EMPTY_DRAFT;
    return draft;
  } catch {
    return EMPTY_DRAFT;
  }
}

export function loadDraft(personId: string): ProblemDraft {
  try {
    return readDraft(window.localStorage.getItem(draftKey(personId)));
  } catch {
    return EMPTY_DRAFT;
  }
}

export function saveDraft(personId: string, draft: ProblemDraft | null): void {
  try {
    if (draft) window.localStorage.setItem(draftKey(personId), JSON.stringify(draft));
    else window.localStorage.removeItem(draftKey(personId));
  } catch {
    // Private windows may refuse storage. The page still works, it only forgets on reload.
  }
}

export const titleOf = (draft: ProblemDraft): string =>
  draft.kindId === OWN_ANNOYANCE_ID ? draft.ownTitle.trim() : draft.kindId ? annoyance(draft.kindId).label : "";

export function todayOf(draft: ProblemDraft): string {
  if (draft.todayId === "typed") return draft.todayText.trim();
  if (!draft.kindId || !draft.todayId) return "";
  return annoyance(draft.kindId).today.find((choice) => choice.id === draft.todayId)?.text ?? "";
}

/** Whether a step has what it needs. */
export function stepDone(draft: ProblemDraft, step: Step): boolean {
  switch (step) {
    case "pick": return Boolean(titleOf(draft)) && whyNotText(titleOf(draft)) === null;
    case "tool": return true;
    case "often": return draft.days.length > 0 && Boolean(draft.timesPerDay);
    case "cost": return draft.minutesEach !== null && draft.bahtEach !== null;
    case "today": return Boolean(todayOf(draft)) && whyNotText(todayOf(draft)) === null;
    case "check": return draft.freeTimes.length > 0;
  }
}

/** The furthest step this draft may open, so a link or a back button can't skip ahead. */
export function allowedStep(draft: ProblemDraft, wanted: Step): Step {
  for (const step of STEPS) {
    if (step === wanted) return wanted;
    if (!stepDone(draft, step)) return step;
  }
  return wanted;
}

type Cost = Pick<Problem, "minutesEach" | "bahtEach">;
/** Reads after "แต่ละครั้ง": "เสียราว 10 นาที กับ 20 บาท", or that they aren't sure. */
export function costWords({ minutesEach, bahtEach }: Cost): string {
  const parts = [minutesEach ? thaiMinutes(minutesEach) : "", bahtEach ? `${bahtEach.toLocaleString("en-US")} บาท` : ""].filter(Boolean);
  return parts.length ? `เสียราว ${parts.join(" กับ ")}` : "ยังไม่แน่ใจว่าเสียเท่าไหร่";
}

export function oftenWords({ days, timesPerDay }: Pick<Problem, "days" | "timesPerDay">): string {
  return `${thaiDays(days)} วันละ ${timesPerDay} ครั้ง`;
}
