import { MapPin } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { outline, primaryClass } from "@/components/hackathon/elemental/research/ui";
import { DEMO_DAY, DEMO_DAY_INFO_TH } from "@/lib/hackathon/elemental/demo-day-rsvp";

import { COPY } from "./copy";

/** The day's facts, shown before anything is asked (Angpao, 2026-12-09). */
export function InfoCard() {
  return (
    <section className="space-y-3 rounded-2xl bg-white/60 p-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}22` }}>
      <ul className="space-y-2 text-[15px] leading-relaxed">
        {DEMO_DAY_INFO_TH.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <a href={DEMO_DAY.mapUrl} target="_blank" rel="noopener noreferrer" className={primaryClass} style={outline}>
        <MapPin className="h-4 w-4" aria-hidden /> {COPY.mapButton}
      </a>
    </section>
  );
}
