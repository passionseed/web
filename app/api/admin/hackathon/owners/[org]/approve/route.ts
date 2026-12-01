import { NextRequest, NextResponse } from "next/server";

import { isValidOrg } from "@/lib/hackathon/elemental/owner-link";
import { approveOwnerOrg } from "@/lib/hackathon/elemental/owner-register-store";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { requireAdmin, safeServerError } from "@/lib/security/route-guards";

/**
 * POST /api/admin/hackathon/owners/<org>/approve
 *
 * Staff approve a self-registered problem owner or mentor org from
 * /admin/hackathon/owners, which lets it upload files to the bucket
 * (lib/hackathon/elemental/owner-register.ts). Approving twice is safe.
 * 404 for an org that didn't register itself: orgs the team invited by
 * signed link upload without approval.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ org: string }> }) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;

  const { org } = await params;
  if (!isValidOrg(org)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  try {
    const result = await approveOwnerOrg(org);
    if (result === "not_self_registered") return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return safeServerError("Failed to approve the org", error);
  }
}
