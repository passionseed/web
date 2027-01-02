import type { SupabaseClient } from "@supabase/supabase-js";

import { hasStaffRole } from "@/lib/auth/staffRole";
import { hasHackathonRegistration } from "@/lib/hackathon/elemental/onboardExempt";
import {
  dateOfBirthProblem,
  normalizeDateOfBirth,
  requiresGuardianConsent,
  type GuardianConsentFields,
} from "@/lib/profile-completion";

import type { ConsentNeeds } from "./features";

const NOTHING: ConsentNeeds = { birthDate: false, guardian: false };

/** The parent's details as the person typed them. */
export type GuardianInput = { phone: string; relationship: string; approved: boolean };

export type ConsentInput = { dateOfBirth?: string; guardian?: GuardianInput };

export type SaveOutcome =
  | { ok: true }
  | { ok: false; reason: "invalid_birth_date" | "invalid_guardian" | "save_failed" };

type StoredRecord = { dateOfBirth: string | null; guardian: GuardianConsentFields | null };

/** The person's own birth date and parent approval. Throws when they can't be read. */
async function readRecord(supabase: SupabaseClient, userId: string): Promise<StoredRecord> {
  const [profile, guardian] = await Promise.all([
    supabase.rpc("get_my_profile").select("date_of_birth").maybeSingle(),
    supabase
      .from("profile_guardian_consents")
      .select("guardian_phone, guardian_relationship, consent_confirmed_at")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (profile.error) throw profile.error;
  if (guardian.error) throw guardian.error;
  const row = profile.data as { date_of_birth: string | null } | null;
  return { dateOfBirth: row?.date_of_birth ?? null, guardian: guardian.data };
}

function missingFrom({ dateOfBirth, guardian }: StoredRecord): ConsentNeeds {
  if (!dateOfBirth || dateOfBirthProblem(dateOfBirth)) return { birthDate: true, guardian: false };
  if (!requiresGuardianConsent(dateOfBirth)) return NOTHING;
  const approved = Boolean(
    guardian?.guardian_phone?.trim() && guardian.guardian_relationship?.trim() && guardian.consent_confirmed_at
  );
  return { birthDate: false, guardian: !approved };
}

export function needsAnything(needs: ConsentNeeds): boolean {
  return needs.birthDate || needs.guardian;
}

/**
 * What to ask this signed-in person for, if anything. Staff are adults, and a
 * hackathon sign-up already took its own parent consent, so neither is asked,
 * as with the onboarding before. Throws when the record can't be read: callers
 * must not treat that as approval.
 */
export async function missingConsent(supabase: SupabaseClient, userId: string): Promise<ConsentNeeds> {
  const needs = missingFrom(await readRecord(supabase, userId));
  if (!needsAnything(needs)) return NOTHING;
  if (await hasStaffRole(supabase, userId)) return NOTHING;
  if (await hasHackathonRegistration(supabase)) return NOTHING;
  return needs;
}

/** Same limits as the table's own checks (20260811000000_add_guardian_profile_consent.sql). */
function cleanGuardian(input: GuardianInput | undefined): { phone: string; relationship: string } | null {
  const phone = input?.phone.trim() ?? "";
  const relationship = input?.relationship.trim() ?? "";
  const phoneFits = phone.length >= 7 && phone.length <= 24 && /\d{6,}/.test(phone.replace(/[\s()+-]/g, ""));
  if (!input?.approved || !phoneFits || relationship.length < 1 || relationship.length > 60) return null;
  return { phone, relationship };
}

/**
 * Saves the answer to the ask, as the person themselves (their own rows, under
 * RLS). A good birth date already on record is kept: someone asked for a
 * parent's approval can't answer with an older birth date instead.
 */
export async function saveConsent(supabase: SupabaseClient, userId: string, input: ConsentInput): Promise<SaveOutcome> {
  const stored = await readRecord(supabase, userId);
  const keepStored = !missingFrom(stored).birthDate;
  const dateOfBirth = keepStored ? stored.dateOfBirth! : normalizeDateOfBirth(input.dateOfBirth ?? "");
  if (dateOfBirthProblem(dateOfBirth)) return { ok: false, reason: "invalid_birth_date" };

  const wantsGuardian = missingFrom({ dateOfBirth, guardian: stored.guardian }).guardian;
  const guardian = wantsGuardian ? cleanGuardian(input.guardian) : null;
  if (wantsGuardian && !guardian) return { ok: false, reason: "invalid_guardian" };

  const now = new Date().toISOString();
  if (!keepStored) {
    const { data, error } = await supabase
      .from("profiles")
      .update({ date_of_birth: dateOfBirth, updated_at: now })
      .eq("id", userId)
      .select("id");
    if (error || !data?.length) {
      console.error("[consent] birth date save failed", error?.code ?? "no profile row");
      return { ok: false, reason: "save_failed" };
    }
  }
  if (guardian) {
    const { error } = await supabase.from("profile_guardian_consents").upsert(
      {
        user_id: userId,
        guardian_phone: guardian.phone,
        guardian_relationship: guardian.relationship,
        consent_confirmed_at: now,
        updated_at: now,
      },
      { onConflict: "user_id" }
    );
    if (error) {
      console.error("[consent] parent approval save failed", error.code);
      return { ok: false, reason: "save_failed" };
    }
  }
  return { ok: true };
}
