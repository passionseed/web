import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { teamStyleFonts } from "@/components/hackathon/elemental/team-style/fonts";
import { HomeNotFound, HomeSignedOut } from "@/components/hackathon/elemental/home/HomeGate";
import { HomeView } from "@/components/hackathon/elemental/home/HomeView";
import { parseElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { demoLobby } from "@/components/hackathon/elemental/lobby/demo-lobby";
import { demoHome, demoNow, type DemoQuery } from "@/lib/hackathon/elemental/home-demo";
import { openingAt, type LobbyPayload } from "@/lib/hackathon/elemental/lobby";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hackathon home demo", robots: { index: false, follow: false } };

/** The hackathon home with made-up data, every phase and step (see lib/hackathon/elemental/home-demo.ts). Dev and previews only. */
export default async function HomeDemoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!demoPagesAllowed()) notFound();
  const raw = await searchParams;
  const q: DemoQuery = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return (
    <div className={`${trirong.variable} ${teamStyleFonts}`}>
      {q.state === "signedout" ? (
        <HomeSignedOut demo />
      ) : q.state === "notfound" ? (
        <HomeNotFound demo />
      ) : q.state === "elsewhere" ? (
        <HomeNotFound demo elsewhere={{ email: "mi•••@gmail.com", discordUsername: "miw_builds" }} />
      ) : (
        <HomeView data={demoHome(q)} now={demoNow(q)} lobby={demoRoom(demoNow(q))} discordOutcome={parseElementalDiscordOutcome(q.discord)} demo />
      )}
    </div>
  );
}

/** The side panel's made-up room. */
function demoRoom(now: Date): LobbyPayload {
  return { state: "waiting", ...demoLobby(), openingAt: openingAt().toISOString(), now: now.toISOString() };
}
