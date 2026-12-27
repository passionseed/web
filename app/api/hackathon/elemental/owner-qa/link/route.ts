import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { ownerAdminUrl } from "@/lib/hackathon/elemental/owner-admin-link";
import { checkJudgePick, findJudgeClash, judgeSavedMessage, JUDGE_MINUTES, type JudgeRecord } from "@/lib/hackathon/elemental/owner-judge";
import { saveJudge } from "@/lib/hackathon/elemental/owner-judge-store";
import { pickable } from "@/lib/hackathon/elemental/owner-link-page";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { checkQaPick, findQaClash, ownerQaSavedMessage, type OwnerQaRecord } from "@/lib/hackathon/elemental/owner-qa";
import { readQaLink, type QaLink } from "@/lib/hackathon/elemental/owner-qa-link";
import { loadLinkPage, withSaved } from "@/lib/hackathon/elemental/owner-qa-link-state";
import { saveOwnerQa } from "@/lib/hackathon/elemental/owner-qa-store";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";

const SAVES_PER_ORG_PER_HOUR = 30;
const BROKEN = "ลิงก์นี้ไม่ครบ ทักทีมงานเพื่อขอลิงก์ใหม่";
const TOO_SOON = "เลือกเวลาที่อยู่ห่างจากตอนนี้อย่างน้อย 1 วัน";
const LOCKED = "ใกล้เวลาแล้ว ถ้าต้องเปลี่ยน ทักทีมงาน";
const CLASH = "ช่วงนี้มีคนเลือกแล้ว เลือกเวลาอื่น";

/**
 * GET /api/hackathon/elemental/owner-qa/link?o=&el=&n=&r=&s=
 * The org's page state, behind its signed link (owner-qa-link.ts).
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const link = readQaLink({ o: q.get("o") ?? undefined, el: q.get("el") ?? undefined, n: q.get("n") ?? undefined, r: q.get("r") ?? undefined, s: q.get("s") ?? undefined });
  if (!link) return NextResponse.json({ error: BROKEN }, { status: 403 });
  try {
    return NextResponse.json(await loadLinkPage(link), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("โหลดไม่สำเร็จ ลองอีกครั้ง", error);
  }
}

async function rateLimited(org: string): Promise<boolean> {
  const key = createHash("sha256").update(`elemental-owner-qa:${org}`).digest("hex");
  return !(await checkRateLimit(key, SAVES_PER_ORG_PER_HOUR)).allowed;
}

async function saveQa(link: QaLink, body: Record<string, unknown>, now: Date): Promise<NextResponse> {
  const check = checkQaPick(body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  if (!pickable(check.value.startsAt, now.getTime())) return NextResponse.json({ error: TOO_SOON }, { status: 400 });

  const page = await loadLinkPage(link);
  if (!page.qa) return NextResponse.json({ error: BROKEN }, { status: 403 });
  const previous = page.qa.session;
  if (previous && !pickable(previous.startsAt, now.getTime())) return NextResponse.json({ error: LOCKED }, { status: 403 });
  if (!page.preview && (await rateLimited(link.org))) return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });

  // page.qa.taken is every other session students see, read just now.
  if (findQaClash(check.value, page.qa.taken)) return NextResponse.json({ error: CLASH }, { status: 409 });

  const record: OwnerQaRecord = {
    v: 1,
    org: link.org,
    element: page.element,
    startsAt: check.value.startsAt,
    minutes: check.value.minutes,
    savedAt: now.toISOString(),
    via: "link",
    ...(page.name !== link.org ? { name: page.name } : {}),
  };
  const moved = previous?.startsAt !== record.startsAt || previous?.minutes !== record.minutes;
  if (!page.preview) {
    await saveOwnerQa(record);
    if (moved) {
      await pingOwnerChannel(
        ownerQaSavedMessage({ org: link.org, element: record.element, startsAt: record.startsAt, minutes: record.minutes, moved: previous !== null, adminUrl: `${ownerAdminUrl()}/qa` })
      );
    }
  }
  return NextResponse.json(await withSaved(link, page, { qa: record }));
}

async function saveJudgeSlot(link: QaLink, body: Record<string, unknown>, now: Date): Promise<NextResponse> {
  const check = checkJudgePick(body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
  if (!pickable(check.value.startsAt, now.getTime())) return NextResponse.json({ error: TOO_SOON }, { status: 400 });

  const page = await loadLinkPage(link);
  if (!page.judge) return NextResponse.json({ error: BROKEN }, { status: 403 });
  const previous = page.judge.session;
  if (previous && !pickable(previous.startsAt, now.getTime())) return NextResponse.json({ error: LOCKED }, { status: 403 });
  if (!page.preview && (await rateLimited(link.org))) return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });

  // page.judge.taken is every other element's slot (judges of one element share), read just now.
  const others = page.judge.taken.map((startsAt) => ({ startsAt, element: null }));
  if (findJudgeClash({ startsAt: check.value.startsAt, element: page.element }, others)) return NextResponse.json({ error: CLASH }, { status: 409 });

  const record: JudgeRecord = { v: 1, org: link.org, element: page.element, startsAt: check.value.startsAt, minutes: JUDGE_MINUTES, savedAt: now.toISOString(), via: "link" };
  if (!page.preview) {
    await saveJudge(record);
    if (previous?.startsAt !== record.startsAt) {
      await pingOwnerChannel(judgeSavedMessage({ org: link.org, element: record.element, startsAt: record.startsAt, moved: previous !== null }));
    }
  }
  return NextResponse.json(await withSaved(link, page, { judge: record }));
}

/**
 * POST /api/hackathon/elemental/owner-qa/link
 * Body: { o, el?, n?, r?, s, kind: "qa" | "judge", date?, time, minutes? }
 *
 * Picks or moves the org's group Q&A (6 to 9 Dec) or its judging slot
 * (Fri 11 Dec) from its signed link, with no login. The link edits only its
 * own org. No mentor role needed: staff sent the link, so the Q&A is saved
 * with via "link" and students see it. A time is picked or moved at least
 * 24 hours ahead (LEAD_HOURS). Q&As never overlap; judging slots of different
 * elements never overlap (one Meet room, one host). The preview org saves
 * nothing and pings no one.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const link = body ? readQaLink(body) : null;
  if (!body || !link) return NextResponse.json({ error: BROKEN }, { status: 403 });
  try {
    return body.kind === "judge" ? await saveJudgeSlot(link, body, new Date()) : await saveQa(link, body, new Date());
  } catch (error) {
    return safeServerError("บันทึกไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
