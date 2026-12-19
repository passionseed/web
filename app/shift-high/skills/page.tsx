import type { Metadata } from "next";
import Link from "next/link";

import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { SkillTree } from "@/components/shift/high/map/SkillTree";
import { getShiftHighViewer } from "@/lib/shift-high/viewer";
import { listGrants } from "@/lib/supabase/shift-high-skills";
import { createServiceRoleClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "สกิลของฉัน | SHIFT High",
  description: "สกิลที่คนทำสตาร์ทอัปต้องฝึก เมนเทอร์ให้เลเวลเมื่อเห็นหลักฐาน",
  alternates: { canonical: "/shift-high/skills" },
};

export const dynamic = "force-dynamic";

export default async function Page() {
  const viewer = await getShiftHighViewer();
  const grants = viewer ? await listGrants(createServiceRoleClient(), viewer.userId) : [];
  return (
    <ShiftHighShell
      tab="skills"
      title="สกิลของฉัน"
      lead="ทำภารกิจบนแผนที่ แล้วเมนเทอร์จะให้เลเวลเมื่อเห็นหลักฐาน แต่ละสกิลลึกไม่เท่ากัน"
      showMentor={Boolean(viewer?.isMentor)}
    >
      {!viewer && (
        <p>
          <Link href="/login?next=/shift-high/skills">ล็อกอิน</Link> เพื่อดูเลเวลของตัวเอง
        </p>
      )}
      <SkillTree grants={grants} />
    </ShiftHighShell>
  );
}
