import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { ownerAdminUrl } from "@/lib/hackathon/elemental/owner-admin-link";
import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { checkMentorCells, ownerMentorEmailInUseMessage, ownerMentorTimesMessage } from "@/lib/hackathon/elemental/owner-mentor";
import { MentorEmailInUseError, ensureOwnerMentor, saveOwnerMentorCells } from "@/lib/hackathon/elemental/owner-mentor-store";
import { parseOwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { loadOwnerOrgMeta } from "@/lib/hackathon/elemental/owner-register-store";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { listElementalMentor } from "@/lib/supabase/elemental-mentor-door";

const SAVES_PER_ORG_PER_HOUR = 60;

/**
 * POST /api/hackathon/elemental/owner-mentor
 * Body: { cells: ["2026-12-06T09", ...] }
 *
 * A logged-in problem owner who chose mentor saves the hours they're free on
 * 6 to 9 Dec. The first save makes their mentor profile (see
 * owner-mentor-store.ts); every save replaces their hours in
 * mentor_availability, where the student booking reads them. A
 * self-registered owner's hours show to students once an admin approves.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const owner = readOwnerToken("session", request.cookies.get(OWNER_SESSION_COOKIE)?.value);
  if (!owner) return NextResponse.json({ error: "เข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { cells?: unknown } | null;
  const check = checkMentorCells(body?.cells);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const limitKey = createHash("sha256").update(`elemental-owner-mentor:${owner.org}`).digest("hex");
  if (!(await checkRateLimit(limitKey, SAVES_PER_ORG_PER_HOUR)).allowed) {
    return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }

  try {
    const record = await loadOwnerConfirm(owner.org);
    if (!record?.roles.mentor) {
      return NextResponse.json({ error: "เลือกเป็น Mentor ในข้อ สิ่งที่คุณเลือก ก่อน" }, { status: 400 });
    }
    if (!record.email) {
      const error = record.pendingEmail ? "กดลิงก์ยืนยันในอีเมลที่เราส่งไปก่อน" : "ใส่อีเมลในข้อ สิ่งที่คุณเลือก ก่อน";
      return NextResponse.json({ error }, { status: 400 });
    }
    const meta = await loadOwnerOrgMeta(owner.org);
    // New emails from the confirmation form are proven before they land here,
    // but records saved before that weren't, so this email never takes over an
    // existing mentor profile (see ensureOwnerMentor).
    const profile = await ensureOwnerMentor(owner.org, record, { selfRegistered: meta !== null, emailVerified: false });
    await saveOwnerMentorCells(profile.id, check.cells);
    // On the Elemental mentor list, so teams see these hours in /mentor and on the web
    // (their own element's teams first). Best effort: the hours are already saved.
    await listElementalMentor(profile.id, parseOwnerElement(record.element) ?? owner.element ?? null);

    await pingOwnerChannel(
      ownerMentorTimesMessage({
        org: owner.org,
        element: owner.element,
        cells: check.cells,
        approved: profile.is_approved,
        adminUrl: ownerAdminUrl(),
      })
    );
    return NextResponse.json({ cells: check.cells, approved: profile.is_approved });
  } catch (error) {
    if (error instanceof MentorEmailInUseError) {
      await pingOwnerChannel(ownerMentorEmailInUseMessage({ org: owner.org, element: owner.element, adminUrl: ownerAdminUrl() }));
      return NextResponse.json(
        { error: "อีเมลนี้มีโปรไฟล์ Mentor อยู่แล้ว ทีมงานจะตรวจแล้วเชื่อมให้ หรือทักทีมงาน" },
        { status: 409 }
      );
    }
    return safeServerError("บันทึกเวลาไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
