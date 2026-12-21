import Link from "next/link";
import { Wordmark } from "@/components/brand/Wordmark";
import { Phrases } from "@/components/about/Phrases";
import { HOME_HERO } from "@/lib/content/home";
import { leadCta, type HomeLead } from "@/lib/content/home-lead";
import type { HomeWinner } from "@/lib/content/home-winners";
import { CertificatePile } from "./CertificatePile";
import { LeadButton } from "./LeadButton";
import { offerLines } from "./offer";

/** The winner whose cover reads best at phone size. Any other public one will do. */
const UNDER_THE_PILE = "lungsure";

/**
 * The first screen: what we say, what to do now, and the argument as
 * something to play with. On phones the pile sits between the two.
 */
export function HomeHero({ lead, winners, now = new Date() }: { lead: HomeLead; winners: readonly HomeWinner[]; now?: Date }) {
  const offer = offerLines(lead, now);
  const winner = winners.find((w) => w.image === UNDER_THE_PILE) ?? winners[0];

  return (
    <section className="home-hero relative overflow-hidden">
      <div className="home-hero-grid relative mx-auto max-w-[1080px] px-5">
        <h1 className="home-hero-title text-[clamp(34px,9.4vw,40px)] font-semibold leading-[1.3] lg:text-[60px]">
          {HOME_HERO.title[0]}
          <br />
          {HOME_HERO.title[1]}
        </h1>
        {winner && (
          <div className="home-hero-pile">
            <CertificatePile winner={winner} />
          </div>
        )}
        <div className="home-hero-offer">
          <p className="max-w-md text-base leading-relaxed text-white/90 lg:text-lg">
            <Wordmark className="text-[1.08em]" /> <Phrases text={HOME_HERO.lede} />
          </p>
          <p className="mt-4 text-[17px] font-semibold leading-snug lg:text-xl">
            <Phrases text={offer.name} />
          </p>
          <p className="mt-1 text-base text-white/90">
            {offer.facts.join(" · ")}
          </p>
          <LeadButton cta={leadCta(lead, "home", "hero")} location="home_hero" className="site-lead mt-5 w-full sm:w-auto" />
          {lead.kind === "shift-high" && (
            <p className="mt-2">
              <Link href={HOME_HERO.noProject.href} className="home-link">
                {HOME_HERO.noProject.text}
              </Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
