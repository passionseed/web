import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { GuidebookView } from "@/components/hackathon/elemental/guidebook/GuidebookView";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guidebook demo", robots: { index: false, follow: false } };

/**
 * The guidebook as a paid participant sees it, for dev and previews only. The
 * Discord button points at a placeholder, never the real invite.
 * ?state=public shows it as everyone else does, without the Discord button.
 */
export default async function GuidebookDemoPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { state } = await searchParams;
  return (
    <div className={trirong.variable}>
      <GuidebookView demo discordUrl={state === "public" ? null : "https://discord.com/"} />
    </div>
  );
}
