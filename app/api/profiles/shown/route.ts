import { profileFacts } from "@/lib/profile/profileFacts";
import { NextResponse } from "next/server";

import {
  shownUsername,
  visibleUsername,
} from "@/lib/profile/shownUsername";
import {
  MAX_SHOWN_PROFILE_IDS,
  type ShownProfile,
} from "@/lib/profile/fetchShownProfiles";
import { requireUser, safeServerError } from "@/lib/security/route-guards";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * POST { ids } -> { profiles }: names other people may see, for the screens
 * that load their data in the browser. Any signed-in account may look up a
 * name. POST because the id list can be too long for a URL.
 */
export async function POST(request: Request) {
  const guard = await requireUser();
  if (!guard.ok) return guard.response;
  const { supabase, userId } = guard.value;

  const body = await request.json().catch(() => null);
  const ids: unknown = body?.ids;
  if (
    !Array.isArray(ids) ||
    ids.length > MAX_SHOWN_PROFILE_IDS ||
    !ids.every((id) => typeof id === "string" && UUID.test(id))
  ) {
    return NextResponse.json({ error: "Invalid ids" }, { status: 400 });
  }
  if (ids.length === 0) return NextResponse.json({ profiles: [] });

  const { data: me } = await supabase.auth.getUser();
  // A guest may look up their own name only, as in the database's own rule.
  const allowed = me.user?.is_anonymous ? ids.filter((id) => id === userId) : ids;
  const { data, error } = await profileFacts(allowed);
  if (error) return safeServerError("Could not load profiles", error);

  const profiles: ShownProfile[] = data.map((row) => ({
    id: row.id,
    username: visibleUsername(row, userId),
    shown_username: shownUsername(row, { viewerId: userId }),
    full_name: row.full_name ?? null,
    avatar_url: row.avatar_url ?? null,
  }));
  return NextResponse.json({ profiles });
}
