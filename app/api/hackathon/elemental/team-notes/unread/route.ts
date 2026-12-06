import { NextRequest, NextResponse } from "next/server";

import { loadTeamNotesUnreadForBoard } from "@/lib/supabase/elemental-team-notes";
import { createClient } from "@/utils/supabase/server";

/**
 * The unread dot on an Elemental team's whiteboard (HAC-118):
 * GET ?board=<whiteboard id> → { unread, href } for a student on that board's
 * team, else { unread: 0 }. It never returns a note's text, kind or author,
 * and counts team notes only (memos are staff-only and never counted).
 * An error answers 503 { unread: 0 }: the pill shows nothing and asks again later.
 */
export const dynamic = "force-dynamic";

const NONE = { unread: 0 } as const;
const HEADERS = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest) {
  try {
    const board = request.nextUrl.searchParams.get("board") ?? "";
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    const found = await loadTeamNotesUnreadForBoard(user, board);
    return NextResponse.json(found ? { unread: found.unread, href: found.href } : NONE, { headers: HEADERS });
  } catch (error) {
    console.error("[elemental team notes] unread failed", { code: (error as { code?: string } | null)?.code });
    return NextResponse.json(NONE, { status: 503, headers: HEADERS });
  }
}
