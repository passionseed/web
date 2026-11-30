import { createHash } from "node:crypto";

import { after, NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { findOwnerByEmail } from "@/lib/hackathon/elemental/owner-confirm-store";
import { sendOwnerLoginEmail, sendOwnerRegisterEmail } from "@/lib/hackathon/elemental/owner-login-email";
import { checkOwnerRegistration } from "@/lib/hackathon/elemental/owner-register";
import { savePendingRegistration } from "@/lib/hackathon/elemental/owner-register-store";
import { LOGIN_TTL_MS, REGISTER_TTL_MS, signOwnerToken, signRegisterToken } from "@/lib/hackathon/elemental/owner-session";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";

/** Registrations from one network in an hour. The per-address email limit (5 an hour) applies on top. */
const PER_IP_PER_HOUR = 10;

/**
 * POST /api/hackathon/elemental/owner-register
 * Body: { orgName, element ("earth" ... "aether" or "none"), name, title, credit, email, roles, agree }
 *
 * Someone new registers as a problem owner or a plain mentor. Nothing is
 * created yet: we store the form and email a link, and opening the link
 * (which proves the email is theirs) creates the org and logs them in, see
 * /hackathon/elemental/owner/register.
 *
 * The answer is the same whether or not the email already belongs to an
 * owner, and the email goes out after the answer. An owner who registers
 * again just gets a login link to their existing page.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "คำขอไม่ถูกต้อง" }, { status: 400 });

    const check = checkOwnerRegistration(body);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

    const ipKey = createHash("sha256").update(`elemental-owner-register:ip:${clientIp(request.headers)}`).digest("hex");
    if (!(await checkRateLimit(ipKey, PER_IP_PER_HOUR)).allowed) {
      return NextResponse.json({ error: "ส่งบ่อยเกินไป รอสักครู่แล้วลองใหม่" }, { status: 429 });
    }

    const registration = check.value;
    after(async () => {
      try {
        const email = registration.confirm.email;
        const owner = await findOwnerByEmail(email);
        if (owner) {
          await sendOwnerLoginEmail(email, signOwnerToken("login", owner, Date.now() + LOGIN_TTL_MS));
          return;
        }
        const id = await savePendingRegistration(registration);
        await sendOwnerRegisterEmail(email, signRegisterToken(id, Date.now() + REGISTER_TTL_MS));
      } catch (error) {
        console.error("[elemental owner register] failed", error instanceof Error ? error.message : error);
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return safeServerError("Could not register", error);
  }
}
