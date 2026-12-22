import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Phrases } from "@/components/about/Phrases";
import { HOME_FIRST_DAY, HOME_HERO } from "@/lib/content/home";
import type { HomeLead } from "@/lib/content/home-lead";
import type { HomeWinner } from "@/lib/content/home-winners";
import { CertificatePile } from "./CertificatePile";

/** The winner whose cover reads best at phone size. Any other public one will do. */
const UNDER_THE_PILE = "lungsure";

/**
 * Right after the first screen, the two things that hold a student back:
 * "I've never done this", answered by a student who hadn't either, and the
 * habit of collecting certificates, as a pile to throw off.
 */
export function HomeCertificates({ lead, winners }: { lead: HomeLead; winners: readonly HomeWinner[] }) {
  const winner = winners.find((w) => w.image === UNDER_THE_PILE) ?? winners[0];

  return (
    <section className="home-turn home-wrap">
      <figure className="home-first-day">
        <blockquote>
          <Phrases text={HOME_FIRST_DAY.quote} />
        </blockquote>
        <figcaption>{HOME_FIRST_DAY.who}</figcaption>
        {lead.kind === "shift-high" && (
          <Link href={HOME_HERO.noProject.href} className="home-link mt-3">
            {HOME_HERO.noProject.text}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </figure>
      {winner && (
        <div className="home-turn-pile">
          <h2 className="home-turn-title">{HOME_HERO.title[0]}</h2>
          <CertificatePile winner={winner} />
        </div>
      )}
    </section>
  );
}
