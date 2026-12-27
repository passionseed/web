import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { VoyageProvider } from "@/components/shift/high/voyage/VoyageProvider";
import { VoyageShell } from "@/components/shift/high/voyage/VoyageShell";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const metadata: Metadata = {
  title: "SHIFT High voyage (ตัวอย่าง) | PassionSeed",
  robots: { index: false, follow: false },
};

// The gate reads the server's environment, so it must be asked on every request, not at build time.
export const dynamic = "force-dynamic";

/**
 * SHIFT High as a voyage, with made-up teams (Big, 27 Dec 2026). Local dev and pull request previews only,
 * 404 on production and staging. No session, no database: what you do stays in your own browser tab.
 */
export default function Layout({ children }: { children: ReactNode }) {
  if (!demoPagesAllowed()) notFound();
  return (
    <VoyageProvider>
      <VoyageShell>{children}</VoyageShell>
    </VoyageProvider>
  );
}
