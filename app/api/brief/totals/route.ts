/**
 * GET /api/brief/totals: counts for the team's Daily Brief, so its key results are live.
 *
 * Asked for by Angpao on 21 Dec 2026. The brief's server (on CSII) calls this every time a
 * brief opens. It answers with totals only: never a name, contact, slip or any row.
 *
 *   SHIFT High students in: sign-ups marked paid or free. Elemental winners who join free
 *     count the same as paid (Angpao, 21 Dec 2026).
 *   SHIFT paid registrations per round: applications with a payment recorded (paid_at).
 *
 * Needs `Authorization: Bearer <BRIEF_TOTALS_TOKEN>`. Without that env var the route is off (503).
 */
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { SHIFT_COHORTS } from "@/lib/content/shift-cohort";
import { createAdminClient } from "@/utils/supabase/admin";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const SHIFT_HIGH_IN_STATUSES = ["paid", "free"] as const;

function allowed(header: string | null, expected: string): boolean {
  const match = /^Bearer\s+(\S+)$/.exec(header ?? "");
  if (!match) return false;
  const got = Buffer.from(match[1]);
  const want = Buffer.from(expected);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function GET(request: Request) {
  const expected = process.env.BRIEF_TOTALS_TOKEN;
  if (!expected || expected.length < 32) {
    return NextResponse.json({ error: "off" }, { status: 503, headers: NO_STORE });
  }
  if (!allowed(request.headers.get("authorization"), expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }

  try {
    const db = createAdminClient();
    const shiftHigh = await db
      .from("shift_high_interest")
      .select("id", { count: "exact", head: true })
      .in("status", [...SHIFT_HIGH_IN_STATUSES]);
    if (shiftHigh.error) throw shiftHigh.error;

    const shift = await Promise.all(
      SHIFT_COHORTS.map(async (c) => {
        const paid = await db
          .from("shift_applications")
          .select("id", { count: "exact", head: true })
          .eq("cohort", c.name)
          .not("paid_at", "is", null);
        if (paid.error) throw paid.error;
        return { round: c.round, name: c.name, startDate: c.startDate, paid: paid.count ?? 0 };
      }),
    );

    return NextResponse.json(
      { readAt: new Date().toISOString(), shiftHighIn: shiftHigh.count ?? 0, shift },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "database" }, { status: 502, headers: NO_STORE });
  }
}
