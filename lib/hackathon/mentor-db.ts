import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import type {
  MentorProfile,
  MentorAvailabilitySlot,
  MentorBooking,
  MentorTeamAssignment,
  MentorSessionType,
} from "@/types/mentor";
import { bookingTeamLabel } from "@/lib/hackathon/elemental/mentor-door";
import { loadBookingTeams } from "@/lib/supabase/elemental-mentor-door";

/**
 * Mentors stay signed in while they keep using the dashboard: each visit pushes
 * the session (and its cookie) out to a fresh 90 days. 90 idle days, pressing
 * log out, or reaching the hard cap of 180 days after login signs them out, so a
 * leaked token can't be kept alive forever.
 */
const SESSION_EXPIRY_DAYS = 90;
const SESSION_MAX_AGE_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Renew at most once a day, so busy dashboards don't write on every request. */
const RENEW_AFTER_MS = DAY_MS;
export const MENTOR_SESSION_COOKIE = "hackathon_mentor_token";

/** Cookie options for the mentor session; login, register and /me all set it the same way. */
export function mentorSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60,
    path: "/",
  };
}

function getClient() {
  return createClient(
    process.env.HACKATHON_SUPABASE_URL!,
    process.env.HACKATHON_SUPABASE_SERVICE_ROLE_KEY!
  );
}

// --- Auth helpers ---

export function hashMentorPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyMentorPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  const hashBuffer = Buffer.from(hash, "hex");
  try {
    const verifyHash = crypto.scryptSync(password, salt, 64);
    if (crypto.timingSafeEqual(hashBuffer, verifyHash)) return true;
  } catch {
    // ignore
  }
  try {
    const saltBuffer = Buffer.from(salt, "hex");
    const verifyHash2 = crypto.scryptSync(password, saltBuffer, 64);
    if (crypto.timingSafeEqual(hashBuffer, verifyHash2)) return true;
  } catch {
    // ignore
  }
  return false;
}

export function generateMentorSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

// --- Mentor CRUD ---

export async function findMentorByEmail(
  email: string
): Promise<(MentorProfile & { password_hash: string }) | null> {
  const { data } = await getClient()
    .from("mentor_profiles")
    .select("*")
    .eq("email", email.toLowerCase())
    .single();
  return data as (MentorProfile & { password_hash: string }) | null;
}

export async function findMentorById(id: string): Promise<MentorProfile | null> {
  const { data } = await getClient()
    .from("mentor_profiles")
    .select(
      "id, user_id, full_name, nickname, email, profession, institution, bio, photo_url, line_user_id, instagram_url, linkedin_url, website_url, max_hours_per_week, session_type, is_approved, is_accepting_bookings, created_at, updated_at"
    )
    .eq("id", id)
    .single();
  return data as MentorProfile | null;
}

