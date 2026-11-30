import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isElementKey } from "@/lib/elemental/core/elements";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { setHackathonTeamElement } from "@/lib/supabase/elemental-bridge";
import { getRegistrationByToken } from "@/lib/supabase/hackathon-event-registrations";

const body = z.object({ element: z.string().trim().toLowerCase() });

/**
 * The team's element: a soft preference any paid member of the team may set
 * or change at any time (founder decisions 2026-11-30); the last one wins.
 * Staff set it with scripts/elemental/import-teams.ts --element. Once the
 * team is on the island, a change here is not applied there by itself: the
 * import reports it and staff apply it with /el team-element.
 * No page calls this yet: its UI comes with the post-pay journey redesign.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    const { token } = await params;
    const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
    if (!reg) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (reg.status !== "paid" || !reg.team) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success || !isElementKey(parsed.data.element)) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const result = await setHackathonTeamElement(reg.team.id, parsed.data.element, "team");
    return NextResponse.json({ state: result.state, element: result.element });
  } catch (error) {
    return safeServerError("Could not set the team's element", error);
  }
}
