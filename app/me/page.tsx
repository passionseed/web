import { redirect } from "next/navigation";

import { MeView } from "@/components/me/MeView";
import type { MyPathSummary } from "@/components/my-path/MyPathSummaryCard";
import { loadMeFacts } from "@/lib/me/load";
import { meView } from "@/lib/me/programs";
import { loadPersistedMyPathResult, type MyPathReadClient } from "@/lib/my-path/server-read";
import { buildMyPathSummary } from "@/lib/my-path/summary";
import { loadFeaturedRadars } from "@/lib/radar/featured";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

/** The plan saved from /plan, or null when there is none (or it can't be read). */
async function savedPlanSummary(client: MyPathReadClient): Promise<MyPathSummary | null> {
  try {
    const draft = (await loadPersistedMyPathResult(client)).state?.draft;
    return draft?.answers && draft.possibilities ? buildMyPathSummary(draft) : null;
  } catch (error) {
    console.error("[me] saved plan unavailable", error instanceof Error ? error.message : "");
    return null;
  }
}

/**
 * /me, where people land after signing in: the program they're in and what to press next
 * (lib/me/programs.ts), what they keep from finished ones, and a plan saved from /plan.
 * Every case with made-up data: /me/demo.
 */
export default async function PortalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [facts, radars, plan] = await Promise.all([
    loadMeFacts(user, supabase),
    loadFeaturedRadars(),
    savedPlanSummary(supabase as unknown as MyPathReadClient),
  ]);

  return <MeView view={meView(facts, new Date())} plan={plan} radars={radars} email={user.email ?? null} />;
}
