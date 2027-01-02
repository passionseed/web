import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { createClient } from "@/utils/supabase/server";

import { CONSENT_COPY } from "./copy";
import { CONSENT_REQUIRED, type ConsentFeature } from "./features";
import { missingConsent, needsAnything } from "./record";

type Refusal = "signed_out" | typeof CONSENT_REQUIRED | "consent_unavailable";

const STATUS: Record<Refusal, number> = { signed_out: 401, [CONSENT_REQUIRED]: 403, consent_unavailable: 503 };

/** What a refused server action returns, and the JSON body of a refused API route. */
export type ConsentRefusal = { code: Refusal; feature: ConsentFeature; error: string };

export type FeatureConsent =
  | { ok: true; userId: string }
  | { ok: false; refusal: ConsentRefusal; response: NextResponse<ConsentRefusal> };

function refuse(code: Refusal, feature: ConsentFeature): FeatureConsent {
  const refusal: ConsentRefusal = { code, feature, error: CONSENT_COPY.refused[code] };
  const response = NextResponse.json(refusal, { status: STATUS[code], headers: { "Cache-Control": "no-store" } });
  return { ok: false, refusal, response };
}

/**
 * The one check before a person writes, uploads, shares, pays or talks to an
 * AI: signed in, a real birth date on record, and a parent's approval when
 * lib/profile-completion.ts asks for one. Call it before reading the body.
 *
 *   const consent = await requireFeatureConsent("ai");
 *   if (!consent.ok) return consent.response;   // API route
 *   if (!consent.ok) return consent.refusal;    // server action
 *
 * The browser side is lib/consent/client.ts: it shows the ask and then repeats
 * the call. A record that can't be read refuses too, and never counts as a yes.
 * `client` is for a request signed in some other way than the session cookie.
 */
export async function requireFeatureConsent(
  feature: ConsentFeature,
  client?: SupabaseClient
): Promise<FeatureConsent> {
  const supabase = client ?? (await createClient());
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return refuse("signed_out", feature);
  try {
    const needs = await missingConsent(supabase, data.user.id);
    return needsAnything(needs) ? refuse(CONSENT_REQUIRED, feature) : { ok: true, userId: data.user.id };
  } catch (readError) {
    console.error("[consent] record could not be read", (readError as { code?: string })?.code ?? "unknown");
    return refuse("consent_unavailable", feature);
  }
}
