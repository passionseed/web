import { createHash } from "node:crypto";

import { after, NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { normalizeOwnerEmail } from "@/lib/hackathon/elemental/owner-confirm";
import { findOwnerByEmail } from "@/lib/hackathon/elemental/owner-confirm-store";
import { sendOwnerLoginEmail } from "@/lib/hackathon/elemental/owner-login-email";
import { LOGIN_TTL_MS, signOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";

/** Asks from one network in an hour. The per-address email limit applies on top. */
const PER_IP_PER_HOUR = 20;

/**
 * POST /api/hackathon/elemental/owner-login
 * Body: { email }
 *
 * Emails a problem owner a login link for their dashboard, if this email was
 * given on a confirmation. The answer is the same either way, and the email
 * goes out after the answer, so neither the words nor the timing say which
 * emails belong to owners.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
    const email = normalizeOwnerEmail(body?.email);
    if (!email) return NextResponse.json({ error: "อีเมลไม่ถูกต้อง" }, { status: 400 });

    const ipKey = createHash("sha256").update(`elemental-owner-login:ip:${clientIp(request.headers)}`).digest("hex");
    const { allowed } = await checkRateLimit(ipKey, PER_IP_PER_HOUR);
    if (!allowed) return NextResponse.json({ error: "ขอบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });

    after(async () => {
      try {
        const owner = await findOwnerByEmail(email);
        if (!owner) return;
        await sendOwnerLoginEmail(email, signOwnerToken("login", owner, Date.now() + LOGIN_TTL_MS));
      } catch (error) {
        console.error("[elemental owner login] lookup or email failed", error instanceof Error ? error.message : error);
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeServerError("Could not send the login link", error);
  }
}
