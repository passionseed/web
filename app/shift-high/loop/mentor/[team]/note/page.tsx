import { notFound } from "next/navigation";

import { NoteForm } from "@/components/shift/high/loop/NoteForm";
import { SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

export default async function Page({ params }: { params: Promise<{ team: string }> }) {
  const { team } = await params;
  if (!SAMPLE_TEAMS.some((item) => item.id === team)) notFound();
  return <NoteForm id={team} />;
}
