import { notFound } from "next/navigation";

import { MentorBrief } from "@/components/shift/high/voyage/MentorBrief";
import { SAMPLE_VOYAGES } from "@/lib/shift-high/voyageSample";

export default async function Page({ params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  if (!SAMPLE_VOYAGES.some((item) => item.id === team)) notFound();
  return <MentorBrief id={team} />;
}
