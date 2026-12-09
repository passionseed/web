import { NextResponse, type NextRequest } from "next/server";

import { botSecretCheck } from "@/lib/hackathon/elemental/bot-secret";
import { lettersDueForBot } from "@/lib/supabase/elemental-demo-day-letters";

export const dynamic = "force-dynamic";

/** GET: signed invitation letters the bot should DM (ids only). Bot secret required. */
export async function GET(request: NextRequest) {
  const auth = botSecretCheck(request);
  if (auth === "not_configured") return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (auth !== "ok") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ letters: await lettersDueForBot() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[demo day letters] due failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
