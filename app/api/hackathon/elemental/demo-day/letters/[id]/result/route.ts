import { NextResponse, type NextRequest } from "next/server";

import { botSecretCheck } from "@/lib/hackathon/elemental/bot-secret";
import { markLetterSent } from "@/lib/supabase/elemental-demo-day-letters";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OUTCOMES = new Set(["sent", "closed", "failed"]);

/** POST {version, outcome}: what happened to the DM. Bot secret required. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = botSecretCheck(request);
  if (auth === "not_configured") return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (auth !== "ok") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { version?: unknown; outcome?: unknown } | null;
  if (!UUID.test(id) || !Number.isInteger(body?.version) || typeof body?.outcome !== "string" || !OUTCOMES.has(body.outcome)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  try {
    await markLetterSent(id, body.version as number, body.outcome as "sent" | "closed" | "failed");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[demo day letters] result failed", error instanceof Error ? error.message : "error");
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
