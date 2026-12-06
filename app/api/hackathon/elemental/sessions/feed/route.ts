import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { sessionFeed } from "@/lib/elemental/web/sessions";
import { loadSessions } from "@/lib/supabase/elemental-sessions";

function sameSecret(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/hackathon/elemental/sessions/feed
 * Header: x-elemental-qa-secret: <ELEMENTAL_QA_SECRET> (or Authorization: Bearer)
 *
 * For the Discord bot only (bot/src/elemental/features/learn.ts): each speaker
 * session's day, title, speaker credit and link keys with labels. No target
 * URLs: the bot links through the tracked redirect. Same shared secret as the
 * owner Q&A feed. 503 when ELEMENTAL_QA_SECRET isn't set on the web.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.ELEMENTAL_QA_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!sameSecret(request.headers.get("x-elemental-qa-secret") ?? bearer, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { sessions } = await loadSessions();
  return NextResponse.json({ sessions: sessionFeed(sessions) }, { headers: { "Cache-Control": "no-store" } });
}
