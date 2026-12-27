import { NextResponse, type NextRequest } from "next/server";

import { isAdminRequest } from "@/lib/admin/isAdminRequest";
import { letterPdfForMember } from "@/lib/supabase/elemental-demo-day-letters";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET: any student's invitation letter for staff, signed or not, to send themselves (Angpao, 2026-12-09). */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ memberId: string }> }) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { memberId } = await params;
  if (!UUID.test(memberId)) return NextResponse.json({ error: "Bad id" }, { status: 400 });
  try {
    const pdf = await letterPdfForMember(memberId);
    if (!pdf) return NextResponse.json({ error: "No letter" }, { status: 404 });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="demo-day-letter-${memberId.slice(0, 8)}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[admin demo day] letter failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
