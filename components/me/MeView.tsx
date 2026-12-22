import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { MyPathSummaryCard, type MyPathSummary } from "@/components/my-path/MyPathSummaryCard";
import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { highAnuphan } from "@/components/shift/high/fonts";
import { SiteChrome } from "@/components/site/SiteChrome";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import type { MeCard, MeLink, MeView as View } from "@/lib/me/programs";
import type { FeaturedRadar } from "@/lib/radar/featured";
import { rocketColors } from "@/lib/shift-high/rocket";

import { FeaturedRadars } from "./FeaturedRadars";
import s from "./me.module.css";

/**
 * /me: the program you're in and the one thing to press, then what else you have (PS-343).
 * Data comes in as props, so /me/demo can draw every case with made-up data.
 */
export function MeView({
  view,
  plan,
  radars,
  email,
  children,
}: {
  view: View;
  plan: MyPathSummary | null;
  radars: FeaturedRadar[];
  /** The account they signed in with: shown when we find no program, since a second account is the usual reason. */
  email: string | null;
  children?: ReactNode;
}) {
  const { main, kind, also, past, incomplete } = view;
  return (
    <SiteChrome src="me" underNav className={`${s.shell} ${highAnuphan.variable}`}>
      <main className={s.page} lang="th">
        <section className={s.main} aria-labelledby="me-heading">
          {main.ship && <Journey {...main.ship} />}
          <h1 id="me-heading" className={s.title}>
            {main.title}
          </h1>
          <CardBody card={main} />
        </section>

        {kind !== "program" && <OtherAccount email={email} />}
        {kind === "program" && incomplete && <p className={s.note}>บางโปรแกรมเปิดไม่ได้ตอนนี้ ลองโหลดหน้านี้ใหม่อีกครั้ง</p>}

        {also.length > 0 && (
          <Rows title="ตอนนี้คุณยังมี">
            {also.map((card) => (
              <li key={card.key} className={s.row}>
                <h3 className={s.rowName}>{card.title}</h3>
                {card.lines.slice(0, 2).map((line) => (
                  <p key={line} className={s.rowText}>
                    {line}
                  </p>
                ))}
                <Links links={[card.action, ...card.links]} />
              </li>
            ))}
          </Rows>
        )}

        {past.length > 0 && (
          <Rows title="ที่ผ่านมาแล้ว">
            {past.map((program) => (
              <li key={program.key} className={s.row}>
                <h3 className={s.rowName}>{program.name}</h3>
                <p className={s.rowText}>{program.when}</p>
                <Links links={program.links} />
              </li>
            ))}
          </Rows>
        )}

        {/* /plan promises a saved plan can be found again at /me#my-path. */}
        {plan && (
          <div id="my-path" className={s.section}>
            <MyPathSummaryCard summary={plan} />
          </div>
        )}

        {/* Someone in a program has their next step already. */}
        {kind === "next" && <FeaturedRadars radars={radars} />}
        {children}
      </main>
    </SiteChrome>
  );
}

function CardBody({ card }: { card: MeCard }) {
  return (
    <>
      <div className={s.lines}>
        {card.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className={s.actions}>
        {/* A plain anchor for "try again": a client navigation to the same page would not reload it. */}
        {card.key === "unknown" ? (
          <a className={s.button} href={card.action.href}>
            {card.action.label}
          </a>
        ) : (
          <Link className={s.button} href={card.action.href}>
            {card.action.label}
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        )}
        <Links links={card.links} />
      </div>
    </>
  );
}

function Links({ links }: { links: MeLink[] }) {
  if (links.length === 0) return null;
  return (
    <ul className={s.links}>
      {links.map((link) => (
        <li key={link.href}>
          <Link className={s.link} href={link.href}>
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Rows({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={s.section}>
      <h2 className={s.heading}>{title}</h2>
      <ul className={s.rows}>{children}</ul>
    </section>
  );
}

/** Decorative: the lines under the title say the same in words. */
function Journey({ seed, station, of }: { seed: number; station: number; of: number }) {
  return (
    <div className={s.journey} aria-hidden="true">
      <div className={s.ship} style={{ "--at": `${((station - 0.5) / of) * 100}%` } as CSSProperties}>
        <Rocket design={rocketColors(seed)} idPrefix="me-rocket" className="" />
      </div>
      <div className={s.stops}>
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className={s.stop} data-done={i + 1 < station} data-now={i + 1 === station} />
        ))}
      </div>
    </div>
  );
}

function OtherAccount({ email }: { email: string | null }) {
  return (
    <p className={s.note}>
      {email && <>คุณเข้าสู่ระบบด้วย {email} </>}
      ถ้าเคยสมัครไว้แต่ไม่เห็นที่นี่ อาจสมัครด้วยบัญชีอื่น{" "}
      <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer">
        ทัก LINE ให้ทีมงานช่วยหา
      </a>
    </p>
  );
}
