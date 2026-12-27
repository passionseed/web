import { createHash } from "crypto";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { normalizeCode, SIGN_IN_SCOPE, VERIFY_LIMITS } from "@/lib/hackathon/elemental/account-code";
import { consumeAccountCode } from "@/lib/hackathon/elemental/account-code-store";
import { accountLoginFor, heldElsewhere, linkRegistrationToUser, paidRowsForEmail } from "@/lib/hackathon/elemental/account-link";
import { issueUnlinkProof, UNLINK_PROOF_COOKIE, unlinkProofCookieOptions } from "@/lib/hackathon/elemental/discord-unlink-proof";
import { elementalNotMinePath } from "@/lib/hackathon/elemental/discordLink";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { createClient } from "@/utils/supabase/server";

const body = z.object({ email: z.string().trim().toLowerCase().email().max(200), code: z.unknown(), purpose: z.unknown().optional() });

const limitKey = (kind: string, value: string) => createHash("sha256").update(`elemental-account-verify:${kind}:${value}`).digest("hex");
const noStore = { "Cache-Control": "no-store" };

/**
 * Check a code from the home's sign-in screen. On a match: sign into the
 * account for that email, and link each of its paid sign-ups that has no
 * account yet. If every one is linked to another account, "taken" (or
 * "linked_discord" when that account uses Discord), nobody is signed in, and
 * no account is made.
 *
 * purpose "unlink" ("ไม่ใช่ Discord ของคุณ?" on the home, when this email's
 * seat sits on another account): sign in to this email's account, link
 * nothing, and hand back a one-use proof for the sign-up that has a Discord
 * (discord-unlink-proof.ts) plus the way to its fix panel. Its pay link is
 * only revealed here, after the code proved the mailbox.
 */
export async function POST(request: NextRequest) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const code = normalizeCode(parsed.data.code);
    if (!code) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const { email } = parsed.data;

    // Every try counts, right or wrong: per address (the scope a guesser aims at) and per network.
    const [byEmail, byIp] = await Promise.all([
      checkRateLimit(limitKey("email", email), VERIFY_LIMITS.token),
      checkRateLimit(limitKey("ip", clientIp(request.headers)), VERIFY_LIMITS.ip),
    ]);
    if (!byEmail.allowed || !byIp.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    // Spent here, before any session: a code signs in once.
    const check = await consumeAccountCode(SIGN_IN_SCOPE, email, code);
    if (check !== "ok") return NextResponse.json({ error: check }, { status: 400 });

    // A right code was only ever sent to an address with a paid sign-up; if it's gone since, it's just wrong.
    const rows = await paidRowsForEmail(ELEMENTAL.slug, email);
    if (!rows.length) return NextResponse.json({ error: "wrong" }, { status: 400 });

    const unlinkRow = parsed.data.purpose === "unlink" ? rows.find((r) => r.discordUserId && r.payToken) : undefined;
    if (unlinkRow?.payToken) {
      const login = await accountLoginFor(email);
      const { error } = await (await createClient()).auth.verifyOtp({ token_hash: login.tokenHash, type: "magiclink" });
      if (error) {
        console.error("[elemental account] verifyOtp failed:", error.message);
        return NextResponse.json({ error: "error" }, { status: 500 });
      }
      const proof = await issueUnlinkProof(unlinkRow.id, login.userId);
      const res = NextResponse.json({ signedIn: true, next: elementalNotMinePath(unlinkRow.payToken) }, { headers: noStore });
      res.cookies.set(UNLINK_PROOF_COOKIE, proof, unlinkProofCookieOptions());
      return res;
    }

    // Every sign-up held by another account: say so before making one for this address.
    if (rows.every((r) => r.userId)) {
      const held = await heldElsewhere(rows.map((r) => r.userId as string), email);
      if (held) return NextResponse.json({ error: held }, { status: 409 });
    }

    const login = await accountLoginFor(email);
    const mine = rows.filter((r) => !r.userId || r.userId === login.userId);
    if (!mine.length) return NextResponse.json({ error: "taken" }, { status: 409 });

    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: login.tokenHash, type: "magiclink" });
    if (error) {
      console.error("[elemental account] verifyOtp failed:", error.message);
      return NextResponse.json({ error: "error" }, { status: 500 });
    }
    const linked = await Promise.all(mine.map((r) => (r.userId ? true : linkRegistrationToUser(r, login.userId))));
    if (!linked.some(Boolean)) return NextResponse.json({ error: "taken" }, { status: 409 });
    return NextResponse.json({ linked: true }, { headers: noStore });
  } catch (error) {
    return safeServerError("Could not check the code", error);
  }
}
