import type { Metadata } from "next";
import Link from "next/link";

import { PrivacyPicker } from "@/components/shift/high/map/PrivacyPicker";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SkyMap } from "@/components/shift/high/map/SkyMap";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { mapTeamOf } from "@/lib/shift-high/teams";
import { getTreeVisibility, listGrants } from "@/lib/supabase/shift-high-skills";
import { teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "สกิลของฉัน | SHIFT High",
  description: "สกิลที่คนทำสตาร์ทอัปต้องฝึก เมนเทอร์ให้เลเวลเมื่อเห็นหลักฐาน",
  alternates: { canonical: "/shift-high/skills" },
};

export const dynamic = "force-dynamic";

/** The two views of the one sky are these two pages; the control in the sky moves between them. */
const VIEWS = { journey: "/shift-high/map", skills: "/shift-high/skills" };

export default async function Page() {
  const viewer = await getShiftHighViewer();
  const db = viewer ? createServiceRoleClient() : null;
  const [grants, team, visibility] =
    db && viewer
      ? await Promise.all([listGrants(db, viewer.userId), teamForUser(db, viewer.userId), getTreeVisibility(db, viewer.userId)])
      : [[], null, null];
  const mapTeam = mapTeamOf(team, team && db ? await teamShipSeed(db, team.id) : 0);
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighShell
        tab="skills"
        title="สกิลของฉัน"
        lead="ทำภารกิจบนแผนที่ แล้วเมนเทอร์จะให้เลเวลเมื่อเห็นหลักฐาน แต่ละสกิลลึกไม่เท่ากัน"
        showMentor={Boolean(viewer?.isMentor)}
        inSite
      >
        <SkyMap
          grants={grants}
          station={mapTeam?.station ?? null}
          team={mapTeam}
          signedIn={Boolean(viewer)}
          initialLayer="skills"
          viewHref={VIEWS}
          slot={
            viewer && visibility ? (
              <PrivacyPicker userId={viewer.userId} initial={visibility} />
            ) : (
              <p>
                <Link href="/login?next=/shift-high/skills">ล็อกอิน</Link> เพื่อดูเลเวลของตัวเอง
              </p>
            )
          }
        />
      </ShiftHighShell>
    </SiteChrome>
  );
}
