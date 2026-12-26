import { TeamBoard } from "@/components/shift/high/loop/TeamBoard";
import { STOPS } from "@/lib/content/shift-high/stops";

export default async function Page({ searchParams }: { searchParams: Promise<{ stop?: string; sheet?: string }> }) {
  const { stop, sheet } = await searchParams;
  return <TeamBoard asked={STOPS.find((one) => String(one.n) === stop)?.n ?? null} sheet={sheet === "1"} />;
}
