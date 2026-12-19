import type { Metadata } from "next";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SkyMap } from "@/components/shift/high/map/SkyMap";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { getStation, listGrants } from "@/lib/supabase/shift-high-skills";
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
  const [station, grants] = db && viewer ? await Promise.all([getStation(db, viewer.userId), listGrants(db, viewer.userId)]) : [null, []];
  return (
    <SiteChrome src="shift-high" underNav>
      <ShiftHighShell
        tab="map"
        title="แผนที่ SHIFT High"
        lead="ไม่ต้องผ่านครบทุกสถานี แต่ต้องรู้ว่ายานของทีมอยู่ตรงไหน แล้วไปต่อทางไหน"
        showMentor={Boolean(viewer?.isMentor)}
        inSite
      >
        <SkyMap grants={grants} station={station} signedIn={Boolean(viewer)} initialLayer="map" viewHref={VIEWS} />
      </ShiftHighShell>
    </SiteChrome>
  );
}
