/**
 * Demo Day follow-up: the students who ticked "help mentor our team" or "keep
 * working on the project" on the Demo Day feedback form, joined to what the
 * web app knows about them. Pure helpers only; the reads are in
 * lib/supabase/elemental-demo-day-followup.ts.
 */

export type FollowUpScores = { judges: number; works: number; evidence: number; problem: number; pitch: number };

export type FollowUpTeam = {
  id: string;
  name: string;
  element: string | null;
  members: number;
  /** Judged in the finalist round (elemental_teams.finalist_at). */
  finalist: boolean;
  project: string | null;
  problem: string | null;
  videoUrl: string | null;
  prototypeUrl: string | null;
  inGallery: boolean;
  scores: FollowUpScores | null;
};

export const FOLLOW_UP_STATUSES = ["not_contacted", "interested", "not_interested", "cant_contact"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export const FOLLOW_UP_STATUS_LABEL: Record<FollowUpStatus, string> = {
  not_contacted: "Haven't contacted yet",
  interested: "Interested",
  not_interested: "Not interested",
  cant_contact: "Can't contact",
};

export const FOLLOW_UP_NOTE_MAX = 2000;

export function isFollowUpStatus(value: unknown): value is FollowUpStatus {
  return typeof value === "string" && (FOLLOW_UP_STATUSES as readonly string[]).includes(value);
}

/** Trims a staff note; an empty note is stored as null. Null when it is too long or not text. */
export function parseFollowUpNote(value: unknown): { ok: true; note: string | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, note: null };
  if (typeof value !== "string") return { ok: false };
  const note = value.trim();
  if (note.length > FOLLOW_UP_NOTE_MAX) return { ok: false };
  return { ok: true, note: note === "" ? null : note };
}

export function countByStatus(students: { status: FollowUpStatus }[]): Record<FollowUpStatus, number> {
  const counts: Record<FollowUpStatus, number> = { not_contacted: 0, interested: 0, not_interested: 0, cant_contact: 0 };
  for (const s of students) counts[s.status] += 1;
  return counts;
}

export type FollowUpStudent = {
  id: string;
  status: FollowUpStatus;
  note: string | null;
  /** When staff last changed the status or note. */
  followUpUpdatedAt: string | null;
  /** Registration name, or the name typed on the form when no registration matched. */
  name: string;
  nickname: string | null;
  matched: boolean;
  school: string | null;
  grade: string | null;
  age: number | null;
  province: string | null;
  faculty: string | null;
  /** Self-rated 0 to 10 on the orientation form. */
  experience: number | null;
  phone: string | null;
  discordUsername: string | null;
  discordUserId: string | null;
  contact: string | null;
  wantsMentoring: boolean;
  wantsContinue: boolean;
  /** Left their contact on the SHIFT High form (/shift/high). */
  wantsShiftHigh: boolean;
  shiftHighReason: string | null;
  ratingDay: number | null;
  ratingHackathon: number | null;
  nps: number | null;
  liked: string | null;
  improve: string | null;
  other: string | null;
  votedPopular: string | null;
  votedTalk: string | null;
  typedTeam: string | null;
  team: FollowUpTeam | null;
};

export type FollowUpFilter = "all" | "mentoring" | "shift_high" | "continue";

export const FOLLOW_UP_FILTERS: { key: FollowUpFilter; label: string }[] = [
  { key: "all", label: "Everyone" },
  { key: "mentoring", label: "Asked for mentoring" },
  { key: "shift_high", label: "Signed up for SHIFT High" },
  { key: "continue", label: "Want to keep building" },
];

export function filterFollowUps(students: FollowUpStudent[], filter: FollowUpFilter): FollowUpStudent[] {
  if (filter === "mentoring") return students.filter((s) => s.wantsMentoring);
  if (filter === "shift_high") return students.filter((s) => s.wantsShiftHigh);
  if (filter === "continue") return students.filter((s) => s.wantsContinue);
  return students;
}

export function followUpTotals(students: FollowUpStudent[]) {
  const mentoring = students.filter((s) => s.wantsMentoring);
  return {
    students: students.length,
    mentoring: mentoring.length,
    keepBuilding: students.filter((s) => s.wantsContinue).length,
    shiftHigh: students.filter((s) => s.wantsShiftHigh).length,
    both: mentoring.filter((s) => s.wantsContinue).length,
    mentoringTeams: new Set(mentoring.map((s) => s.team?.id ?? `typed:${s.typedTeam ?? ""}`)).size,
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Mean of each criterion across a team's judges, to one decimal. Null when nobody scored. */
export function meanScores(rows: { works: number | null; evidence: number | null; problem: number | null; pitch: number | null }[]): FollowUpScores | null {
  if (rows.length === 0) return null;
  const mean = (key: "works" | "evidence" | "problem" | "pitch") => round1(rows.reduce((sum, r) => sum + (Number(r[key]) || 0), 0) / rows.length);
  return { judges: rows.length, works: mean("works"), evidence: mean("evidence"), problem: mean("problem"), pitch: mean("pitch") };
}

/** Only https links are shown as links: these are addresses typed or uploaded by students. */
export function safeHttpsUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** A Discord user id is a snowflake: digits only. Anything else gets no profile link. */
export function discordProfileUrl(userId: string | null | undefined): string | null {
  return userId && /^\d{5,25}$/.test(userId) ? `https://discord.com/users/${userId}` : null;
}

const GRADE_LABEL: Record<string, string> = { m1: "ม.1", m2: "ม.2", m3: "ม.3", m4: "ม.4", m5: "ม.5", m6: "ม.6" };

export function gradeLabel(grade: string | null): string | null {
  return grade ? (GRADE_LABEL[grade] ?? grade) : null;
}

const normalize = (value: string | null | undefined) =>
  (value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s.\-_()]/g, "");

/**
 * Finds the one team member a typed name belongs to. A name typed on a phone
 * is often a nickname or only a first name, so this accepts the full name, the
 * nickname, or the first name, and returns null unless exactly one member fits.
 */
export function matchMemberByName<T extends { full_name: string; nickname: string | null }>(typed: string | null, members: T[]): T | null {
  const name = normalize(typed);
  if (!name) return null;
  const hits = members.filter((m) => {
    const full = normalize(m.full_name);
    const nick = normalize(m.nickname);
    const first = normalize(m.full_name.trim().split(/\s+/)[0]);
    return full === name || (nick !== "" && nick === name) || (first !== "" && first === name) || (full !== "" && (full.includes(name) || name.includes(full)));
  });
  return hits.length === 1 ? hits[0] : null;
}
