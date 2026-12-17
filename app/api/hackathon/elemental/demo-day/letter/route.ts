import { NextResponse } from "next/server";

import { lettersReady } from "@/lib/hackathon/elemental/demo-day-letter";
import { letterPdfForMember, loadLetterSettings } from "@/lib/supabase/elemental-demo-day-letters";
import { findInvitedStudent } from "@/lib/supabase/elemental-demo-day-rsvp";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

/** GET: the signed-in student's own invitation letter, once it is signed. */
export async function GET() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  try {
    const student = await findInvitedStudent(user);
    if (!student) return NextResponse.json({ error: "not_invited" }, { status: 403 });
    if (!lettersReady(await loadLetterSettings())) return NextResponse.json({ error: "not_ready" }, { status: 404 });
    const pdf = await letterPdfForMember(student.memberId);
    if (!pdf) return NextResponse.json({ error: "no_letter" }, { status: 404 });
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="demo-day-invitation.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[demo day letter] download failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
