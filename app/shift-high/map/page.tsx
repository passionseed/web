import type { Metadata } from "next";

import { ShiftHighMap } from "@/components/shift/high/map/ShiftHighMap";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { getStation } from "@/lib/supabase/shift-high-skills";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "แผนที่ SHIFT High | PassionSeed",
  description: "4 ดาว 12 สถานี รู้ว่ายานของทีมอยู่ตรงไหน แล้วไปต่อทางไหน",
  alternates: { canonical: "/shift-high/map" },
};

export const dynamic = "force-dynamic";

export default async function Page() {
  const viewer = await getShiftHighViewer();
  const station = viewer ? await getStation(createServiceRoleClient(), viewer.userId) : null;
  return (
    <ShiftHighShell
      tab="map"
      title="แผนที่ SHIFT High"
      lead="ไม่ต้องผ่านครบทุกสถานี แต่ต้องรู้ว่ายานของทีมอยู่ตรงไหน แล้วไปต่อทางไหน"
      showMentor={Boolean(viewer?.isMentor)}
    >
      <ShiftHighMap myStation={station} signedIn={Boolean(viewer)} />
    </ShiftHighShell>
  );
}
