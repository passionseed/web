import { createClient } from "@/utils/supabase/server";

export async function getPathBySeedId(seedId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("paths")
    .select("*")
    .eq("seed_id", seedId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function upsertMapEnrollmentForSeed(userId: string, mapId: string) {
  const supabase = await createClient();

  const { error } = await supabase.from("user_map_enrollments").upsert(
    {
      user_id: userId,
      map_id: mapId,
      status: "active",
      enrolled_at: new Date().toISOString(),
    },
    { onConflict: "user_id,map_id", ignoreDuplicates: false }
  );

  if (error) {
    throw new Error(error.message);
  }
}

export async function createOrResumePathEnrollment(params: {
  userId: string;
  pathId: string;
  whyJoined?: string | null;
}) {
  const supabase = await createClient();
  const { userId, pathId, whyJoined } = params;

  const { data: existing, error: existingError } = await supabase
    .from("path_enrollments")
    .select("*")
    .eq("user_id", userId)
    .eq("path_id", pathId)
    .maybeSingle();

  if (existingError) {
    throw new Error(existingError.message);
  }

  if (existing) {
    const { data: updated, error: updateError } = await supabase
      .from("path_enrollments")
      .update({
        why_joined: existing.why_joined || whyJoined || null,
        status: existing.status === "explored" ? "explored" : "active",
        completed_at: existing.status === "explored" ? existing.completed_at : null,
      })
      .eq("id", existing.id)
      .select("*")
      .single();

    if (updateError) {
      throw new Error(updateError.message);
    }

    return updated;
  }

  const { data, error } = await supabase
    .from("path_enrollments")
    .insert({
      user_id: userId,
      path_id: pathId,
      why_joined: whyJoined || null,
      current_day: 1,
      status: "active",
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

