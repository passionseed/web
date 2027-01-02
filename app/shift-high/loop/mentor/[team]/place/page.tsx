import { notFound } from "next/navigation";

import { PlaceCheck } from "@/components/shift/high/loop/PlaceCheck";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

export default async function Page({ params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  if (!SAMPLE_TEAMS.some((item) => item.id === team && item.place)) notFound();
  return <PlaceCheck id={team} />;
}
