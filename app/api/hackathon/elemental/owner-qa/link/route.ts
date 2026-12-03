import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { ownerAdminUrl } from "@/lib/hackathon/elemental/owner-admin-link";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { checkQaPick, findQaClash, ownerQaSavedMessage, qaPickOpen, type OwnerQaRecord } from "@/lib/hackathon/elemental/owner-qa";
import { readQaLink } from "@/lib/hackathon/elemental/owner-qa-link";
import { loadQaLinkOwner, loadQaLinkState } from "@/lib/hackathon/elemental/owner-qa-link-state";
import { loadTakenQaSessions, saveOwnerQa } from "@/lib/hackathon/elemental/owner-qa-store";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";

const SAVES_PER_ORG_PER_HOUR = 30;
const BROKEN = "ลิงก์นี้ไม่ครบ ทักทีมงานเพื่อขอลิงก์ใหม่";

/**
 * GET /api/hackathon/elemental/owner-qa/link?o=&el=&n=&s=
 * The org's Q&A, for the page behind its signed Q&A link (owner-qa-link.ts).
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const link = readQaLink({ o: q.get("o") ?? undefined, el: q.get("el") ?? undefined, n: q.get("n") ?? undefined, s: q.get("s") ?? undefined });
  if (!link) return NextResponse.json({ error: BROKEN }, { status: 403 });
  try {
    const { session } = await loadQaLinkOwner(link);
    return NextResponse.json(await loadQaLinkState(link, session, new Date()), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("โหลดไม่สำเร็จ ลองอีกครั้ง", error);
  }
}

/**
 * POST /api/hackathon/elemental/owner-qa/link
 * Body: { o, el?, n?, s, date: "2026-12-06", time: "14:30", minutes: 30 | 60 }
 *
 * Picks or moves the org's one group Q&A from its signed link, with no login.
 * The link edits only its own org. Unlike the owner page, the mentor role
 * isn't needed: staff sent the link, so the time is theirs to give, and the
 * session is saved with via "link" so students see it. Same deadline and the
 * same clash check as the owner page (one staff host at a time).
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const link = body ? readQaLink(body) : null;
  if (!link) return NextResponse.json({ error: BROKEN }, { status: 403 });

  const now = new Date();
  if (!qaPickOpen(now)) return NextResponse.json({ error: "ปิดการเลือกแล้ว ถ้าต้องเปลี่ยน ทักทีมงาน" }, { status: 403 });

  const check = checkQaPick(body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const limitKey = createHash("sha256").update(`elemental-owner-qa:${link.org}`).digest("hex");
  if (!(await checkRateLimit(limitKey, SAVES_PER_ORG_PER_HOUR)).allowed) {
    return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }

  try {
    const [owner, all] = await Promise.all([loadQaLinkOwner(link), loadTakenQaSessions()]);
    const previous = owner.session;
    const others = all.filter((s) => s.org !== link.org);
    if (findQaClash(check.value, others)) {
      return NextResponse.json(
        { error: "ช่วงนี้ชนกับเจ้าของโจทย์คนอื่น เลือกเวลาอื่น", taken: others.map((s) => ({ startsAt: s.startsAt, minutes: s.minutes })) },
        { status: 409 }
      );
    }

    const name = link.name ?? previous?.name;
    const record: OwnerQaRecord = {
      v: 1,
      org: link.org,
      element: owner.element,
      startsAt: check.value.startsAt,
      minutes: check.value.minutes,
      savedAt: now.toISOString(),
      via: "link",
      ...(name ? { name } : {}),
    };
    const moved = previous?.startsAt !== record.startsAt || previous?.minutes !== record.minutes;
    // Same time, but saved before by the owner page: save again so it's marked as given by staff.
    const unchanged = !moved && Boolean(previous?.via);
    if (!unchanged) await saveOwnerQa(record);
    if (moved) {
      await pingOwnerChannel(
        ownerQaSavedMessage({ org: link.org, element: record.element, startsAt: record.startsAt, minutes: record.minutes, moved: previous !== null, adminUrl: `${ownerAdminUrl()}/qa` })
      );
    }
    return NextResponse.json(await loadQaLinkState(link, unchanged ? previous : record, now));
  } catch (error) {
    return safeServerError("บันทึกไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
