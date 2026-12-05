import { createHash } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { checkWorkshopFeedback } from "@/lib/hackathon/elemental/workshop-feedback";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { saveWorkshopFeedback } from "@/lib/supabase/elemental-workshop-feedback";

// Loose: a whole school or a family can share one IP.
const SAVES_PER_IP_PER_HOUR = 60;

/**
 * POST /api/hackathon/elemental/workshop-feedback
 * Body: { workshop, responseId, overall, usefulness, pace, best?, improve?, teamName? }
 *
 * Anonymous workshop feedback. No login. The IP is used only, hashed, for
 * the rate limit and is never stored with the answer.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const check = checkWorkshopFeedback(body);
  if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const limitKey = createHash("sha256").update(`elemental-workshop-feedback:${ip}`).digest("hex");

  try {
    if (!(await checkRateLimit(limitKey, SAVES_PER_IP_PER_HOUR)).allowed) {
      return NextResponse.json({ error: "ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
    }
    await saveWorkshopFeedback(check.value);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeServerError("ส่งไม่สำเร็จ ลองอีกครั้ง", error);
  }
}
