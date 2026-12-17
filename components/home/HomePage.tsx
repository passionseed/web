import "./home.css";

import { INK } from "@/components/shift/ShiftRiso";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import { leadCta, type HomeLead } from "@/lib/content/home-lead";
import type { HomeGallery as Gallery } from "@/lib/content/home-winners";
import { HomeFinalCta } from "./HomeFinalCta";
import { HomeGallery } from "./HomeGallery";
import { HomeHero } from "./HomeHero";
import { HomeLoop } from "./HomeLoop";
import { HomeParents } from "./HomeParents";
import { HomeVoices } from "./HomeVoices";
import { iannnnnCow } from "./notesFont";

/**
 * Public home page, in /about's look and built to be played with. The hero,
 * nav button and last call follow the lead (lib/content/home-lead.ts).
 *
 * Kept fast on purpose: nothing here blurs, blends or animates while the page
 * scrolls. Motion only answers a tap.
 */
export function HomePage({ gallery, lead }: { gallery: Gallery; lead: HomeLead }) {
  return (
    <div
      className={`${iannnnnCow.variable} site-shell home-page home-handwritten-notes relative min-h-screen font-bai-jamjuree antialiased`}
      style={{ color: INK.paper }}
    >
      <SiteNav cta={leadCta(lead, "home", "nav")} />
      <main>
        <HomeHero lead={lead} winners={gallery.winners} />
        <HomeGallery gallery={gallery} />
        <HomeLoop />
        <HomeVoices />
        <HomeParents />
      </main>
      <HomeFinalCta lead={lead} />
      <SiteFooter />
    </div>
  );
}
