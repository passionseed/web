import { NextResponse } from "next/server";

import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { requireAdmin, safeServerError } from "@/lib/security/route-guards";
import {
  isRfwStatus,
  listShiftHighInterest,
  setShiftHighInterestStatus,
  toSignup,
} from "@/lib/shift/highInterestStore";
import { summarizeRfwFunnel, type RfwFunnelSummary } from "@/lib/shift/rfwFunnel";
import { listRfwFunnelRows } from "@/lib/supabase/rfw-funnel";
import { createAdminClient } from "@/utils/supabase/admin";

export const dynamic = "force-dynamic";

/** The funnel counts events from the day applications opened (facts.ts opensOn). */
const FUNNEL_SINCE = "2026-12-12T00:00:00+07:00";

/**
 * Admin view of SHIFT High interest: every sign-up, newest first, the total,
 * and the Request for Winners funnel by source. The funnel is best effort: if
 * it can't be read the list still loads.
 */
export async function GET() {
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;

  try {
    const supabase = createAdminClient();
    const { rows, total } = await listShiftHighInterest(supabase);
    let funnel: RfwFunnelSummary | null = null;
    try {
      funnel = summarizeRfwFunnel(await listRfwFunnelRows(supabase, FUNNEL_SINCE), rows.map(toSignup));
    } catch (error) {
      console.error("RFW funnel unavailable", error instanceof Error ? error.message : "unknown");
    }
    return NextResponse.json({ interest: rows, total, funnel }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("Failed to load SHIFT High interest", error);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Staff set one sign-up's follow-up status: { id, status }. */
export async function PATCH(request: Request) {
  if (!isTrustedAdminRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const admin = await requireAdmin();
  if (!admin.ok) return admin.response;

  const body = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (!body || typeof body.id !== "string" || !UUID.test(body.id) || !isRfwStatus(body.status)) {
    return NextResponse.json({ error: "Invalid status change" }, { status: 400 });
  }

  try {
    const found = await setShiftHighInterestStatus(createAdminClient(), body.id, body.status);
    if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true, status: body.status });
  } catch (error) {
    return safeServerError("Failed to update SHIFT High interest status", error);
  }
}
