import "./home.css";

import { SiteChrome } from "@/components/site/SiteChrome";
import type { HomeLead } from "@/lib/content/home-lead";
import type { HomeGallery as Gallery } from "@/lib/content/home-winners";
import { HomeCertificates } from "./HomeCertificates";
import { HomeFinalCta } from "./HomeFinalCta";
import { HomeGallery } from "./HomeGallery";
import { HomeHero } from "./HomeHero";
import { HomeLoop } from "./HomeLoop";
import { HomeParents } from "./HomeParents";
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
    <SiteChrome src="home" lead={lead} underNav stars className={`${iannnnnCow.variable} home-page`}>
      <main>
        <HomeHero lead={lead} winners={gallery.winners} />
        <HomeCertificates lead={lead} winners={gallery.winners} />
        <HomeGallery gallery={gallery} />
        <HomeLoop />
        <HomeParents />
      </main>
      <HomeFinalCta lead={lead} />
    </SiteChrome>
  );
}
