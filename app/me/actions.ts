"use server";

import { revalidatePath } from "next/cache";

import { bangkokToday } from "@/lib/content/shift-cohort";
import { isGrade, TCAS_YEAR_KEY, tcasYearFor } from "@/lib/tcas/year";
import { createClient } from "@/utils/supabase/server";

/** Saves the grade someone tapped, as their TCAS year, in their own account. From /me and onboarding. */
export async function saveGrade(grade: unknown): Promise<{ ok: boolean }> {
  if (!isGrade(grade)) return { ok: false };
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false };
    const { error } = await supabase.auth.updateUser({ data: { [TCAS_YEAR_KEY]: tcasYearFor(grade, bangkokToday()) } });
    if (error) throw error;
  } catch (error) {
    console.error("[me] grade not saved", (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown"));
    return { ok: false };
  }
  revalidatePath("/me");
  return { ok: true };
}
