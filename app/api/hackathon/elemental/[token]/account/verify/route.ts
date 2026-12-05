import { createHash } from "crypto";

import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { normalizeCode, VERIFY_LIMITS } from "@/lib/hackathon/elemental/account-code";
import { consumeAccountCode } from "@/lib/hackathon/elemental/account-code-store";
import { accountLoginFor, heldElsewhere, linkRegistrationToUser, loadAccountRow } from "@/lib/hackathon/elemental/account-link";
import { issueUnlinkProof, UNLINK_PROOF_COOKIE, unlinkProofCookieOptions } from "@/lib/hackathon/elemental/discord-unlink-proof";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { isPayToken } from "@/lib/supabase/hackathon-event-registrations";
import { createClient } from "@/utils/supabase/server";

const limitKey = (kind: string, value: string) => createHash("sha256").update(`elemental-account-verify:${kind}:${value}`).digest("hex");
const noStore = { "Cache-Control": "no-store" };

/**
 * Check the emailed code. On a match: find or make the PassionSeed account
 * for the sign-up's email, sign this browser into it, and link the sign-up to
 * it the same way the Discord callback does (only if it has no account yet or
 * already has this one; otherwise "taken").
 *
 * purpose "unlink" ("ไม่ใช่ Discord ของคุณ?", discord-unlink.ts): the sign-up
 * has a Discord its owner says isn't theirs, so it may well be held by that
 * Discord's account. The code still proves the sign-up's own email, so this
 * browser signs in to that email's account (made now if there is none),
 * nothing is linked, and the browser gets a one-use proof for this sign-up
 * and that account (discord-unlink-proof.ts): the unlink button on the page,
 * pressed next, spends it and moves the sign-up to the account.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { token } = await params;
    if (!isPayToken(token)) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const body = (await request.json().catch(() => null)) as { code?: unknown; purpose?: unknown } | null;
    const code = normalizeCode(body?.code);
    if (!code) return NextResponse.json({ error: "invalid" }, { status: 400 });

    const [byToken, byIp] = await Promise.all([
      checkRateLimit(limitKey("token", token), VERIFY_LIMITS.token),
      checkRateLimit(limitKey("ip", clientIp(request.headers)), VERIFY_LIMITS.ip),
    ]);
    if (!byToken.allowed || !byIp.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    const row = await loadAccountRow(token);
    if (!row || row.status === "cancelled") return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (row.status !== "paid") return NextResponse.json({ error: "not_paid" }, { status: 409 });
    if (!row.contactEmail) return NextResponse.json({ error: "no_email" }, { status: 409 });

    // Spent here, before any session: a code signs in once.
    const check = await consumeAccountCode(token, row.contactEmail, code);
    if (check !== "ok") return NextResponse.json({ error: check }, { status: 400 });

    if (body?.purpose === "unlink" && row.discordUserId) {
      const login = await accountLoginFor(row.contactEmail);
      const { error } = await (await createClient()).auth.verifyOtp({ token_hash: login.tokenHash, type: "magiclink" });
      if (error) {
        console.error("[elemental account] verifyOtp failed:", error.message);
        return NextResponse.json({ error: "error" }, { status: 500 });
      }
      const proof = await issueUnlinkProof(row.id, login.userId);
      const res = NextResponse.json({ signedIn: true }, { headers: noStore });
      res.cookies.set(UNLINK_PROOF_COOKIE, proof, unlinkProofCookieOptions());
      return res;
    }

    // Held by another account: say so before making one for this address.
    if (row.userId) {
      const held = await heldElsewhere([row.userId], row.contactEmail);
      if (held) return NextResponse.json({ error: held }, { status: 409 });
    }

    const login = await accountLoginFor(row.contactEmail);
    // Checked before signing in, so a code never swaps this browser into an account the sign-up isn't linked to.
    if (row.userId && row.userId !== login.userId) return NextResponse.json({ error: "taken" }, { status: 409 });

    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: login.tokenHash, type: "magiclink" });
    if (error) {
      console.error("[elemental account] verifyOtp failed:", error.message);
      return NextResponse.json({ error: "error" }, { status: 500 });
    }
    if (!(await linkRegistrationToUser(row, login.userId))) return NextResponse.json({ error: "taken" }, { status: 409 });
    return NextResponse.json({ linked: true }, { headers: noStore });
  } catch (error) {
    return safeServerError("Could not check the code", error);
  }
}
