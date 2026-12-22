import { HOME_HERO } from "@/lib/content/home";
import { leadCta, type HomeLead } from "@/lib/content/home-lead";
import { HomeFilm } from "./HomeFilm";
import { LeadButton } from "./LeadButton";
import { offerFacts } from "./offer";

/**
 * The first screen: Demo Day on film, then one line, one button and the price.
 * Students scan, they don't read (Big, 2026-12-22), so the pictures do the
 * explaining.
 */
export function HomeHero({ lead, now = new Date() }: { lead: HomeLead; now?: Date }) {
  return (
    <section className="home-hero">
      <HomeFilm />
      <div className="home-hero-copy home-wrap">
        <h1 className="home-hero-title">{HOME_HERO.title[1]}</h1>
        <div className="home-hero-ask">
          <LeadButton cta={leadCta(lead, "home", "hero")} location="home_hero" className="site-lead w-full sm:w-auto" />
          <p className="home-hero-facts">{offerFacts(lead, now).join(" · ")}</p>
        </div>
      </div>
    </section>
  );
}
