import { NextRequest, NextResponse } from "next/server";

import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { isValidOrg, parseOwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { checkQaPick, checkQaStaff, findQaClash, type OwnerQaRecord } from "@/lib/hackathon/elemental/owner-qa";
import { loadTakenQaSessions, loadOwnerQa, saveOwnerQa, saveQaStaff } from "@/lib/hackathon/elemental/owner-qa-store";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { requireAdmin, safeServerError } from "@/lib/security/route-guards";

/**
 * POST /api/admin/hackathon/owners/<org>/qa
 * Staff, from /admin/hackathon/owners/qa:
 *   { action: "staff", host, meetUrl }           who hosts, and the Google Meet link (empty clears it)
 *   { action: "move", date, time, minutes }      set or move the owner's session, also after the owners' deadline;
 *                                                saved with via "staff", so students see it even with the mentor role off
 * A move that overlaps another owner's session is refused (one staff host at a time).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ org: string }> }) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;

  const { org } = await params;
  if (!isValidOrg(org)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

  try {
    if (body?.action === "staff") {
      const check = checkQaStaff(body);
      if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
      if (!(await loadOwnerQa(org))) return NextResponse.json({ error: "This owner hasn't picked a session yet" }, { status: 404 });
      return NextResponse.json({ ok: true, staff: await saveQaStaff(org, check.value) });
    }

    if (body?.action === "move") {
      const check = checkQaPick(body);
      if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
      // An org with a confirmation, or one that already has a session (from its Q&A link).
      const [confirm, previous] = await Promise.all([loadOwnerConfirm(org), loadOwnerQa(org)]);
      if (!confirm && !previous) return NextResponse.json({ error: "not_found" }, { status: 404 });
      const clash = findQaClash(check.value, (await loadTakenQaSessions()).filter((s) => s.org !== org));
      if (clash) return NextResponse.json({ error: `Overlaps ${clash.org}'s session: move that one first` }, { status: 409 });
      // Staff gave this time, so students see it even with the owner's mentor role off (owner-qa.ts QaVia).
      const record: OwnerQaRecord = {
        v: 1,
        org,
        element: parseOwnerElement(confirm?.element) ?? previous?.element ?? null,
        startsAt: check.value.startsAt,
        minutes: check.value.minutes,
        savedAt: new Date().toISOString(),
        via: "staff",
        ...(previous?.name ? { name: previous.name } : {}),
      };
      await saveOwnerQa(record);
      return NextResponse.json({ ok: true, session: record });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return safeServerError("Failed to save the Q&A session", error);
  }
}
