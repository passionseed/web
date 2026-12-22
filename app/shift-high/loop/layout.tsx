import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { LoopProvider } from "@/components/shift/high/loop/LoopProvider";
import { LoopShell } from "@/components/shift/high/loop/LoopShell";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const metadata: Metadata = {
  title: "SHIFT High loop (ตัวอย่าง) | PassionSeed",
  robots: { index: false, follow: false },
};

// The gate reads the server's environment, so it must be asked on every request, not at build time.
export const dynamic = "force-dynamic";

/**
 * The SHIFT High loop with made-up teams (PS-343, Big 22 Dec): the team's page, send, book, the
 * mentors' queue, the one-page brief and the note. Local dev and pull request previews only, 404 on
 * production and staging. No session, no database: what you do stays in your own browser tab.
 */
export default function Layout({ children }: { children: ReactNode }) {
  if (!demoPagesAllowed()) notFound();
  return (
    <LoopProvider>
      <LoopShell>{children}</LoopShell>
    </LoopProvider>
  );
}
