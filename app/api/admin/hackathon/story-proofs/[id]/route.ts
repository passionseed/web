import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin, safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { forgetBoard } from "@/lib/supabase/hackathon-leaderboard";
import { approveStoryProof, revokeStoryProof } from "@/lib/supabase/hackathon-story-proofs";

/** uploadedAt: the upload time of the screenshot staff looked at, so a newer one is never approved or deleted unseen. */
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), uploadedAt: z.string().min(1).max(64) }),
  z.object({ action: z.literal("revoke"), uploadedAt: z.string().min(1).max(64).optional() }),
]);

/**
 * Staff check an Instagram Story proof on the sign-ups admin page. A proof
 * never unlocks anything on upload (Big, 2026-12-01):
 * - approve: the screenshot shows the poster with 150+ views, so every
 *   team-name style unlocks for the team. Approving again is safe.
 * - revoke: reject a pending proof or take back an approved one. The
 *   screenshot is deleted from the private bucket straight away (other
 *   students' names, an image that shouldn't be there), the row stays as
 *   "revoked", and the team's styles go back to what its devices unlock.
 *   Revoking again is safe. The student can upload a new screenshot while
 *   sharing is open.
 * 409 "changed": the student uploaded a new screenshot after staff looked, so
 * staff check that one first. 409 "revoked": approving one that was rejected.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

  try {
    const result =
      parsed.data.action === "approve"
        ? await approveStoryProof(id, admin.value.userId, parsed.data.uploadedAt)
        : await revokeStoryProof(id, admin.value.userId, parsed.data.uploadedAt);
    if (result === "not_found") return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (result === "changed" || (parsed.data.action === "approve" && result === "revoked")) {
      return NextResponse.json({ error: result }, { status: 409 });
    }
    // This instance's kept board shows the new styles straight away; others within 15 s.
    forgetBoard(ELEMENTAL.slug);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return safeServerError("Failed to update the story proof", error);
  }
}
