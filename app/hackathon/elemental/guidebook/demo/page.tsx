import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { GuidebookNotFound, GuidebookSignedOut } from "@/components/hackathon/elemental/guidebook/GuidebookGate";
import { GuidebookView } from "@/components/hackathon/elemental/guidebook/GuidebookView";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guidebook demo", robots: { index: false, follow: false } };

/**
 * The guidebook without signing in, for dev and previews only. The Discord
 * button points at a placeholder, never the real invite.
 * ?state=signedout | notfound
 */
export default async function GuidebookDemoPage({ searchParams }: { searchParams: Promise<{ state?: string }> }) {
  if (!demoPagesAllowed()) notFound();
  const { state } = await searchParams;
  const body =
    state === "signedout" ? (
      <GuidebookSignedOut demo />
    ) : state === "notfound" ? (
      <GuidebookNotFound demo />
    ) : (
      <GuidebookView demo discordUrl="https://discord.com/" />
    );
  return <div className={trirong.variable}>{body}</div>;
}
