import { notFound } from "next/navigation";

import { TeamBrief } from "@/components/shift/high/loop/TeamBrief";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

export default async function Page({ params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  if (!SAMPLE_TEAMS.some((item) => item.id === team)) notFound();
  return <TeamBrief id={team} />;
}
