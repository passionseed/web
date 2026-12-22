import { notFound } from "next/navigation";

import { StopLesson } from "@/components/shift/high/loop/StopLesson";
import { STOPS } from "@/lib/content/shift-high/stops";

export default async function Page({ params }: { params: Promise<{ n: string }> }) {
  const n = Number((await params).n);
  if (!STOPS.some((stop) => stop.n === n)) notFound();
  return <StopLesson n={n} />;
}
