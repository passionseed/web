import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { MAX_SLIP_BYTES } from "@/lib/hackathon/elemental/slip-image";
import { checkStoryProofBytes, STORY_PROOF_SNIFF_BYTES } from "@/lib/hackathon/elemental/story-proof";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { ROUND_DISCORD_INVITE } from "@/lib/shift/discordInvite";
import { getPayByToken, PAY_CLOSED, recordRfwSlip } from "@/lib/shift/highInterestStore";
import { notifyRfwSlip } from "@/lib/shift/notifyRfw";
import { createAdminClient } from "@/utils/supabase/admin";

/** Uploads per hour: per pay link, and per address. */
const LIMITS = { link: 10, ip: 30 } as const;

function limitKey(kind: "link" | "ip", value: string): string {
  return createHash("sha256").update(`rfw-slip:${kind}:${value}`).digest("hex");
}

/**
 * POST /api/rfw/pay/<token>/slip (multipart, field "slip"): a Request for
 * Winners payment slip. No login: the pay link is the key. The slip is stored
 * privately for staff to check by hand; nothing reads it automatically.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { token } = await params;
    const supabase = createAdminClient();
    const row = await getPayByToken(supabase, token);
    if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (PAY_CLOSED.includes(row.status)) return NextResponse.json({ error: "closed", status: row.status }, { status: 409 });

    // The limiter fails closed: if it can't count, nothing is stored.
    const [linkLimit, ipLimit] = await Promise.all([
      checkRateLimit(limitKey("link", row.id), LIMITS.link),
      checkRateLimit(limitKey("ip", clientIp(request.headers)), LIMITS.ip),
    ]);
    if (!linkLimit.allowed || !ipLimit.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    const form = await request.formData().catch(() => null);
    const file = form?.get("slip");
    if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
    if (file.size <= 0 || file.size > MAX_SLIP_BYTES) return NextResponse.json({ error: "file_size" }, { status: 400 });
    // The reported type is only a label: the first bytes must be a JPEG, PNG or WEBP.
    const sniffed = checkStoryProofBytes(new Uint8Array(await file.slice(0, STORY_PROOF_SNIFF_BYTES).arrayBuffer()));
    if (!sniffed.ok) return NextResponse.json({ error: "file_type" }, { status: 400 });

    const saved = await recordRfwSlip(supabase, row.id, file, sniffed.ext, sniffed.contentType);
    if (!saved) return NextResponse.json({ error: "closed" }, { status: 409 });
    await notifyRfwSlip();
    // With the slip in, the round's Discord invite comes back (Big, 2026-12-18). Staff open the rooms after checking it.
    return NextResponse.json({ ok: true, status: "slip_sent", discordUrl: ROUND_DISCORD_INVITE });
  } catch (error) {
    return safeServerError("Failed to save Request for Winners slip", error);
  }
}
