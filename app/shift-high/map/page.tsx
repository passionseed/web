import type { Metadata } from "next";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SkyMap } from "@/components/shift/high/map/SkyMap";
import { SiteChrome } from "@/components/site/SiteChrome";
import { PACE } from "@/lib/content/shift-high";
import { NO_TEAM_DATA, pageDb } from "@/lib/shift-high/pageDb";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { mapTeamOf } from "@/lib/shift-high/teams";
import { listGrants } from "@/lib/supabase/shift-high-skills";
import { publicTeamShips } from "@/lib/shift-high/teamShips";
import { coachTeamFor, listTeamShipRows, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";

export const metadata: Metadata = {
  title: "แผนที่ SHIFT High | PassionSeed",
  description: "4 ดาว 12 สถานี รู้ว่ายานของทีมอยู่ตรงไหน แล้วไปต่อทางไหน",
  alternates: { canonical: "/shift-high/map" },
};

export const dynamic = "force-dynamic";

/** The two views of the one sky are these two pages; the control in the sky moves between them. */
const VIEWS = { journey: "/shift-high/map", skills: "/shift-high/skills" };

export default async function Page({ searchParams }: { searchParams: Promise<{ station?: string }> }) {
  const asked = Number((await searchParams).station);
  const openStation = Number.isInteger(asked) && asked >= 1 && asked <= 12 ? asked : null;
  const viewer = await getShiftHighViewer();
  const db = viewer ? pageDb() : null;
  // The ship is the team's (PS-343): it moves when a mentor approves the team's answer.
  // Every team's ship is shown to signed-in readers only: team names are students' own words.
  const [team, grants, shipRows] =
    db && viewer
      ? await Promise.all([teamForUser(db, viewer.userId), listGrants(db, viewer.userId), listTeamShipRows(db)])
      : [null, [], []];
  const [shipSeed, coach] = team && db ? await Promise.all([teamShipSeed(db, team.id), coachTeamFor(db, team)]) : [0, null];
  const mapTeam = mapTeamOf(team, shipSeed);
  if (mapTeam) mapTeam.coach = coach;
  // Only id, name, station and rocket seed of the other teams reach the browser.
  const others = publicTeamShips(shipRows, team?.id ?? null);
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighShell
        tab="map"
        title="แผนที่ SHIFT High"
        lead={PACE}
        showMentor={Boolean(viewer?.isMentor)}
        inSite
      >
        <SkyMap grants={grants} station={mapTeam?.station ?? null} team={mapTeam} others={others} signedIn={Boolean(viewer)} initialLayer="map" viewHref={VIEWS} openStation={openStation} slot={viewer && !db ? <p>{NO_TEAM_DATA}</p> : undefined} />
      </ShiftHighShell>
    </SiteChrome>
  );
}
