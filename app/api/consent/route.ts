import { NextResponse, type NextRequest } from "next/server";

import { CONSENT_COPY } from "@/lib/consent/copy";
import { missingConsent, saveConsent, type GuardianInput } from "@/lib/consent/record";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

function answer(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function guardianFrom(value: unknown): GuardianInput | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { phone, relationship, approved } = value as Record<string, unknown>;
  return { phone: text(phone), relationship: text(relationship), approved: approved === true };
}

/** What the signed-in person still has to be asked for. Never returns what is already on record. */
export async function GET(): Promise<NextResponse> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return answer({ code: "signed_out" }, 401);
  try {
    return answer({ needs: await missingConsent(supabase, data.user.id) });
  } catch {
    return answer({ code: "consent_unavailable" }, 503);
  }
}

/** Saves a birth date and, when needed, a parent's approval for the signed-in person. */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return answer({ code: "signed_out" }, 401);

  const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  try {
    const outcome = await saveConsent(supabase, data.user.id, {
      dateOfBirth: text(body.dateOfBirth),
      guardian: guardianFrom(body.guardian),
    });
    if (outcome.ok) return answer({ ok: true });
    return answer({ code: outcome.reason, error: CONSENT_COPY.saveErrors[outcome.reason] }, outcome.reason === "save_failed" ? 500 : 422);
  } catch {
    return answer({ code: "save_failed", error: CONSENT_COPY.saveErrors.save_failed }, 500);
  }
}
