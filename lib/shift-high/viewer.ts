import "server-only";

import { cache } from "react";

import { isMentorRole } from "@/lib/shift-high/progress";
import { createClient } from "@/utils/supabase/server";

export type ShiftHighViewer = { userId: string; isMentor: boolean };

/** Who is looking: null when signed out. Mentors are admin, instructor, TA or team. */
export const getShiftHighViewer = cache(async (): Promise<ShiftHighViewer | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const isMentor = (roles ?? []).some((r: { role: string }) => isMentorRole(r.role));
  return { userId: user.id, isMentor };
});
