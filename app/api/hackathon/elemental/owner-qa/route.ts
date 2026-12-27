import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { ownerAdminUrl } from "@/lib/hackathon/elemental/owner-admin-link";
import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { parseOwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import {
  QA_PICK_CLOSES_AT,
  checkQaPick,
  findQaClash,
  ownerQaSavedMessage,
  qaPartsOf,
  qaPickOpen,
  type OwnerQaRecord,
  type OwnerQaState,
} from "@/lib/hackathon/elemental/owner-qa";
import { googleCalendarUrl } from "@/lib/hackathon/elemental/owner-qa-calendar";
import { loadTakenQaSessions, loadOwnerQa, loadQaStaff, ownerPageUrl, saveOwnerQa } from "@/lib/hackathon/elemental/owner-qa-store";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";

const SAVES_PER_ORG_PER_HOUR = 30;

async function stateFor(org: string, session: OwnerQaRecord | null, now: Date): Promise<OwnerQaState> {
  const all = await loadTakenQaSessions();
  // The shared Meet room only for a session students see (loadTakenQaSessions has only those).
  const visible = all.some((s) => s.org === org);
  const staff = session ? await loadQaStaff(org, { fallback: visible }).catch(() => null) : null;
  return {
    open: qaPickOpen(now),
    closesAt: QA_PICK_CLOSES_AT.toISOString(),
    session: session ? { ...qaPartsOf(session.startsAt), minutes: session.minutes, startsAt: session.startsAt } : null,
    taken: all.filter((s) => s.org !== org).map((s) => ({ startsAt: s.startsAt, minutes: s.minutes })),
    meetUrl: staff?.meetUrl ?? null,
    host: staff?.host || null,
    googleCalendarUrl: session
      ? googleCalendarUrl({ org, startsAt: session.startsAt, minutes: session.minutes, savedAt: session.savedAt, ownerUrl: ownerPageUrl() })
      : null,
  };
}

function ownerOf(request: NextRequest) {
  return readOwnerToken("session", request.cookies.get(OWNER_SESSION_COOKIE)?.value);
}

/**
 * GET /api/hackathon/elemental/owner-qa
 * The logged-in owner's group Q&A: their session, the times other owners
 * took (greyed in the picker), the Meet link once staff add it, and whether
 * picking is still open.
 */
export async function GET(request: NextRequest) {
  const owner = ownerOf(request);
  if (!owner) return NextResponse.json({ error: "เข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  try {
    return NextResponse.json(await stateFor(owner.org, await loadOwnerQa(owner.org), new Date()), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("โหลดไม่สำเร็จ ลองอีกครั้ง", error);
  }
}

/**
 * POST /api/hackathon/elemental/owner-qa
 * Body: { date: "2026-12-06", time: "14:30", minutes: 30 | 60 }
 *
 * A logged-in owner with the mentor role picks (or moves) their one group
 * Q&A. Refused after the pick deadline, and when it overlaps another
 * owner's session: a staff member hosts each one, one at a time. Two saves
 * racing can still overlap (rare); the admin page flags it. Owners get no
 * mentor profile and no bookable hours (owner-mentor-store.ts).
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const owner = ownerOf(request);
  if (!owner) return NextResponse.json({ error: "เข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });

  const now = new Date();
  if (!qaPickOpen(now)) return NextResponse.json({ error: "ปิดการเลือกแล้ว ถ้าต้องเปลี่ยน ทักทีมงาน" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const check = checkQaPick(body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const limitKey = createHash("sha256").update(`elemental-owner-qa:${owner.org}`).digest("hex");
  if (!(await checkRateLimit(limitKey, SAVES_PER_ORG_PER_HOUR)).allowed) {
    return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }

  try {
    const confirm = await loadOwnerConfirm(owner.org);
    if (!confirm?.roles.mentor) {
      return NextResponse.json({ error: "เลือกเป็น Mentor ในข้อ สิ่งที่คุณเลือก ก่อน" }, { status: 400 });
    }
    const [previous, all] = await Promise.all([loadOwnerQa(owner.org), loadTakenQaSessions()]);
    const others = all.filter((s) => s.org !== owner.org);
    if (findQaClash(check.value, others)) {
      return NextResponse.json(
        { error: "ช่วงนี้ชนกับเจ้าของโจทย์คนอื่น เลือกเวลาอื่น", taken: others.map((s) => ({ startsAt: s.startsAt, minutes: s.minutes })) },
        { status: 409 }
      );
    }

    const record: OwnerQaRecord = {
      v: 1,
      org: owner.org,
      element: parseOwnerElement(confirm.element) ?? owner.element,
      startsAt: check.value.startsAt,
      minutes: check.value.minutes,
      savedAt: now.toISOString(),
    };
    const unchanged = previous?.startsAt === record.startsAt && previous.minutes === record.minutes;
    if (!unchanged) {
      await saveOwnerQa(record);
      await pingOwnerChannel(
        ownerQaSavedMessage({ org: owner.org, element: record.element, startsAt: record.startsAt, minutes: record.minutes, moved: previous !== null, adminUrl: `${ownerAdminUrl()}/qa` })
      );
    }
    return NextResponse.json(await stateFor(owner.org, unchanged ? previous : record, now));
  } catch (error) {
    return safeServerError("บันทึกไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
