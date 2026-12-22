import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { highAnuphan } from "@/components/shift/high/fonts";
import s from "@/components/shift/high/map/map.module.css";
import { StopsMap } from "@/components/shift/high/stops/StopsMap";
import { SiteChrome } from "@/components/site/SiteChrome";
import { STOPS_COPY } from "@/lib/content/shift-high/stops";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";

export const metadata: Metadata = {
  title: "7 สถานี (ตัวอย่าง) | PassionSeed",
  robots: { index: false, follow: false },
};

// The gate reads the server's environment, so it must be asked on every request, not at build time.
export const dynamic = "force-dynamic";

/**
 * The proposed 7-stop map with one made-up team (Big, 22 Dec: "go 7, show me the preview first").
 * Local dev and pull request previews only; 404 on production and staging. It reads no session and
 * no database, so it can never show or change a real team.
 * ?team=green shows the same team later on, once someone came back by themselves.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ team?: string | string[] }> }) {
  if (!demoPagesAllowed()) notFound();
  const green = (await searchParams).team === "green";
  return (
    <SiteChrome src="shift-high" underNav>
      <main className={`${s.page} ${highAnuphan.variable}`}>
        <div className={s.stars} aria-hidden="true" />
        <div className={s.light} aria-hidden="true" />
        <div className={s.grain} aria-hidden="true" />
        <div className={s.wrap} style={{ paddingTop: "calc(var(--site-nav-h) + 12px)" }}>
          <h1 className={s.title}>{STOPS_COPY.title}</h1>
          <p className={s.lead}>{STOPS_COPY.lead}</p>
          <StopsMap key={green ? "green" : "start"} station={green ? 7 : 3} green={green} />
        </div>
      </main>
    </SiteChrome>
  );
}
