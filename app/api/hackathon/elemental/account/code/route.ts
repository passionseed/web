import { createHash } from "crypto";

import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { accountCodeSecret, SEND_LIMITS, SIGN_IN_SCOPE } from "@/lib/hackathon/elemental/account-code";
import { issueAccountCode } from "@/lib/hackathon/elemental/account-code-store";
import { paidRowsForEmail, sendAccountCodeEmail } from "@/lib/hackathon/elemental/account-link";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";

const body = z.object({ email: z.string().trim().toLowerCase().email().max(200) });

// Same keys as the pay-page route, so one address shares one hourly limit.
const limitKey = (kind: string, value: string) => createHash("sha256").update(`elemental-account-code:${kind}:${value}`).digest("hex");

/**
 * "Use the email you paid with" on the home's sign-in screen. The student
 * types their email; a code goes there only if a paid sign-up was made with
 * it. The answer is the same either way, and the lookup and email happen
 * after it, so neither the words nor the timing say who has paid.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    if (!accountCodeSecret()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
    const { email } = parsed.data;

    const [byEmail, byIp] = await Promise.all([
      checkRateLimit(limitKey("email", email), SEND_LIMITS.email),
      checkRateLimit(limitKey("ip", clientIp(request.headers)), SEND_LIMITS.ip),
    ]);
    if (!byEmail.allowed || !byIp.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    after(async () => {
      try {
        const rows = await paidRowsForEmail(ELEMENTAL.slug, email);
        if (rows.length) await sendAccountCodeEmail(email, await issueAccountCode(SIGN_IN_SCOPE, email));
      } catch (error) {
        console.error("[elemental account] sign-in code failed", error instanceof Error ? error.message : error);
      }
    });
    return NextResponse.json({ sent: true });
  } catch (error) {
    return safeServerError("Could not send the code", error);
  }
}
