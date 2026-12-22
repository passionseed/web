import { HOME_HERO } from "@/lib/content/home";
import { leadCta, type HomeLead } from "@/lib/content/home-lead";
import { pickHeroShot, type HomeWinner } from "@/lib/content/home-winners";
import { HomeHeroShot } from "./HomeHeroShot";
import { LeadButton } from "./LeadButton";
import { offerFacts } from "./offer";

/**
 * The first screen is a picture with one line, one button and the price.
 * Students scan, they don't read (Big, 2026-12-22), so the photo does the
 * explaining: someone like me, on stage with the thing they made.
 */
export function HomeHero({ lead, winners, now = new Date() }: { lead: HomeLead; winners: readonly HomeWinner[]; now?: Date }) {
  const shot = pickHeroShot(winners);

  return (
    <section className="home-hero" data-shot={Boolean(shot)}>
      {shot && <HomeHeroShot photo={shot.photo} focus={shot.focus} />}
      <div className="home-hero-copy home-wrap">
        <h1 className="home-hero-title">{HOME_HERO.title[1]}</h1>
        <LeadButton cta={leadCta(lead, "home", "hero")} location="home_hero" className="site-lead mt-4 w-full sm:w-auto lg:mt-7" />
        <p className="home-hero-facts">{offerFacts(lead, now).join(" · ")}</p>
      </div>
    </section>
  );
}
