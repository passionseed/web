import { NextResponse, type NextRequest } from "next/server";

import { isAdminRequest } from "@/lib/admin/isAdminRequest";
import { signatureSignedUrl } from "@/lib/supabase/elemental-demo-day-rsvp";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET: an admin opens one parent's signature through a 5-minute signed link. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { memberId } = await params;
  if (!UUID.test(memberId)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const url = await signatureSignedUrl(memberId);
    if (!url) return NextResponse.json({ error: "No signature" }, { status: 404 });
    return new NextResponse(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    console.error("[admin demo day] signature link failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
