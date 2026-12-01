import { randomBytes } from "crypto";
import { after, NextRequest, NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import { notifyElementalPaid } from "@/lib/hackathon/elemental/notify";
import { limitKey, SLIP_LIMITS } from "@/lib/hackathon/elemental/signup-limits";
import { MAX_SLIP_BYTES } from "@/lib/hackathon/elemental/slip-image";
import { checkStoryProofBytes, STORY_PROOF_SNIFF_BYTES } from "@/lib/hackathon/elemental/story-proof";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import { rdcwConfigured, verifySlipRdcw } from "@/lib/rdcw/client";
import { verifySlip, type SlipVerdict } from "@/lib/slipok/client";
import {
  claimSlipRef,
  getRegistrationByToken,
  recordSlip,
  uploadSlip,
} from "@/lib/supabase/hackathon-event-registrations";

// RDCW documents JPEG and PNG; SlipOK also reads WEBP. Anything else is
// re-encoded as a JPEG in the browser first (prepareSlip).
const EXTENSION: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Upload a payment slip. The slip is stored first (so an admin can always
 * see it), then RDCW checks it (SlipOK when RDCW isn't configured):
 * - paid: the seat is confirmed on the spot
 * - rejected / retry: the person sees why and can upload again
 * - unverified (checker down, quota on every SlipOK account, not configured): status "review", a person checks it
 * Every slip reference read is claimed in payment_slip_refs, so a slip used by
 * one registration is rejected as a duplicate on any other.
 * Only from our own pages, a few uploads an hour per sign-up and per network
 * (SLIP_LIMITS), and only a JPEG, PNG or WEBP under MAX_SLIP_BYTES, checked by
 * the file's first bytes as well as its label.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { token } = await params;
    const registration = await getRegistrationByToken(token);
    if (!registration) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (registration.status === "paid") return NextResponse.json({ result: "paid" });
    if (registration.status === "cancelled") {
      return NextResponse.json({ error: "cancelled" }, { status: 409 });
    }

    // The limiter fails closed: if it can't count, nothing is stored or checked.
    const [regLimit, ipLimit] = await Promise.all([
      checkRateLimit(limitKey("slip", "registration", registration.id), SLIP_LIMITS.registration),
      checkRateLimit(limitKey("slip", "ip", clientIp(request.headers)), SLIP_LIMITS.ip),
    ]);
    if (!regLimit.allowed || !ipLimit.allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

    const form = await request.formData().catch(() => null);
    const file = form?.get("slip");
    if (!(file instanceof File)) return NextResponse.json({ error: "no_file" }, { status: 400 });
    if (!EXTENSION[file.type]) return NextResponse.json({ error: "file_type" }, { status: 400 });
    if (file.size <= 0 || file.size > MAX_SLIP_BYTES) return NextResponse.json({ error: "file_size" }, { status: 400 });
    // The reported type is only a label: the first bytes must be a JPEG, PNG or WEBP too, and decide how it's stored.
    const sniffed = checkStoryProofBytes(new Uint8Array(await file.slice(0, STORY_PROOF_SNIFF_BYTES).arrayBuffer()));
    if (!sniffed.ok) return NextResponse.json({ error: "file_type" }, { status: 400 });
    const ext = sniffed.ext;

    const slipPath = `${registration.id}/${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
    await uploadSlip(file, slipPath, sniffed.contentType);

    const provider = rdcwConfigured() ? "rdcw" : "slipok";
    const checked = provider === "rdcw"
      ? await verifySlipRdcw(file, `slip.${ext}`, registration.amountBaht, registration.createdAt)
      : await verifySlip(file, `slip.${ext}`, registration.amountBaht);

    // One slip pays for one registration, whatever the checker says.
    let verdict: SlipVerdict = checked;
    const transRef = "transRef" in checked ? checked.transRef : undefined;
    if (transRef) {
      const claim = await claimSlipRef(transRef, registration.id, `hackathon:${ELEMENTAL.slug}`, provider);
      if (claim === "taken") {
        verdict = { kind: "rejected", reason: "duplicate", raw: checked.raw };
      } else if (claim === "unknown" && checked.kind === "paid") {
        verdict = { kind: "unverified", transRef, detail: "slip reference check failed", raw: checked.raw };
      }
    }
    const check = {
      provider,
      kind: verdict.kind,
      code: "code" in verdict ? verdict.code : undefined,
      // The SlipOK account that answered, kept even when the verdict is replaced below (a duplicate slip).
      account: checked.account,
      checkedAt: new Date().toISOString(),
      raw: verdict.raw,
    };

    if (verdict.kind === "paid") {
      const saved = await recordSlip(registration.id, {
        status: "paid",
        slipPath,
        slipCheck: check,
        transRef: verdict.transRef,
        paidBy: provider,
      });
      if (saved === "duplicate") return NextResponse.json({ result: "rejected", reason: "duplicate" });
      if (saved === "saved") after(() => notifyElementalPaid(registration.id, "slip"));
      return NextResponse.json({ result: "paid" });
    }

    if (verdict.kind === "unverified") {
      console.error("[hackathon slip] slip check could not decide", { provider, code: verdict.code, detail: verdict.detail });
      await recordSlip(registration.id, { status: "review", slipPath, slipCheck: check });
      return NextResponse.json({ result: "review" });
    }

    // Keep the slip for the record; the registration stays pending.
    await recordSlip(registration.id, {
      status: registration.status === "review" ? "review" : "pending",
      slipPath,
      slipCheck: check,
    });
    if (verdict.kind === "retry") {
      return NextResponse.json({ result: "retry", delayMinutes: verdict.delayMinutes });
    }
    return NextResponse.json({ result: "rejected", reason: verdict.reason });
  } catch (error) {
    return safeServerError("Failed to check slip", error);
  }
}
