import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  REPORTS_PER_DAY,
  cleanReportNote,
  reportTarget,
  type ReportError,
} from "@/lib/hackathon/elemental/member-report";
import { notifyStaffOfMemberReport } from "@/lib/hackathon/elemental/member-report-discord";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { getRegistrationByToken, teamRosterSignups } from "@/lib/supabase/hackathon-event-registrations";
import {
  MemberReportsNotSetUpError,
  createMemberReport,
  markReportNotified,
  reportsSentSince,
} from "@/lib/supabase/hackathon-member-reports";

const body = z.object({
  /** The teammate's place on the team card, and the first name it showed. */
  index: z.number().int().min(0).max(50),
  name: z.string().trim().min(1).max(80),
  reason: z.enum(REPORT_REASONS),
  // Checked again after trimming (cleanReportNote).
  note: z.string().max(REPORT_NOTE_MAX * 4).optional(),
});

const STATUS: Record<ReportError, number> = { cancelled: 403, not_in_team: 409, teammate_not_found: 409 };

const ADMIN_PATH = "/admin/hackathon/elemental/teams#reports";

/**
 * A student reports a teammate from their own page (the team card on the pay
 * page and the hackathon home). The pay token in the URL is the only key, as
 * for the team changes. Saves the report and pings staff in Discord; it never
 * takes anyone out of the team. Rules: lib/hackathon/elemental/member-report.ts.
 * Open after web team changes close too.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { token } = await params;
    const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
    if (!reg) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const input = parsed.data;
    const note = cleanReportNote(input.note);
    if (note === "too_long") return NextResponse.json({ error: "note_too_long" }, { status: 400 });

    const roster = reg.team ? await teamRosterSignups(reg.team.id) : [];
    const picked = reportTarget({ id: reg.id, status: reg.status, teamId: reg.team?.id ?? null }, roster, input);
    if (!picked.ok) return NextResponse.json({ error: picked.error }, { status: STATUS[picked.error] });
    const team = reg.team!;

    if ((await reportsSentSince(reg.id, new Date(Date.now() - 24 * 60 * 60_000))) >= REPORTS_PER_DAY) {
      return NextResponse.json({ error: "too_many" }, { status: 429 });
    }

    const saved = await createMemberReport({
      eventSlug: ELEMENTAL.slug,
      teamId: team.id,
      reporterId: reg.id,
      reportedId: picked.target.registrationId,
      reportedName: picked.target.name,
      reason: input.reason,
      note,
    });
    if (saved.state === "already") return NextResponse.json({ ok: true, already: true });

    const notified = await notifyStaffOfMemberReport({
      teamId: team.id,
      teamName: team.name,
      reason: input.reason,
      adminUrl: new URL(ADMIN_PATH, request.nextUrl.origin).toString(),
    });
    if (notified) await markReportNotified(saved.id).catch(() => undefined);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof MemberReportsNotSetUpError) return NextResponse.json({ error: "not_set_up" }, { status: 503 });
    return safeServerError("Could not send the report", error);
  }
}
