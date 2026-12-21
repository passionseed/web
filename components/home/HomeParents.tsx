import Link from "next/link";
import { ArrowRight, ArrowUpRight, ShieldCheck } from "lucide-react";

import { RFW } from "@/components/request-for-winners/facts";
import { HOME_PARENTS } from "@/lib/content/home";
import { costLine } from "./offer";

/** The three things a parent asks, answered in a line each, then a person to ask. */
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
            <dl className="home-answers">
              {rows.map((row) =>
                row.a ? (
                  <div key={row.q}>
                    <dt>{row.q}</dt>
                    <dd>{row.a}</dd>
                  </div>
                ) : null,
              )}
            </dl>
            <p className="mt-2 flex flex-wrap gap-x-8">
              <a href={RFW.lineUrl} target="_blank" rel="noopener noreferrer" className="home-link">
                {HOME_PARENTS.ask}
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link href="/about" className="home-link">
                {HOME_PARENTS.about}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
