import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { lettersReady } from "@/lib/hackathon/elemental/demo-day-letter";
import { testTokenFrom } from "@/lib/hackathon/elemental/demo-day-test-session";
import { letterPdfForMember, loadLetterSettings } from "@/lib/supabase/elemental-demo-day-letters";
import { findTestStudent } from "@/lib/supabase/elemental-demo-day-testers";

export const dynamic = "force-dynamic";

/** GET: a test link's own letter (the cookie lives on the form's path, so this route sits under it). */
export async function GET() {
  const token = testTokenFrom((await cookies()).getAll());
  const student = token ? await findTestStudent(token).catch(() => null) : null;
  if (!student) return NextResponse.json({ error: "not_a_test_link" }, { status: 403 });
  if (!lettersReady(await loadLetterSettings())) return NextResponse.json({ error: "not_ready" }, { status: 404 });
  const pdf = await letterPdfForMember(student.memberId);
  if (!pdf) return NextResponse.json({ error: "no_letter" }, { status: 404 });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="demo-day-invitation-test.pdf"', "Cache-Control": "private, no-store" },
  });
}