export async function createMentorProfile(params: {
  full_name: string;
  email: string;
  password_hash: string;
  profession?: string;
  institution?: string;
  bio?: string;
  session_type?: MentorSessionType;
}): Promise<MentorProfile> {
  // Create a Supabase auth user (or reuse existing if already created)
  let authUserId: string;
  const { data: authData, error: authError } = await getClient().auth.admin.createUser({
    email: params.email.toLowerCase(),
    // Random password — auth is handled by our own session tokens
    password: crypto.randomBytes(16).toString("hex"),
    email_confirm: true,
  });
  if (authError) {
    if (authError.code === "email_exists") {
      // Auth user was created in a prior failed attempt — look it up by email
      const { data: userData, error: userError } = await getClient()
        .auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existingUser = userData?.users?.find(
        (u) => u.email === params.email.toLowerCase()
      );
      if (userError || !existingUser) throw authError;
      authUserId = existingUser.id;
    } else {
      throw authError;
    }
  } else {
    authUserId = authData.user.id;
  }

  const { data, error } = await getClient()
    .from("mentor_profiles")
    .upsert(
      {
        user_id: authUserId,
        full_name: params.full_name,
        email: params.email.toLowerCase(),
        password_hash: params.password_hash,
        profession: params.profession ?? "",
        institution: params.institution ?? "",
        bio: params.bio ?? "",
        session_type: params.session_type ?? "healthcare",
      },
      { onConflict: "user_id" }
    )
    .select(
      "id, user_id, full_name, nickname, email, profession, institution, bio, photo_url, line_user_id, instagram_url, linkedin_url, website_url, max_hours_per_week, session_type, is_approved, is_accepting_bookings, created_at, updated_at"
    )
    .single();
  if (error) {
    console.error("mentor_profiles upsert error:", {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
    throw error;
  }
  return data as MentorProfile;
}

export async function updateMentorProfile(
  id: string,
  updates: Partial<
    Pick<MentorProfile, "full_name" | "nickname" | "profession" | "institution" | "bio" | "photo_url" | "session_type">
  >
): Promise<MentorProfile> {
  const { data, error } = await getClient()
    .from("mentor_profiles")
    .update(updates)
    .eq("id", id)
    .select(
      "id, user_id, full_name, nickname, email, profession, institution, bio, photo_url, line_user_id, instagram_url, linkedin_url, website_url, max_hours_per_week, session_type, is_approved, is_accepting_bookings, created_at, updated_at"
    )
    .single();
  if (error) throw error;
  return data as MentorProfile;
}

// --- Sessions ---

export async function createMentorSession(mentorId: string, token: string): Promise<void> {
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);
  const { error } = await getClient().from("mentor_auth_sessions").insert({
    mentor_id: mentorId,
    token,
    expires_at: expiresAt.toISOString(),
  });
  if (error) throw error;
}

export async function getMentorBySessionToken(token: string): Promise<MentorProfile | null> {
  const now = new Date().toISOString();
  const { data } = await getClient()
    .from("mentor_auth_sessions")
    .select(
      "expires_at, created_at, mentor_profiles(id, user_id, full_name, nickname, email, profession, institution, bio, photo_url, line_user_id, instagram_url, linkedin_url, website_url, max_hours_per_week, session_type, is_approved, is_accepting_bookings, created_at, updated_at)"
    )
    .eq("token", token)
    .gt("expires_at", now)
    .single();
  if (!data) return null;
  await renewMentorSession(token, data.expires_at as string, data.created_at as string);
  return data.mentor_profiles as unknown as MentorProfile;
}

/**
 * Slide the session forward once it has aged a day, so active mentors don't hit
 * the idle expiry. Never past SESSION_MAX_AGE_DAYS after login.
 */
async function renewMentorSession(token: string, expiresAt: string, createdAt: string): Promise<void> {
  const hardCap = new Date(createdAt).getTime() + SESSION_MAX_AGE_DAYS * DAY_MS;
  const fullExpiry = Math.min(Date.now() + SESSION_EXPIRY_DAYS * DAY_MS, hardCap);
  if (fullExpiry - new Date(expiresAt).getTime() < RENEW_AFTER_MS) return;
  const { error } = await getClient()
    .from("mentor_auth_sessions")
    .update({ expires_at: new Date(fullExpiry).toISOString() })
    .eq("token", token);
  if (error) console.error("Mentor session renew failed:", error.message);
}

export async function getMentorByLineUserId(lineUserId: string): Promise<MentorProfile | null> {
  const { data } = await getClient()
    .from("mentor_profiles")
    .select("id, user_id, full_name, nickname, email, profession, institution, bio, photo_url, line_user_id, instagram_url, linkedin_url, website_url, max_hours_per_week, session_type, is_approved, is_accepting_bookings, created_at, updated_at")
    .eq("line_user_id", lineUserId)
    .single();
  return (data as MentorProfile) ?? null;
}

export async function setMentorLineUserId(mentorId: string, lineUserId: string): Promise<void> {
  const { error } = await getClient()
    .from("mentor_profiles")
    .update({ line_user_id: lineUserId })
    .eq("id", mentorId);
  if (error) throw error;
}

export async function storeLineConnectCode(lineUserId: string, code: string): Promise<void> {
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  // Delete any previous code for this Line user first
  await getClient()
    .from("mentor_line_connect_codes")
    .delete()
    .eq("line_user_id", lineUserId);
  const { error } = await getClient()
    .from("mentor_line_connect_codes")
    .insert({ code, line_user_id: lineUserId, expires_at: expiresAt });
  if (error) throw error;
}

export async function consumeLineConnectCode(code: string): Promise<string | null> {
  const now = new Date().toISOString();
  const { data } = await getClient()
    .from("mentor_line_connect_codes")
    .select("line_user_id")
    .eq("code", code.toUpperCase().trim())
    .gt("expires_at", now)
    .single();
  if (!data) return null;
  // Delete after use (one-time)
  // NOTE: There is a theoretical race condition where two concurrent submissions
  // of the same code could both pass the SELECT before either deletes.
  // In practice this is near-impossible (human users, 6-char code, 10min window).
  await getClient()
    .from("mentor_line_connect_codes")
    .delete()
    .eq("code", code.toUpperCase().trim());
  return data.line_user_id;
}

export async function createBooking(params: {
  mentor_id: string;
  student_id: string | null;
  slot_datetime: string;
  duration_minutes?: number;
  notes?: string;
}): Promise<MentorBooking> {
  const { data, error } = await getClient()
    .from("mentor_bookings")
    .insert({
      mentor_id: params.mentor_id,
      student_id: params.student_id ?? null,
      slot_datetime: params.slot_datetime,
      duration_minutes: params.duration_minutes ?? 30,
      status: "pending",
      notes: params.notes ?? null,
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as MentorBooking;
}

export async function deleteMentorSession(token: string): Promise<void> {
  await getClient().from("mentor_auth_sessions").delete().eq("token", token);
}

// --- Availability ---

export async function getMentorAvailability(mentorId: string): Promise<MentorAvailabilitySlot[]> {
  const { data } = await getClient()
    .from("mentor_availability")
    .select("*")
    .eq("mentor_id", mentorId)
    .order("day_of_week")
    .order("hour")
    .order("minute");
  return (data ?? []) as MentorAvailabilitySlot[];
}

export async function replaceMentorAvailability(
  mentorId: string,
  slots: Array<{ day_of_week: number; hour: number; minute: number }>
): Promise<MentorAvailabilitySlot[]> {
  const { error: deleteError } = await getClient()
    .from("mentor_availability")
    .delete()
    .eq("mentor_id", mentorId);
  if (deleteError) throw deleteError;

  if (slots.length === 0) return [];

  const { data, error: insertError } = await getClient()
    .from("mentor_availability")
    .insert(slots.map((s) => ({ mentor_id: mentorId, ...s })))
    .select("*");
  if (insertError) throw insertError;
  return (data ?? []) as MentorAvailabilitySlot[];
}

// --- Bookings ---

export async function getMentorBookings(
  mentorId: string,
  filter?: "upcoming" | "past" | "all"
): Promise<MentorBooking[]> {
  const client = getClient();
  let query = client
    .from("mentor_bookings")
    .select("*")
    .eq("mentor_id", mentorId)
    .order("slot_datetime", { ascending: false });

  if (filter === "upcoming") {
    query = query.gte("slot_datetime", new Date().toISOString()).neq("status", "cancelled");
  } else if (filter === "past") {
    query = query.lt("slot_datetime", new Date().toISOString());
  }

  const { data } = await query;
  const bookings = await withElementalTeamNames((data ?? []) as MentorBooking[]);

  // Fetch participant names/group names for bookings that have a student_id
  const studentIds = [...new Set(bookings.map((b) => b.student_id).filter(Boolean) as string[])];
  if (studentIds.length === 0) return bookings;

  const { data: participants } = await client
    .from("hackathon_participants")
    .select("id, name")
    .in("id", studentIds);

  const nameMap = new Map(
    (participants ?? []).map((p: { id: string; name: string }) => [p.id, p.name])
  );

  // Look up actual team names via hackathon_team_members → hackathon_teams
  const { data: memberships } = await client
    .from("hackathon_team_members")
    .select("participant_id, hackathon_teams(name)")
    .in("participant_id", studentIds);

  const teamMap = new Map(
    (memberships ?? []).map((m: { participant_id: string; hackathon_teams: { name: string } | null }) => [
      m.participant_id,
      m.hackathon_teams?.name ?? null,
    ])
  );

  return bookings.map((b) => {
    if (!b.student_id) return b;
    return {
      ...b,
      student_name: nameMap.get(b.student_id) ?? null,
      group_name: teamMap.get(b.student_id) ?? null,
    };
  });
}

/**
 * An Elemental booking has no student, only the island team
 * (elemental_team_id). Name it as the owner page does ("ทีม 07 · ธาตุไฟ ·
 * <project>") so the mentor dashboard shows who booked. No people.
 */
async function withElementalTeamNames(bookings: MentorBooking[]): Promise<MentorBooking[]> {
  const ids = bookings.filter((b) => b.elemental_team_id).map((b) => b.id);
  if (ids.length === 0) return bookings;
  const teams = await loadBookingTeams(ids);
  return bookings.map((b) => {
    const team = teams.get(b.id);
    return team ? { ...b, group_name: bookingTeamLabel(team) } : b;
  });
}

/**
 * Returns all confirmed bookings (across all mentors) whose time window
 * overlaps with [slotDatetime, slotDatetime + durationMinutes).
 * Two bookings overlap when: A.start < B.end AND B.start < A.end
 */
export async function getOverlappingConfirmedBookings(
  slotDatetime: string,
  durationMinutes: number,
  excludeBookingId?: string
): Promise<MentorBooking[]> {
  const slotEnd = new Date(
    new Date(slotDatetime).getTime() + durationMinutes * 60 * 1000
  ).toISOString();

  let query = getClient()
    .from("mentor_bookings")
    .select("*")
    .eq("status", "confirmed")
    .lt("slot_datetime", slotEnd);

  if (excludeBookingId) {
    query = query.neq("id", excludeBookingId);
  }

  const { data } = await query;
  const candidates = (data ?? []) as MentorBooking[];

  // Filter: booking must end after our session starts
  return candidates.filter((b) => {
    const bEnd = new Date(b.slot_datetime).getTime() + b.duration_minutes * 60 * 1000;
    return bEnd > new Date(slotDatetime).getTime();
  });
}

/**
 * Given a set of confirmed bookings that all conflict with each other,
 * assigns discord_room 1, 2, 3... in order of created_at ASC.
 * Bulk-updates all provided bookings in the database.
 */
export async function assignDiscordRooms(bookings: MentorBooking[]): Promise<MentorBooking[]> {
  if (bookings.length === 0) return [];

  const client = getClient();
  const sorted = [...bookings].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  await Promise.all(
    sorted.map((b, i) =>
      client
        .from("mentor_bookings")
        .update({ discord_room: i + 1 })
        .eq("id", b.id)
    )
  );

  // Re-fetch updated bookings
  const ids = sorted.map((b) => b.id);
  const { data, error } = await client
    .from("mentor_bookings")
    .select("*")
    .in("id", ids);

  if (error) throw error;
  return (data ?? []) as MentorBooking[];
}

// --- Team assignments ---

export async function getMentorTeamAssignments(mentorId: string): Promise<MentorTeamAssignment[]> {
  const { data } = await getClient()
    .from("mentor_team_assignments")
    .select("*")
    .eq("mentor_id", mentorId);
  return (data ?? []) as MentorTeamAssignment[];
}

// --- Elemental problem owners as mentors (owner page, 2026-11-30) ---

const MENTOR_PUBLIC_COLUMNS =
  "id, user_id, full_name, nickname, email, profession, institution, bio, photo_url, line_user_id, instagram_url, linkedin_url, website_url, max_hours_per_week, session_type, is_approved, is_accepting_bookings, created_at, updated_at";

/**
 * A mentor profile for a problem owner, who never logs in with a password:
 * they use the owner page. mentor_profiles needs an auth user and a password
 * hash, so this makes an auth user on a made-up noreply address (so it can't
 * clash with, or take over, a real account with their email) and stores a
 * hash of a random password nobody knows. The profile keeps the owner's real
 * email for booking emails. session_type "healthcare" is the type the student
 * app lists for every team (group mentors only show to assigned teams).
 */
export async function createOwnerMentorProfile(params: {
  full_name: string;
  email: string;
  profession: string;
  institution: string;
  bio: string;
  is_approved: boolean;
  org: string;
}): Promise<MentorProfile> {
  const client = getClient();
  const { data: auth, error: authError } = await client.auth.admin.createUser({
    email: `elemental-owner-${crypto.randomBytes(8).toString("hex")}@noreply.passionseed.org`,
    password: crypto.randomBytes(24).toString("hex"),
    email_confirm: true,
    user_metadata: { kind: "elemental-owner-mentor", org: params.org },
  });
  if (authError || !auth.user) throw authError ?? new Error("No auth user");

  const { data, error } = await client
    .from("mentor_profiles")
    .insert({
      user_id: auth.user.id,
      full_name: params.full_name,
      email: params.email.toLowerCase(),
      password_hash: hashMentorPassword(crypto.randomBytes(32).toString("hex")),
      profession: params.profession,
      institution: params.institution,
      bio: params.bio,
      session_type: "healthcare",
      is_approved: params.is_approved,
    })
    .select(MENTOR_PUBLIC_COLUMNS)
    .single();
  if (error) {
    await client.auth.admin.deleteUser(auth.user.id).catch(() => undefined);
    throw error;
  }
  return data as MentorProfile;
}

/**
 * A mentor who signs up themselves at /hackathon/mentor/register (university
 * level mentors for Elemental, reopened 2026-12-05). Like an owner's profile,
 * the auth user is on a made-up noreply address, so a typed email can never
 * create, reuse or take over a real account with that email. They log in to
 * the mentor pages with this email and password. Starts unapproved: students
 * see nobody until staff approve them in /admin/hackathon/mentors.
 */
export async function createSelfServeMentorProfile(params: {
  full_name: string;
  nickname?: string;
  email: string;
  password_hash: string;
  profession: string;
  institution: string;
  bio: string;
}): Promise<MentorProfile> {
  const client = getClient();
  const { data: auth, error: authError } = await client.auth.admin.createUser({
    email: `mentor-${crypto.randomBytes(8).toString("hex")}@noreply.passionseed.org`,
    password: crypto.randomBytes(24).toString("hex"),
    email_confirm: true,
    user_metadata: { kind: "hackathon-mentor" },
  });
  if (authError || !auth.user) throw authError ?? new Error("No auth user");

  const { data, error } = await client
    .from("mentor_profiles")
    .insert({
      user_id: auth.user.id,
      full_name: params.full_name,
      nickname: params.nickname?.trim() || null,
      email: params.email.toLowerCase(),
      password_hash: params.password_hash,
      profession: params.profession,
      institution: params.institution,
      bio: params.bio,
      session_type: "healthcare",
      is_approved: false,
    })
    .select(MENTOR_PUBLIC_COLUMNS)
    .single();
  if (error) {
    await client.auth.admin.deleteUser(auth.user.id).catch(() => undefined);
    throw error;
  }
  return data as MentorProfile;
}

export async function setMentorAcceptingBookings(mentorId: string, accepting: boolean): Promise<void> {
  const { error } = await getClient().from("mentor_profiles").update({ is_accepting_bookings: accepting }).eq("id", mentorId);
  if (error) throw error;
}

/** For the admin owner list: approval, open hours and bookings per mentor id. */
export async function getMentorSummaries(
  ids: string[]
): Promise<Map<string, { approved: boolean; availabilityRows: number; bookings: number }>> {
  const out = new Map<string, { approved: boolean; availabilityRows: number; bookings: number }>();
  if (ids.length === 0) return out;
  const client = getClient();
  const [profiles, availability, bookings] = await Promise.all([
    client.from("mentor_profiles").select("id, is_approved").in("id", ids),
    client.from("mentor_availability").select("mentor_id").in("mentor_id", ids),
    client.from("mentor_bookings").select("mentor_id").in("mentor_id", ids).neq("status", "cancelled"),
  ]);
  if (profiles.error) throw profiles.error;
  for (const p of (profiles.data ?? []) as { id: string; is_approved: boolean }[]) {
    out.set(p.id, { approved: p.is_approved, availabilityRows: 0, bookings: 0 });
  }
  for (const a of (availability.data ?? []) as { mentor_id: string }[]) {
    const s = out.get(a.mentor_id);
    if (s) s.availabilityRows += 1;
  }
  for (const b of (bookings.data ?? []) as { mentor_id: string }[]) {
    const s = out.get(b.mentor_id);
    if (s) s.bookings += 1;
  }
  return out;
}
