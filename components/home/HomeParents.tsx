import { ArrowUpRight, Plus, ShieldCheck } from "lucide-react";

import { RFW } from "@/components/request-for-winners/facts";
import { HOME_PARENTS } from "@/lib/content/home";
import { costLine } from "./offer";

/** The three things a parent asks. Only the questions show, so a student scrolls past in a second. */
export function HomeParents() {
  const rows = [HOME_PARENTS.get, HOME_PARENTS.safe, { q: HOME_PARENTS.cost.q, a: costLine() }];
  return (
    <section className="home-section">
      <div className="home-wrap">
        <div className="site-card lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
          <h2 className="site-card-title">
            <ShieldCheck aria-hidden="true" />
            <span>{HOME_PARENTS.heading}</span>
          </h2>
          <div className="mt-4 lg:mt-0">
            <div className="home-answers">
              {rows.map((row) =>
                row.a ? (
                  <details key={row.q}>
                    <summary>
                      {row.q}
                      <Plus aria-hidden="true" />
                    </summary>
                    <p>{row.a}</p>
                  </details>
                ) : null,
              )}
            </div>
            <a href={RFW.lineUrl} target="_blank" rel="noopener noreferrer" className="home-link mt-2">
              {HOME_PARENTS.ask}
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
