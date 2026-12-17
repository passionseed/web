import { Phrases } from "@/components/about/Phrases";
import { RisoHeading } from "@/components/shift/ShiftRiso";
import { SiteSunrise } from "@/components/site/SiteSky";
import { HOME_LAST_CALL } from "@/lib/content/home";
import { leadCta, type HomeLead } from "@/lib/content/home-lead";
import { LeadButton } from "./LeadButton";
import { offerLines } from "./offer";

/** The last ask, for whatever leads right now. Also closes /about. */
export function HomeFinalCta({ lead, src = "home", now = new Date() }: { lead: HomeLead; src?: string; now?: Date }) {
  const offer = offerLines(lead, now);
  return (
    <section className="relative overflow-hidden pb-64 pt-16 text-center sm:pb-72 sm:pt-24">
      <SiteSunrise />
      <div className="relative mx-auto max-w-5xl px-5 sm:px-8">
        <RisoHeading align="center">
          <Phrases text={HOME_LAST_CALL[0]} />
          <br />
          <Phrases text={HOME_LAST_CALL[1]} />
        </RisoHeading>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed">
          <Phrases text={offer.name} />
          <br />
          {offer.facts.join(" · ")}
        </p>
        <div className="mt-7 flex justify-center">
          <LeadButton cta={leadCta(lead, src, "last_call")} location={`${src}_final`} className="site-lead w-full max-w-sm sm:w-auto" />
        </div>
      </div>
    </section>
  );
}
