import "@/components/site/site.css";

import type { ReactNode } from "react";

import { MyPathSummaryCard, type MyPathSummary } from "@/components/my-path/MyPathSummaryCard";
import { highAnuphan } from "@/components/shift/high/fonts";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { GALLERY_HREF } from "@/lib/content/site";
import type { MeCard, MeView as View } from "@/lib/me/programs";
import { OFFER_COPY } from "@/lib/me/tcas-copy";
import type { MeLink } from "@/lib/me/types";
import type { FeaturedRadar } from "@/lib/radar/featured";
import type { Grade } from "@/lib/tcas/year";

import { FeaturedRadars, StartRadar } from "./FeaturedRadars";
import { HighBlocks, NoTeam } from "./HighBlocks";
import { Finished, Kept } from "./Kept";
import s from "./me.module.css";
import { MentorBlocks } from "./MentorBlocks";
import { Links, MainButton, Section } from "./parts";
import { ShiftOffer } from "./ShiftOffer";
import { TimeLeft, UniversityDates } from "./TimeLeft";

type Props = {
  view: View;
  plan: MyPathSummary | null;
  radars: FeaturedRadar[];
  /** The account they signed in with: shown when we find no program, since a second account is the usual reason. */
  email: string | null;
  /** The demo page: picking a grade opens another case instead of saving. */
  gradeLinks?: Record<Grade, string>;
  children?: ReactNode;
};

/**
 * /me, a home to come back to (PS-343): what to do now, then who can help, then what they keep.
 * With no program of their own: how long until TCAS, then what we can offer now (PS-378).
 * `view.lead` picks the top; every block after it appears only when it has something in it.
 * It sits under the app header, not the public one: that is where the account menu and sign-out are.
 * Data comes in as props, so /me/demo can draw every case with made-up data.
 */
