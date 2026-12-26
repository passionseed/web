import "@/components/shift/round/shiftRound.css";
import "@/components/home/home.css";
import "./about.css";

import { HomeFinalCta } from "@/components/home/HomeFinalCta";
import { iannnnnCow } from "@/components/home/notesFont";
import { SiteChrome } from "@/components/site/SiteChrome";
import type { HomeLead } from "@/lib/content/home-lead";
import { AboutBeliefs, AboutEnglish, AboutHero, AboutMachine, AboutTrailSection } from "./AboutSections";

/**
 * /about on the site's night, built to be played with: the team, the
 * portfolio machine, three belief toys and our own trail with its turn.
 */
export function AboutPage({ lead }: { lead: HomeLead }) {
  return (
    <SiteChrome src="about" lead={lead} underNav stars className={`${iannnnnCow.variable} about-page home-handwritten-notes`}>
      <AboutHero />
      <main className="relative site-wrap">
        <AboutMachine />
        <AboutBeliefs />
        <AboutTrailSection />
        <AboutEnglish />
      </main>
      <HomeFinalCta lead={lead} src="about" />
    </SiteChrome>
  );
}
