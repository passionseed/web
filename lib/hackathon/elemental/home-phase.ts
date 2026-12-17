import { ELEMENTAL, demoDayLine, type ElementalSlot } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import { bangkokDate, daysBetween } from "./bangkok-date";

/**
 * The signed-in hackathon home (/hackathon/elemental/home): which phase of the
 * event it is, the ONE next thing a student should do, and the checklist
 * under it (Big, 2026-11-30). Pure: every date comes from ELEMENTAL.schedule
 * and ELEMENTAL.teamChangeClosesAt in facts.ts, never from this file.
 */

export type HomePhase = "before" | "opening" | "workshops" | "build" | "handin" | "after";

const at = (date: string, time: string | null = null) => new Date(`${date}T${time ?? "00:00"}:00+07:00`);

function slot(kind: ElementalSlot["kind"], pick: "first" | "last" = "first"): ElementalSlot {
  const all = ELEMENTAL.schedule.filter((s) => s.kind === kind);
  const found = pick === "first" ? all[0] : all[all.length - 1];
  if (!found) throw new Error(`No ${kind} slot in ELEMENTAL.schedule`);
  return found;
}

/** The moments the phases turn over, read from the programme. */
export function homeMoments() {
  const open = slot("open");
  const workshops = ELEMENTAL.schedule.filter((s) => s.kind === "workshop");
  const build = slot("build");
  // The hand-in is the last deadline; the first is sign-up closing.
  const handIn = slot("due", "last");
  const judge = slot("judge");
  // Teams may start building before the last workshop (presenting moved to
  // Mon 7 Dec, 2026-12-04), but the home keeps showing workshops until the
  // day after the last one, so the pitching workshop stays the next step.
  const lastWorkshop = workshops[workshops.length - 1];
  const dayAfterLastWorkshop = lastWorkshop ? new Date(at(lastWorkshop.date).getTime() + 24 * 60 * 60_000) : null;
  const buildFrom = dayAfterLastWorkshop && dayAfterLastWorkshop > at(build.date) ? dayAfterLastWorkshop : at(build.date);
  return {
    openAt: at(open.date, open.time),
    workshopsFrom: at(workshops[0]?.date ?? build.date),
    buildFrom,
    handInFrom: at(handIn.date),
    handInAt: at(handIn.date, handIn.time),
    judgeFrom: at(judge.date),
    demoDayFrom: at(ELEMENTAL.demoDay.date),
    teamChangeClosesAt: new Date(ELEMENTAL.teamChangeClosesAt),
    workshops: workshops.map((s) => ({ slot: s, at: at(s.date, s.time) })),
  };
}

/**
 * Demo Day is over (Angpao, 2026-12-13): from the day after it, the home drops
 * the Demo Day cards and its line, and leads with the certificate.
 */
export function demoDayOver(now: Date = new Date()): boolean {
  return now.getTime() >= homeMoments().demoDayFrom.getTime() + 24 * 60 * 60_000;
}

export function homePhase(now: Date = new Date()): HomePhase {
  const m = homeMoments();
  const t = now.getTime();
  if (t < m.openAt.getTime()) return "before";
  if (t < m.workshopsFrom.getTime()) return "opening";
  if (t < m.buildFrom.getTime()) return "workshops";
  if (t < m.handInFrom.getTime()) return "build";
  if (t <= m.handInAt.getTime()) return "handin";
  return "after";
}

/** What the home knows about this student, for the next step and the checklist. */
export type HomeFacts = {
  /** Discord is connected (discord_user_id) or they are already in the server. */
  discordConnected: boolean;
  /** The team is still below ELEMENTAL.teamMin (needsTeammates). */
  needsTeammates: boolean;
  /** Joining or starting a team is still open (before ELEMENTAL.teamChangeClosesAt). */
  teamChangeOpen: boolean;
  /** The team has a board name. Null while board names can't be set, or it couldn't be read. */
  boardNamed: boolean | null;
  /** Every member answered the questionnaire and has a parent's OK (#451). Null when unknown. */
  beforeStartDone: boolean | null;
  handedIn: boolean;
  /** The Elemental island is open (its flag) for this team. */
  islandOpen: boolean;
};

export type NextStep =
  /**
   * Before kickoff: the opening night, and Discord if it isn't connected yet
   * (Big, 2026-12-01). Nothing is handed in before kickoff, so no hand-in.
   */
  | { kind: "save-the-date"; at: Date; connectDiscord: boolean }
  | { kind: "team"; closesAt: Date }
  | { kind: "name" }
  | { kind: "opening"; at: Date }
  | { kind: "workshop"; slot: ElementalSlot; at: Date; started: boolean }
  | { kind: "island"; handInAt: Date }
  | { kind: "build"; handInAt: Date }
  | { kind: "consent"; handInAt: Date }
  | { kind: "hand-in"; at: Date; handedIn: boolean }
  | { kind: "judging" }
  | { kind: "demo-day" }
  /**
   * From the day after Demo Day (Angpao, 2026-12-13): the certificate for a
   * team that handed in; for a team that didn't, the hand-in, still open to
   * it (research.ts, lateHandIn), and the certificate after.
   */
  | { kind: "certificate"; handedIn: boolean };

/**
 * The workshop to show. One that started today stays up ("started") until
 * halfway to the next one the same day, or for the rest of the day; the
 * programme gives no end times, so none is assumed. Otherwise the next one.
 */