export function MeView({ view, plan, radars, email, gradeLinks, children }: Props) {
  const { lead, high, mentor, noTeam, cards, things, past, incomplete, time, offer } = view;
  const searching = lead === "explore" || lead === "unknown";
  const noProgram = searching || lead === "finished";
  // With a round to sign up for, careers and the plan step back to plain lists.
  const planLeads = lead === "explore" && !offer;
  const [start, ...others] = radars;
  const timeLeft = time && <TimeLeft time={time} leads={lead === "explore"} demoLinks={gradeLinks} />;
  const windows = time && <UniversityDates rows={time.windows} />;
  return (
    <div className={`site-shell ${s.shell} ${highAnuphan.variable} antialiased`}>
      <main className={s.page} lang="th">
        {high && <HighBlocks home={high} />}
        {lead === "card" && <CardLead card={cards[0]} />}
        {lead === "finished" && <Finished things={things} past={past} />}
        {lead === "unknown" && <Unknown />}
        {noProgram && timeLeft}
        {offer && <ShiftOffer offer={offer} />}
        {/* With no round to join, the dates belong right under the time left, before careers. */}
        {noProgram && !offer && windows}
        {planLeads && plan && <Plan plan={plan} leads />}
        {planLeads && !plan && (start ? <StartRadar radar={start} /> : <MakePlan />)}
        {noProgram && offer && windows}

        {incomplete && lead !== "unknown" && <p className={s.note}>บางอย่างเปิดไม่ได้ตอนนี้ ลองโหลดหน้านี้ใหม่อีกครั้ง</p>}
        {mentor && <MentorBlocks home={mentor} leads={lead === "mentor"} />}
        {noTeam && <NoTeam data={noTeam} leads={lead === "no-team"} />}
        <OtherPrograms cards={lead === "card" ? cards.slice(1) : cards} />
        {/* Someone in a program sees that first, and the dates after it. */}
        {!noProgram && timeLeft}
        {!noProgram && windows}

        {lead !== "finished" && <Kept things={things} past={past} />}
        {plan && !planLeads && <Plan plan={plan} leads={false} />}
        {searching && (planLeads && !plan ? <FeaturedRadars title="อาชีพอื่นที่ลองส่องได้" radars={others} /> : <FeaturedRadars title={OFFER_COPY.careers} radars={radars} />)}
        {noProgram && <MoreLinks links={moreLinks(view, plan !== null, radars.length > 0)} />}
        {searching && <OtherAccount email={email} />}
        {/* The round isn't promoted here (Big, 21 Dec): one plain link for whoever wants to go on. */}
        {lead === "finished" && (
          <p className={s.note}>
            อยากทำโปรเจกต์ต่อ? <a href="/shift-high">ดู SHIFT High</a>
          </p>
        )}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/** /plan promises a saved plan can be found again at /me#my-path. */
function Plan({ plan, leads }: { plan: MyPathSummary; leads: boolean }) {
  return (
    <div id="my-path" className={leads ? s.main : s.section}>
      <MyPathSummaryCard summary={plan} leads={leads} />
    </div>
  );
}

const PLAN: MeLink = { href: "/plan", label: OFFER_COPY.plan };

/** With no round open and no career to start from, a plan is the thing to do. */
function MakePlan() {
  return (
    <section className={s.main}>
      <h2 className={s.title}>เริ่มจากทำแผน</h2>
      <p className={s.text}>เลือกสิ่งที่สนใจและเป้าหมาย แล้วได้แผนรายเดือนเก็บไว้ที่หน้านี้</p>
      <div className={s.actions}>
        <MainButton link={PLAN} />
      </div>
    </section>
  );
}

/** What else is free to use, as plain links: never the page's main thing, and never what it already shows. */
function moreLinks({ lead, offer }: View, hasPlan: boolean, hasRadars: boolean): MeLink[] {
  const planShown = hasPlan || (lead === "explore" && !offer && !hasRadars);
  if (lead === "finished") return [{ href: "/radar", label: OFFER_COPY.radar }, ...(planShown ? [] : [PLAN])];
  return [...(planShown ? [] : [PLAN]), { href: GALLERY_HREF, label: OFFER_COPY.gallery }, { href: "/shift-high", label: "SHIFT High" }];
}

function MoreLinks({ links }: { links: MeLink[] }) {
  return (
    <Section title={OFFER_COPY.rest}>
      <Links links={links} />
    </Section>
  );
}

function CardLead({ card }: { card: MeCard }) {
  return (
    <section className={s.main} aria-labelledby="me-heading">
      <h1 id="me-heading" className={s.title}>
        {card.title}
      </h1>
      {card.lines.map((line, i) => (
        <p key={line} className={i === 0 ? s.lead : s.text}>
          {line}
        </p>
      ))}
      <div className={s.actions}>
        <MainButton link={card.action} />
        <Links links={card.links} />
      </div>
    </section>
  );
}

function OtherPrograms({ cards }: { cards: MeCard[] }) {
  return cards.map((card) => (
    <Section key={card.key} title={card.title}>
      {card.lines.map((line) => (
        <p key={line} className={s.text}>
          {line}
        </p>
      ))}
      <Links links={[card.action, ...card.links]} />
    </Section>
  ));
}

function Unknown() {
  return (
    <section className={s.main} aria-labelledby="me-heading">
      <h1 id="me-heading" className={s.title}>
        ตอนนี้เปิดข้อมูลโปรแกรมของคุณไม่ได้
      </h1>
      <p className={s.text}>ลองโหลดหน้านี้ใหม่ หรือเข้าโปรแกรมของคุณจากลิงก์ข้างล่าง</p>
      <div className={s.actions}>
        {/* A plain anchor: a client navigation to the same page would not load it again. */}
        <a className={s.button} href="/me">
          ลองใหม่
        </a>
        <Links
          links={[
            { href: "/shift-high/team", label: "ทีม SHIFT High" },
            { href: "/hackathon/elemental/home", label: "Elemental Hackathon" },
            { href: "/whiteboard", label: "ไวท์บอร์ด" },
          ]}
        />
      </div>
    </section>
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
