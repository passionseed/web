import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  gradeFromSignup,
  type OrientationAnswers,
  type OrientationPrefill,
} from "@/lib/hackathon/elemental/orientation-form";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * The orientation form's data (Angpao, 2026-12-04). Every read and write goes
 * through the service role, and only after the signed-in account is matched
 * to its own paid sign-up, the same way the home finds it (user id, or the
 * account's Discord). The browser never names a sign-up, so nobody can read
 * or write another participant's answers. Never log the answers.
 */

const TABLE = "hackathon_orientation_answers";

type SignupRow = {
  id: string;
  team_id: string | null;
  team_name: string | null;
  board_name: string | null;
  hackathon_event_registration_members: { position: number; full_name: string | null; grade: string | null }[] | null;
};

/** The signed-in account's newest paid Elemental sign-up, or null. */
async function findSignup(user: User): Promise<SignupRow | null> {
  const match = [`user_id.eq.${user.id}`];
  const discordId = extractDiscordIdentity(user)?.userId ?? null;
  if (discordId && /^\d{5,25}$/.test(discordId)) match.push(`discord_user_id.eq.${discordId}`);
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, team_id, team_name, board_name, hackathon_event_registration_members(position, full_name, grade)")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("status", "paid")
    .or(match.join(","))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as SignupRow | null) ?? null;
}

async function teamName(signup: SignupRow): Promise<string | null> {
  if (!signup.team_id) return signup.board_name?.trim() || signup.team_name?.trim() || null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_teams")
    .select("name, board_name")
    .eq("id", signup.team_id)
    .maybeSingle();
  if (error) throw error;
  return data?.board_name?.trim() || data?.name?.trim() || signup.team_name?.trim() || null;
}

type AnswerRow = {
  team_name: string;
  full_name: string;
  experience: number;
  onsite: OrientationAnswers["onsite"];
  province: OrientationAnswers["province"];
  grade: OrientationAnswers["grade"];
  faculty: string;
  workshop_wish: string | null;
  team_formed: OrientationAnswers["teamFormed"];
  /** Null on rows saved before questions 10 and 11. */
  discord_joined: OrientationAnswers["discordJoined"] | null;
  line_openchat_joined: OrientationAnswers["lineOpenchatJoined"] | null;
};

function fromRow(row: AnswerRow): OrientationPrefill {
  return {
    teamName: row.team_name,
    fullName: row.full_name,
    experience: row.experience,
    onsite: row.onsite,
    province: row.province,
    grade: row.grade,
    faculty: row.faculty,
    workshopWish: row.workshop_wish,
    teamFormed: row.team_formed,
    discordJoined: row.discord_joined ?? undefined,
    lineOpenchatJoined: row.line_openchat_joined ?? undefined,
  };
}

export type OrientationPageData = {
  /** True once this participant has saved the form. */
  saved: boolean;
  initial: OrientationPrefill;
};

/** The form for this account: its saved answers, or a start filled in from its sign-up. Null with no paid sign-up. */
export async function loadOrientation(user: User): Promise<OrientationPageData | null> {
  const signup = await findSignup(user);
  if (!signup) return null;
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .select("team_name, full_name, experience, onsite, province, grade, faculty, workshop_wish, team_formed, discord_joined, line_openchat_joined")
    .eq("registration_id", signup.id)
    .maybeSingle();
  // Before the migration lands (or on a hiccup) the form still opens, filled in from the sign-up.
  if (error) console.error(`[elemental orientation] could not read saved answers: ${error.code ?? "error"}`);
  if (data) return { saved: true, initial: fromRow(data as AnswerRow) };
  const lead = [...(signup.hackathon_event_registration_members ?? [])].sort((a, b) => a.position - b.position)[0];
  return {
    saved: false,
    initial: {
      teamName: (await teamName(signup)) ?? undefined,
      fullName: lead?.full_name?.trim() || undefined,
      grade: gradeFromSignup(lead?.grade),
    },
  };
}

/** Saves (or replaces) this account's answers. False when the account has no paid sign-up. */
export async function saveOrientation(user: User, answers: OrientationAnswers): Promise<boolean> {
  const signup = await findSignup(user);
  if (!signup) return false;
  const { error } = await createAdminClient()
    .from(TABLE)
    .upsert(
      {
        event_slug: ELEMENTAL.slug,
        registration_id: signup.id,
        user_id: user.id,
        team_name: answers.teamName,
        full_name: answers.fullName,
        experience: answers.experience,
        onsite: answers.onsite,
        province: answers.province,
        grade: answers.grade,
        faculty: answers.faculty,
        workshop_wish: answers.workshopWish,
        team_formed: answers.teamFormed,
        discord_joined: answers.discordJoined,
        line_openchat_joined: answers.lineOpenchatJoined,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "registration_id" },
    );
  if (error) throw error;
  return true;
}
