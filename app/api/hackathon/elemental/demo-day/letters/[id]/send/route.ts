import { NextResponse, type NextRequest } from "next/server";

import { botSecretCheck } from "@/lib/hackathon/elemental/bot-secret";
import { claimLetterSend, letterPdfById } from "@/lib/supabase/elemental-demo-day-letters";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST {version}: claims this version for sending and returns its PDF; 409 when another sender has it or it was sent. Bot secret required. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = botSecretCheck(request);
  if (auth === "not_configured") return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (auth !== "ok") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { version?: unknown } | null;
  if (!UUID.test(id) || !Number.isInteger(body?.version)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  try {
    if (!(await claimLetterSend(id, body!.version as number))) return NextResponse.json({ error: "taken" }, { status: 409 });
    // Exactly the claimed version: if the student changed it since, the bot picks up the new one next time.
    const pdf = await letterPdfById(id, body!.version as number);
    if (!pdf) return NextResponse.json({ error: "changed" }, { status: 409 });
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[demo day letters] send failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
