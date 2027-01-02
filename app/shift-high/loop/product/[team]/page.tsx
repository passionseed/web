import { notFound } from "next/navigation";

import { Back } from "@/components/shift/high/loop/LoopShell";
import { ProductShot } from "@/components/shift/high/loop/ProductShot";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

/** Where a made-up team's product link goes: its one screen, larger. Nothing on it works. DRAFT. */
export default async function Page({ params }: { params: Promise<{ team: string }> }) {
  const { team: id } = await params;
  const team = SAMPLE_TEAMS.find((item) => item.id === id);
  if (!team?.product) notFound();
  return (
    <>
      <Back href={LOOP_ROUTES.brief(team.id)}>{team.name}</Back>
      <p>ผลงานสมมติ มีหน้าเดียว ปุ่มกดไม่ได้</p>
      <ProductShot product={team.product} large />
    </>
  );
}