export function currentWorkshop(now: Date): { slot: ElementalSlot; at: Date; started: boolean } | null {
  const list = homeMoments().workshops;
  const t = now.getTime();
  const next = list.find((w) => w.at.getTime() > t) ?? null;
  const started = [...list].reverse().find((w) => w.at.getTime() <= t) ?? null;
  if (started && bangkokDate(started.at) === bangkokDate(now)) {
    const sameDayNext = next && bangkokDate(next.at) === bangkokDate(now) ? next : null;
    const handOver = sameDayNext ? (started.at.getTime() + sameDayNext.at.getTime()) / 2 : Infinity;
    if (t < handOver) return { ...started, started: true };
  }
  return next ? { ...next, started: false } : started ? { ...started, started: true } : null;
}

/** The ONE thing to do now. */
export function nextStep(phase: HomePhase, facts: HomeFacts, now: Date = new Date()): NextStep {
  const m = homeMoments();
  switch (phase) {
    case "before":
      if (!facts.discordConnected) return { kind: "save-the-date", at: m.openAt, connectDiscord: true };
      if (facts.needsTeammates && facts.teamChangeOpen) return { kind: "team", closesAt: m.teamChangeClosesAt };
      if (facts.boardNamed === false) return { kind: "name" };
      return { kind: "save-the-date", at: m.openAt, connectDiscord: false };
    case "opening":
      return { kind: "opening", at: m.openAt };
    case "workshops": {
      const w = currentWorkshop(now);
      return w ? { kind: "workshop", ...w } : { kind: "build", handInAt: m.handInAt };
    }
    case "build":
      return facts.islandOpen ? { kind: "island", handInAt: m.handInAt } : { kind: "build", handInAt: m.handInAt };
    case "handin":
      if (facts.beforeStartDone === false) return { kind: "consent", handInAt: m.handInAt };
      return { kind: "hand-in", at: m.handInAt, handedIn: facts.handedIn };
    case "after":
      if (now.getTime() < m.demoDayFrom.getTime()) return { kind: "judging" };
      if (!demoDayOver(now)) return { kind: "demo-day" };
      return { kind: "certificate", handedIn: facts.handedIn };
  }
}

export type CheckKey = "account" | "discord" | "team" | "name" | "consent" | "hand-in";
export type CheckItem = { key: CheckKey; label: string; done: boolean };

// DRAFT copy
const CHECK_LABELS: Record<CheckKey, string> = {
  account: "บัญชี",
  discord: "Discord",
  team: "ทีม",
  name: "ตั้งชื่อทีม",
  consent: "ก่อนเริ่ม",
  "hand-in": "ส่งผลงาน",
};

/**
 * Whether the hand-in step (the "ส่งผลงาน" button on the before-you-start
 * card) shows: from kickoff on, never before (Big, 2026-12-01).
 */
export function handInShown(phase: HomePhase): boolean {
  return phase !== "before";
}

/** The ticks under the big card. Items that can't apply yet are left out. */
export function checklist(phase: HomePhase, facts: HomeFacts): CheckItem[] {
  const items: CheckItem[] = [
    { key: "account", label: CHECK_LABELS.account, done: true },
    { key: "discord", label: CHECK_LABELS.discord, done: facts.discordConnected },
    { key: "team", label: CHECK_LABELS.team, done: !facts.needsTeammates },
  ];
  if (facts.boardNamed !== null) items.push({ key: "name", label: CHECK_LABELS.name, done: facts.boardNamed });
  if (facts.beforeStartDone !== null) items.push({ key: "consent", label: CHECK_LABELS.consent, done: facts.beforeStartDone });
  if (phase === "handin" || phase === "after") items.push({ key: "hand-in", label: CHECK_LABELS["hand-in"], done: facts.handedIn });
  return items;
}

/** "5 ธ.ค. 10:00 น." for an instant, Bangkok time. */
export function thaiWhen(when: Date): string {
  const local = new Date(when.getTime() + 7 * 60 * 60 * 1000).toISOString();
  return `${formatThaiDate(local.slice(0, 10), false)} ${local.slice(11, 16)} น.`;
}

/** "2 วัน 3 ชม.", "3 ชม. 20 นาที", "12 นาที": time left, rounded down. */
export function timeLeftTh(from: Date, to: Date): string {
  const minutes = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 60000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hours > 0 ? `${days} วัน ${hours} ชม.` : `${days} วัน`;
  if (hours > 0) return mins > 0 ? `${hours} ชม. ${mins} นาที` : `${hours} ชม.`;
  return `${mins} นาที`;
}

/** The line under the ticket: where the event is right now. DRAFT copy. */
export function phaseLineTh(phase: HomePhase, now: Date = new Date()): string {
  const m = homeMoments();
  switch (phase) {
    case "before": {
      const days = daysBetween(bangkokDate(now), bangkokDate(m.openAt));
      const time = thaiWhen(m.openAt).split(" ").slice(-2).join(" ");
      if (days <= 0) return `เปิดงานคืนนี้ ${time}`;
      if (days === 1) return `พรุ่งนี้เปิดงาน ${time}`;
      return `อีก ${days} วันเปิดงาน`;
    }
    case "opening":
      return "เปิดงานแล้ว";
    case "workshops":
      return "ช่วงเวิร์กช็อป";
    case "build":
      return `ช่วงสร้างผลงาน · ส่งงาน ${thaiWhen(m.handInAt)}`;
    case "handin":
      return `วันส่งงาน · ปิด ${thaiWhen(m.handInAt).split(" ").slice(-2).join(" ")}`;
    case "after":
      if (demoDayOver(now)) return "จบงานแล้ว ขอบคุณที่ร่วมสร้างด้วยกัน";
      return now.getTime() < m.demoDayFrom.getTime() ? "กรรมการกำลังตรวจผลงาน" : demoDayLine();
  }
}
