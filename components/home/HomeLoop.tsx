import Link from "next/link";
import { ArrowRight, Repeat2 } from "lucide-react";

import { Phrases } from "@/components/about/Phrases";
import { HOME_LOOP } from "@/lib/content/home";
import { shiftHighHref } from "@/lib/content/home-lead";
import { LoopToy } from "./LoopToy";
import { MarginNote } from "./MarginNote";
import { meetingLine } from "./offer";

/** What SHIFT High does to a project, as something to press. */
export function HomeLoop() {
  const when = meetingLine();
  return (
    <section className="home-section">
      <div className="home-wrap">
        <div className="site-card lg:grid lg:grid-cols-[minmax(0,1fr)_460px] lg:items-center lg:gap-16">
          <div>
            <h2 className="site-card-title">
              <Repeat2 aria-hidden="true" />
              <span>
                <Phrases text={HOME_LOOP.heading} />
              </span>
            </h2>
            {when && <p className="home-soft mt-4 text-base leading-relaxed">{when}</p>}
            <Link href={shiftHighHref("home", "loop")} className="home-link mt-1">
              {HOME_LOOP.link}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="mt-4 hidden lg:block">
              <MarginNote>{HOME_LOOP.note}</MarginNote>
            </div>
          </div>
          <div className="mt-6 lg:mt-0">
            <LoopToy />
          </div>
        </div>
      </div>
    </section>
  );
}
