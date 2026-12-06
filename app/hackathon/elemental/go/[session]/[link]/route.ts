import { after, NextRequest, NextResponse } from "next/server";

import { decideSessionRedirect } from "@/lib/elemental/web/session-redirect";
import { loadSessions, recordSessionView, sessionViewer, visitorHash } from "@/lib/supabase/elemental-sessions";

/**
 * GET /hackathon/elemental/go/<session>/<link>?src=island|calendar|discord
 *
 * The tracked link to a speaker session's recording, clip or Shorts
 * playlist (HAC-120). Sends only to a URL in the sessions registry
 * (lib/elemental/web/sessions.ts), else 404: never an open redirect. Records
 * one open per signed-in student per link and source (user and team resolved
 * here), or one anonymous daily visitor when signed out; see
 * docs/hackathon/elemental-speaker-sessions.md for what is stored.
 */
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ session: string; link: string }> }) {
  const { session, link } = await params;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") ?? "unknown";
  const decision = await decideSessionRedirect(session, link, request.nextUrl.searchParams.get("src"), {
    sessions: async () => (await loadSessions()).sessions,
    viewer: () => sessionViewer(),
    visitorHash: () =>
      visitorHash(ip, userAgent, new Date(), process.env.ELEMENTAL_VIEW_SALT ?? process.env.SUPABASE_SERVICE_ROLE_KEY),
    record: recordSessionView,
  });
  if (decision.status === 404) {
    return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  after(decision.record);
  const response = NextResponse.redirect(decision.location, 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
