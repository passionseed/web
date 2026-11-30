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
 * The team's element, picked once from a paid page (founder decision
 * 2026-11-30). Any paid member of the team may pick while the team has none;
 * after that the answer is the element already chosen (state 'taken'). Staff
 * change it with scripts/elemental/import-teams.ts --element, or /el after
 * the island import.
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
