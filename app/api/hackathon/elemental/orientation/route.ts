import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { orientationAnswersSchema } from "@/lib/hackathon/elemental/orientation-form";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { saveOrientation } from "@/lib/supabase/elemental-orientation";
import { createClient } from "@/utils/supabase/server";

const SAVES_PER_USER_PER_HOUR = 30;

/**
 * POST /api/hackathon/elemental/orientation
 * Saves the signed-in participant's orientation answers. The sign-up comes
 * from the account, never from the request. Answers are never logged.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return NextResponse.json({ error: "signed_out" }, { status: 401 });

  const parsed = orientationAnswersSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  if (!(await checkRateLimit(`elemental-orientation:${user.id}`, SAVES_PER_USER_PER_HOUR)).allowed) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  try {
    const saved = await saveOrientation(user, parsed.data);
    if (!saved) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`[elemental orientation] save failed: ${error instanceof Error ? error.name : "error"}`);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
