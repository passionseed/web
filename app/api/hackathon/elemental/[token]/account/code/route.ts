import { createHash } from "crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { accountCodeSecret, maskContactEmail, SEND_LIMITS } from "@/lib/hackathon/elemental/account-code";
import { issueAccountCode } from "@/lib/hackathon/elemental/account-code-store";
import { loadAccountRow, sendAccountCodeEmail } from "@/lib/hackathon/elemental/account-link";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { isPayToken } from "@/lib/supabase/hackathon-event-registrations";

const limitKey = (kind: string, value: string) => createHash("sha256").update(`elemental-account-code:${kind}:${value}`).digest("hex");
const noStore = { "Cache-Control": "no-store" };

/**
 * Email a 6-digit sign-in code for a paid sign-up, to the address it was made
 * with. Nothing in the request chooses the address. The answer carries only
 * the masked address, so the pay link never reveals the full email.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { token } = await params;
    if (!isPayToken(token)) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const row = await loadAccountRow(token);
    if (!row || row.status === "cancelled") return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (row.status !== "paid") return NextResponse.json({ error: "not_paid" }, { status: 409 });
    if (!row.contactEmail) return NextResponse.json({ error: "no_email" }, { status: 409 });
    if (!accountCodeSecret()) return NextResponse.json({ error: "unavailable" }, { status: 503 });

    // The limiter fails closed: if it can't count, nothing is sent.
    const [byToken, byEmail, byIp] = await Promise.all([
      checkRateLimit(limitKey("token", token), SEND_LIMITS.token),
      checkRateLimit(limitKey("email", row.contactEmail), SEND_LIMITS.email),
      checkRateLimit(limitKey("ip", clientIp(request.headers)), SEND_LIMITS.ip),
    ]);
    if (!byToken.allowed || !byEmail.allowed || !byIp.allowed) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }

    const sent = await sendAccountCodeEmail(row.contactEmail, await issueAccountCode(token, row.contactEmail));
    if (sent === "unavailable") return NextResponse.json({ error: "unavailable" }, { status: 503 });
    if (sent === "failed") return NextResponse.json({ error: "send_failed" }, { status: 502 });
    return NextResponse.json({ sent: true, to: maskContactEmail(row.contactEmail) }, { headers: noStore });
  } catch (error) {
    return safeServerError("Could not send the code", error);
  }
}
