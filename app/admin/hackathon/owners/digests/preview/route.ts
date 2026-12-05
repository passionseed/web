import { NextResponse, type NextRequest } from "next/server";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { DIGEST_DAYS, escapeHtml, isDigestDay, ownerDigestContent, type DigestDay } from "@/lib/hackathon/elemental/owner-digest";
import { DEMO_NOW, DEMO_ORG_NAME, demoOwnerFeed } from "@/lib/hackathon/elemental/owner-feed-demo";
import { loadOwnerAdminRows } from "@/lib/hackathon/elemental/owner-admin";
import { isValidOrg, parseOwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { bangkokDay } from "@/lib/elemental/core";
import { linkBase } from "@/lib/hackathon/elemental/registration-email";
import { loadOwnerFeed } from "@/lib/supabase/elemental-owner-feed";

export const dynamic = "force-dynamic";

const page = (subject: string, html: string, note: string) =>
  `<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Digest preview</title>
<body style="margin:0;background:#e9e4da;font-family:Helvetica,Arial,sans-serif;">
<div style="max-width:600px;margin:0 auto;padding:16px 20px 0;font-size:13px;color:#5c564e;">PREVIEW, not sent. ${note}<br><b>Subject:</b> ${escapeHtml(subject)}</div>
${html}</body></html>`;

/**
 * Staff only: one owner's digest as it would be emailed now, built from live
 * data (?org=<slug>&date=<digest day>), or from made-up teams (?demo=1).
 * Sends nothing and records nothing.
 */
export async function GET(request: NextRequest) {
  await requireAdmin();
  const params = request.nextUrl.searchParams;
  const ownerUrl = `${linkBase()}/hackathon/elemental/owner#teams`;
  const now = new Date();
  const asked = params.get("date");
  const fallback: DigestDay = DIGEST_DAYS.find((d) => d >= bangkokDay(now)) ?? DIGEST_DAYS[DIGEST_DAYS.length - 1];
  const day: DigestDay = isDigestDay(asked) ? asked : fallback;
  const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" };

  if (params.get("demo") === "1") {
    const { subject, html } = ownerDigestContent({ orgName: DEMO_ORG_NAME, feed: demoOwnerFeed("water", DEMO_NOW), day, ownerUrl });
    return new NextResponse(page(subject, html, "Made-up teams."), { headers });
  }

  const org = params.get("org");
  if (!isValidOrg(org)) return NextResponse.json({ error: "Pass ?org=<slug> or ?demo=1" }, { status: 400 });
  const row = (await loadOwnerAdminRows()).find((r) => r.org === org);
  const element = parseOwnerElement(row?.element);
  if (!row || !element) return NextResponse.json({ error: "No owner with an element under that slug" }, { status: 404 });
  const feed = await loadOwnerFeed(element, row.mentorId, now);
  if (!feed) return NextResponse.json({ error: "Couldn't read the teams" }, { status: 503 });
  const { subject, html } = ownerDigestContent({ orgName: row.name, feed, day, ownerUrl });
  return new NextResponse(page(subject, html, `Live data for ${org}, as of now.`), { headers });
}
