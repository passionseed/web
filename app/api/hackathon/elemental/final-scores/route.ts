import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { checkScoreInput, finalistsOnly } from "@/lib/hackathon/elemental/final-score";
import { resolveScoringJudge, type SignedLink } from "@/lib/hackathon/elemental/final-score-access";
import { OWNER_SESSION_COOKIE } from "@/lib/hackathon/elemental/owner-session";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { FinalScoresLockedError, loadScoresLock, loadScoringTeams, saveScore } from "@/lib/supabase/elemental-final-scores";

const SAVES_PER_ORG_PER_HOUR = 300;
const LOCKED = "ปิดการให้คะแนนแล้ว ถ้าต้องแก้ ทักทีมงาน";

/**
 * POST /api/hackathon/elemental/final-scores
 * Body: { teamId, scores: { works, evidence, problem, pitch }, comment, link?: { o, el, s } }
 *
 * A judge saves (or changes) their own score for one team. Who the judge is
 * comes from the owner session cookie or the signed owner link, never from the
 * body, so a judge can only ever write their own row. The team must be one
 * they score (a finalist of their element; a hand-in is not needed). Refused once staff lock judging.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as (Record<string, unknown> & { link?: SignedLink }) | null;
  const access = await resolveScoringJudge({ session: request.cookies.get(OWNER_SESSION_COOKIE)?.value, link: body?.link ?? null });
  if (access.kind === "signed-out") return NextResponse.json({ error: "เข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  if (access.kind === "not-judge") return NextResponse.json({ error: "องค์กรนี้ยังไม่ได้เป็นกรรมการ ทักทีมงาน" }, { status: 403 });
  const { judge } = access;

  const check = checkScoreInput(body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const limitKey = createHash("sha256").update(`elemental-final-scores:${judge.org}`).digest("hex");
  if (!(await checkRateLimit(limitKey, SAVES_PER_ORG_PER_HOUR)).allowed) {
    return NextResponse.json({ error: "บันทึกบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
  }

  try {
    if (await loadScoresLock()) return NextResponse.json({ error: LOCKED }, { status: 423 });
    const teams = await loadScoringTeams(judge.elements);
    if (!finalistsOnly(teams).some((t) => t.id === check.value.teamId)) {
      return NextResponse.json({ error: "ไม่พบทีมนี้ในรายการที่คุณต้องให้คะแนน" }, { status: 404 });
    }
    const savedAt = await saveScore({ ...check.value, judge: judge.judge, enteredBy: null });
    return NextResponse.json({ ok: true, savedAt }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof FinalScoresLockedError) return NextResponse.json({ error: LOCKED }, { status: 423 });
    return safeServerError("บันทึกไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
