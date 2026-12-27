import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isElementKey } from "@/lib/elemental/core/elements";
import { teamElementLocked } from "@/lib/hackathon/elemental/teamElementLock";
import { safeServerError } from "@/lib/security/route-guards";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { changeTeamElement } from "@/lib/supabase/elemental-team-element";
import { getRegistrationByToken } from "@/lib/supabase/hackathon-event-registrations";

const body = z.object({ element: z.string().trim().toLowerCase() });

/**
 * The team's element: any paid member of the team may set or change it until
 * hand-in, Thu 10 Dec 18:00 (facts.ts teamElementLocksAt; Big, 2026-12-04);
 * the last one wins. A team already on the island moves there too, the same
 * move as its Discord room panel (lib/supabase/elemental-team-element.ts),
 * and is refused once it has handed in. After the deadline only staff change
 * it (/el team-set-element). Answers 409 "locked" or "handed_in" then. The
 * element-select page and the pay page's TeamElementPicker call this.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
    if (teamElementLocked()) return NextResponse.json({ error: "locked" }, { status: 409 });
    const { token } = await params;
    const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
    if (!reg) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (reg.status !== "paid" || !reg.team) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const parsed = body.safeParse(await request.json().catch(() => null));
    if (!parsed.success || !isElementKey(parsed.data.element)) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const result = await changeTeamElement({ registrationId: reg.id, teamId: reg.team.id, element: parsed.data.element });
    if (result.state === "handed_in") return NextResponse.json({ error: "handed_in" }, { status: 409 });
    return NextResponse.json({ state: result.state, element: result.element, island: result.island });
  } catch (error) {
    return safeServerError("Could not set the team's element", error);
  }
}
