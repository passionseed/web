import { NextResponse } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { requireUser, safeServerError } from "@/lib/security/route-guards";
import { loginAccounts } from "@/lib/supabase/profile-contacts";
import { createAdminClient } from "@/utils/supabase/admin";

const refuse = (message: string, status: number) =>
  NextResponse.json({ success: false, message }, { status });

/** Plenty for filling a map's team. */
const TRIES_PER_HOUR = 20;

/** The account that signs in with this email. */
async function accountByLoginEmail(email: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("profiles").select("id").eq("email", email).limit(5);
  if (error) throw new Error(`Could not look up the account: ${error.message}`);
  const accounts = await loginAccounts((data ?? []).map((row) => row.id as string));
  return [...accounts].find(([, account]) => account.email?.toLowerCase() === email)?.[0] ?? null;
}

/** POST { email }: lets someone edit this map. For the map's creator and instructors. */
export async function POST(request: Request, { params }: { params: Promise<{ mapId: string }> }) {
  const guard = await requireUser();
  if (!guard.ok) return refuse("You must be logged in", 401);
  const { supabase, userId } = guard.value;
  const { mapId } = await params;

  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";
  if (!email) return refuse("Please enter an email address", 400);

  const { data: map } = await supabase.from("learning_maps").select("creator_id").eq("id", mapId).maybeSingle();
  if (!map) return refuse("Map not found", 404);

  if (map.creator_id !== userId) {
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "instructor")
      .limit(1);
    if (!roles?.length) return refuse("You don't have permission to add editors to this map", 403);
  }

  const limit = await checkRateLimit(`map-editors:${userId}`, TRIES_PER_HOUR);
  if (!limit.allowed) return refuse("Too many tries. Please wait an hour and try again", 429);

  const personId = await accountByLoginEmail(email);
  if (!personId) return refuse(`No user found with email: ${email}`, 404);
  if (personId === map.creator_id) return refuse("The map creator already has full access", 409);

  // As the person asking, so the table's own rules still decide.
  const { error } = await supabase
    .from("map_editors")
    .insert({ map_id: mapId, user_id: personId, granted_by: userId });
  if (error?.code === "23505") return refuse("This user is already an editor", 409);
  if (error) return safeServerError("Failed to add editor", error);

  return NextResponse.json({ success: true, message: `Successfully added ${email} as an editor` });
}
