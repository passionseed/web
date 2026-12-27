import { NextResponse } from "next/server";

import { safeServerError } from "@/lib/security/route-guards";
import { shiftHighInterestSchema, toHighInterestErrors } from "@/lib/shift/highInterest";
import { ROUND_DISCORD_INVITE } from "@/lib/shift/discordInvite";
import { rfwPayPath, saveShiftHighInterest } from "@/lib/shift/highInterestStore";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Public SHIFT High interest intake for /shift/high. No login: people open it
 * by scanning a QR on a slide. The answers are contact details of students, so
 * nothing here logs or returns them.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const parsed = shiftHighInterestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid sign-up", fields: toHighInterestErrors(parsed.error) },
      { status: 422 },
    );
  }

  const interest = parsed.data;
  if (interest.website) {
    return NextResponse.json({ ok: true });
  }

  try {
    const { payToken } = await saveShiftHighInterest(createAdminClient(), interest);
    // Sent back: the pay link (the page goes straight to paying), and for a winner, whose place is
    // free, the round's Discord invite (Big, 2026-12-18).
    const discordUrl = interest.form === "winner" ? ROUND_DISCORD_INVITE : undefined;
    return NextResponse.json({ ok: true, ...(payToken && { payUrl: rfwPayPath(payToken) }), ...(discordUrl && { discordUrl }) });
  } catch (error) {
    return safeServerError("Failed to save SHIFT High interest", error);
  }
}
