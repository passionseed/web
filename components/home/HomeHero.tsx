import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Phrases } from "@/components/about/Phrases";
import { Wordmark } from "@/components/brand/Wordmark";
import { HOME_HERO } from "@/lib/content/home";
import { leadCta, type HomeLead } from "@/lib/content/home-lead";
import { pickHeroShot, winnerHref, type HomeWinner } from "@/lib/content/home-winners";
import { HomeHeroShot } from "./HomeHeroShot";
import { LeadButton } from "./LeadButton";
import { offerLines } from "./offer";

/**
 * The first screen, in the order a student reads it: people like me, holding
 * something they made; the invitation; who is asking; one button. The price
 * comes after the button and the certificates come after the scroll
 * (HomeCertificates), so the first thing anyone sees is what they could make.
 */
export function HomeHero({ lead, winners, now = new Date() }: { lead: HomeLead; winners: readonly HomeWinner[]; now?: Date }) {
  const offer = offerLines(lead, now);
  const shot = pickHeroShot(winners);

  return (
    <section className="home-hero" data-shot={Boolean(shot)}>
      {shot && <HomeHeroShot photo={shot.photo} />}
      <div className="home-hero-copy home-wrap">
        <h1 className="home-hero-title">{HOME_HERO.title[1]}</h1>
        <p className="home-hero-lede">
          <Wordmark className="text-[1.08em]" /> <Phrases text={HOME_HERO.lede} />
        </p>
        <LeadButton cta={leadCta(lead, "home", "hero")} location="home_hero" className="site-lead mt-5 w-full sm:w-auto" />
        <p className="home-hero-facts">
          <b>
            <Phrases text={offer.name} />
          </b>
          <br />
          {offer.facts.join(" · ")}
        </p>
        {shot && (
          <Link href={winnerHref(shot.winner)} className="home-hero-credit">
            <span>
              <b>{shot.winner.project}</b> <Phrases text={`ทีม${shot.winner.team}`} />
              <br />
              <Phrases text={shot.winner.what} />
            </span>
            <ArrowRight aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}
