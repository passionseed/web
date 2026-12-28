import { ArrowRight } from "lucide-react";

import { IntentLink } from "@/components/site/IntentLink";
import { HOME_HERO } from "@/lib/content/home";
import type { HomeLead } from "@/lib/content/home-lead";
import type { HomeWinner } from "@/lib/content/home-winners";
import { CertificatePile } from "./CertificatePile";

/** The winner whose cover reads best at phone size. Any other public one will do. */
const UNDER_THE_PILE = "lungsure";

/** The habit we argue against, as a pile to throw off, then the way in for a student with no project yet. */
export function HomeCertificates({ lead, winners }: { lead: HomeLead; winners: readonly HomeWinner[] }) {
  const winner = winners.find((w) => w.image === UNDER_THE_PILE) ?? winners[0];
  if (!winner) return null;

  return (
    <section className="home-turn home-wrap">
      <h2 className="home-turn-title">{HOME_HERO.title[0]}</h2>
      <CertificatePile winner={winner} />
      {lead.kind === "shift-high" && (
        <IntentLink href={HOME_HERO.noProject.href} className="home-link">
          {HOME_HERO.noProject.text}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </IntentLink>
      )}
    </section>
  );
}
