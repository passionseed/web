import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { loadQaFeed } from "@/lib/hackathon/elemental/owner-qa-store";
import { safeServerError } from "@/lib/security/route-guards";

/** The shared secret is compared in constant time. */
function sameSecret(given: string | null, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * GET /api/hackathon/elemental/owner-qa/feed
 * Header: x-elemental-qa-secret: <ELEMENTAL_QA_SECRET> (or Authorization: Bearer)
 *
 * For the Discord bot only (bot/src/elemental/features/ownerqa.ts): every
 * owner Q&A session students see (owner's credit name, element, start,
 * length) with the staff's Meet link (the org's own, else the one shared
 * default room), which the bot posts in the element's team channels 10
 * minutes before, or 5 minutes before with the speaker's poster in servers
 * where the bot has ELEMENTAL_QA_STUDENT_REMINDER on. posterPath, when the
 * org has a published sheet (lib/hackathon/elemental/qa-posters.ts), is a
 * path on this site; the bot fetches it from the same origin as this feed.
 * The bot can't read the bucket or this data from its database login, hence
 * this route. No contacts, no people.
 * 503 when ELEMENTAL_QA_SECRET isn't set on the web.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.ELEMENTAL_QA_SECRET;
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  if (!sameSecret(request.headers.get("x-elemental-qa-secret") ?? bearer, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ sessions: await loadQaFeed() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeServerError("feed failed", error);
  }
}
