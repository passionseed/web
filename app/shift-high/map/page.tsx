import type { Metadata } from "next";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SkyMap } from "@/components/shift/high/map/SkyMap";
import { SiteChrome } from "@/components/site/SiteChrome";
import { PACE } from "@/lib/content/shift-high";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { mapTeamOf } from "@/lib/shift-high/teams";
import { listGrants } from "@/lib/supabase/shift-high-skills";
import { teamForUser } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "แผนที่ SHIFT High | PassionSeed",
  description: "4 ดาว 12 สถานี รู้ว่ายานของทีมอยู่ตรงไหน แล้วไปต่อทางไหน",
  alternates: { canonical: "/shift-high/map" },
};

export const dynamic = "force-dynamic";

/** The two views of the one sky are these two pages; the control in the sky moves between them. */
const VIEWS = { journey: "/shift-high/map", skills: "/shift-high/skills" };

export default async function Page() {
  const viewer = await getShiftHighViewer();
  const db = viewer ? createServiceRoleClient() : null;
  // The ship is the team's (PS-343): it moves when a mentor approves the team's answer.
  const [team, grants] = db && viewer ? await Promise.all([teamForUser(db, viewer.userId), listGrants(db, viewer.userId)]) : [null, []];
  const mapTeam = mapTeamOf(team);
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighShell
        tab="map"
        title="แผนที่ SHIFT High"
        lead={PACE}
        showMentor={Boolean(viewer?.isMentor)}
        inSite
      >
        <SkyMap grants={grants} station={mapTeam?.station ?? null} team={mapTeam} signedIn={Boolean(viewer)} initialLayer="map" viewHref={VIEWS} />
      </ShiftHighShell>
    </SiteChrome>
  );
}
