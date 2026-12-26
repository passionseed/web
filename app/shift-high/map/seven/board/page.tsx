import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { highAnuphan } from "@/components/shift/high/fonts";
import { StopBoard } from "@/components/shift/high/stops/StopBoard";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { readView } from "@/lib/shift-high/stopView";

export const metadata: Metadata = {
  title: "บอร์ดของทีม (ตัวอย่าง) | PassionSeed",
  robots: { index: false, follow: false },
};

// The gate reads the server's environment, so it must be asked on every request, not at build time.
export const dynamic = "force-dynamic";

/**
 * Where the 7-stop panel's button leads: a picture of the made-up team's board at one stop's area.
 * It is not the real whiteboard and reads no session and no database. Previews and local dev only.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!demoPagesAllowed()) notFound();
  const view = readView(await searchParams);
  const stop = view.stop ?? view.station;
  return (
    <div className={highAnuphan.variable}>
      {/* Placing the canvas keeps what was typed; another stop or state starts over. */}
      <StopBoard key={`${stop}-${view.work}`} stop={stop} view={view} />
    </div>
  );
}
