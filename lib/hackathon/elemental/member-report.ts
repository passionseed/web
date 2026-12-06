/**
 * Reporting a teammate (Big, 2026-12-06: "make a report team member on the
 * web"). A student on a team picks a teammate from their team card, one of
 * four reasons and an optional short note; staff see it on
 * /admin/hackathon/elemental/teams and decide. A report never takes anyone
 * out of a team by itself.
 *
 * The page never holds other sign-ups' ids (only the team starter's page
 * does, for "เอาออก"), so a report names its teammate by their place on the
 * team card plus the first name shown there. The server reads the team again
 * and refuses when that place no longer holds that name.
 *
 * Shared by the card, the API route and the staff ping, so all three apply
 * the same rules.
 */

export const REPORT_REASONS = ["not_teammate", "not_working", "behaviour", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

// [TH-REVIEW] DRAFT copy.
export const REPORT_REASON_TH: Record<ReportReason, string> = {
  not_teammate: "ไม่ใช่คนในทีม หรือไม่รู้จัก",
  not_working: "ไม่ช่วยงาน หรือติดต่อไม่ได้",
  behaviour: "พูดหรือทำไม่ดีกับเพื่อนในทีม",
  other: "เรื่องอื่น",
};

export const REPORT_REASON_EN: Record<ReportReason, string> = {
  not_teammate: "Not on the team / they don't know them",
  not_working: "Not helping, or can't be reached",
  behaviour: "Said or did something unkind",
  other: "Something else",
};

export const REPORT_NOTE_MAX = 500;

/** At most this many reports from one sign-up in a day, so a button held down can't flood staff. */
export const REPORTS_PER_DAY = 10;

/** One place on the team card, as the server sees it: the sign-up behind it and the first name shown. */
export type RosterSignup = { registrationId: string; name: string };

export type ReportError = "cancelled" | "not_in_team" | "teammate_not_found";

/**
 * The teammate a report is about: the card's place `index`, while it still
 * shows `name` and isn't one of the reporter's own places.
 */
export function reportTarget(
  reporter: { id: string; status: string; teamId: string | null },
  roster: readonly RosterSignup[],
  pick: { index: number; name: string },
): { ok: true; target: RosterSignup } | { ok: false; error: ReportError } {
  if (reporter.status === "cancelled") return { ok: false, error: "cancelled" };
  if (!reporter.teamId) return { ok: false, error: "not_in_team" };
  const target = Number.isInteger(pick.index) ? roster[pick.index] : undefined;
  if (!target || target.name !== pick.name.trim() || target.registrationId === reporter.id) {
    return { ok: false, error: "teammate_not_found" };
  }
  return { ok: true, target };
}

/** The note as saved: trimmed, runs of blank lines squeezed, null when empty. Over the limit: "too_long". */
export function cleanReportNote(raw: string | null | undefined): string | null | "too_long" {
  const text = (raw ?? "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) return null;
  return [...text].length > REPORT_NOTE_MAX ? "too_long" : text;
}

/**
 * The line in the staff Discord channel: the team, its plot and the reason,
 * with the Host and Safety pings. Never a student's name or the note
 * (students are minors); staff open the admin page for those.
 */
export function staffReportLine(input: {
  pings: string;
  teamName: string;
  plot: string | null;
  element: string | null;
  reason: ReportReason;
  adminUrl: string;
}): string {
  const where = [input.element, input.plot ? `plot ${input.plot}` : null].filter(Boolean).join(" · ");
  const head = `🚩 นักเรียนแจ้งเรื่องเพื่อนในทีม **${escapeMarkdown(input.teamName)}**${where ? ` (${where})` : ""}`;
  const lines = [
    input.pings ? `${input.pings} ${head}` : head,
    `เรื่อง: ${REPORT_REASON_TH[input.reason]}`,
    `ดูรายละเอียดและตัดสินใจที่ ${input.adminUrl}`,
  ];
  return lines.join("\n");
}

/** A team name as plain text in a Discord message: its markdown characters escaped, kept to one line. */
function escapeMarkdown(text: string): string {
  return text.replace(/\s+/g, " ").replace(/([\\*_~`|>#[\]()-])/g, "\\$1").slice(0, 120);
}
