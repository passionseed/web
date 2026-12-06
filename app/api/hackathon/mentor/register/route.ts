import { createHash } from "node:crypto";

import { after, NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { linkBase } from "@/lib/hackathon/elemental/registration-email";
import {
  createMentorSession,
  createSelfServeMentorProfile,
  findMentorByEmail,
  generateMentorSessionToken,
  hashMentorPassword,
  MENTOR_SESSION_COOKIE,
} from "@/lib/hackathon/mentor-db";
import { checkMentorSignup, MENTOR_APPROVE_PATH, mentorSignedUpMessage } from "@/lib/hackathon/mentor-signup";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { ensureElementalMentor } from "@/lib/supabase/elemental-mentor-door";

const SESSION_EXPIRY_DAYS = 7;
/** Sign-ups from one network in an hour. */
const PER_IP_PER_HOUR = 5;

/**
 * POST /api/hackathon/mentor/register
 * Body: { full_name, nickname?, email, password, profession, institution, bio }
 *
 * A university-level mentor signs up for Elemental (reopened 2026-12-05,
 * problem owners still use /hackathon/elemental/owner). The profile starts
 * unapproved and goes on the Elemental mentor list, so teams can book their
 * open times once staff approve them. Logs them in to fill in their photo
 * and open hours on /hackathon/mentor/profile, and pings staff on Discord
 * (ELEMENTAL_OWNER_UPLOADS_WEBHOOK_URL) with the approve link.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isTrustedAdminRequest(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const check = checkMentorSignup(body);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

    const ipKey = createHash("sha256").update(`hackathon-mentor-register:ip:${clientIp(req.headers)}`).digest("hex");
    if (!(await checkRateLimit(ipKey, PER_IP_PER_HOUR)).allowed) {
      return NextResponse.json({ error: "ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่ (Too many tries, wait a moment)" }, { status: 429 });
    }

    const { password, ...fields } = check.value;
    if (await findMentorByEmail(fields.email)) {
      return NextResponse.json(
        { error: "อีเมลนี้สมัครแล้ว เข้าสู่ระบบแทน (This email already has an account, log in instead)" },
        { status: 409 }
      );
    }

    const mentor = await createSelfServeMentorProfile({ ...fields, password_hash: hashMentorPassword(password) });
    await ensureElementalMentor(mentor.id);
    // Staff approve from the Discord ping (the owner channel, where owner sign-ups go too).
    after(() => pingOwnerChannel(mentorSignedUpMessage({ ...fields, approveUrl: `${linkBase()}${MENTOR_APPROVE_PATH}` })));

    const token = generateMentorSessionToken();
    await createMentorSession(mentor.id, token);

    const res = NextResponse.json({ ok: true });
    res.cookies.set(MENTOR_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60,
      path: "/",
    });
    return res;
  } catch (err) {
    return safeServerError("Registration failed", err);
  }
}
