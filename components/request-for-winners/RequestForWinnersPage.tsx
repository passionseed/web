import "@/components/shift/round/shiftRound.css";
import "@/components/home/home.css";

import Image from "next/image";
import type { ReactNode } from "react";

import cinema from "@/components/hackathon/elemental/elemental-cinema.module.css";
import { trirong } from "@/components/hackathon/elemental/fonts";
import { KEY_VISUAL_MEDIA } from "@/components/hackathon/elemental/media";
import {
  Body,
  EditorialLink,
  Fine,
  H2,
  PrimaryButton,
  Tag,
  surfaceVars,
  v,
} from "@/components/hackathon/elemental/share/ui";
import shell from "@/components/hackathon/elemental/share/shell.module.css";
import {
  EL,
  EL_FONT,
  EL_GROUND,
} from "@/components/hackathon/poster/elemental/brand";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteNav } from "@/components/site/SiteNav";
import type { LeadCta } from "@/lib/content/home-lead";

import { FORM_COPY, PAGE_COPY } from "./copy";
import {
  RFW,
  SOON_TH,
  acceptingApplications,
  maybeThaiDate,
  priceLine,
  startsLine,
  startsShort,
  weekLines,
} from "./facts";
import { RfwApplyForm } from "./RfwApplyForm";

const GROUND = EL_GROUND.bg;
const CREAM_SOFT = "#d6d0c4";
/** A soft dark halo so cream type holds over the photo. */
const OVER_PHOTO = "0 1px 2px rgba(0,0,0,0.55), 0 0 18px rgba(12,13,12,0.7)";
/** Same left edge as the hero; text stays at a readable width inside it. */
const COLUMN = "mx-auto w-full max-w-5xl px-5 sm:px-8";
const TEXT = "max-w-3xl";

/** The nav button on this page asks for this page's form, not the site-wide lead. */
const NAV_CTA: LeadCta = {
  kind: "hackathon",
  href: "#apply",
  label: `สมัคร ${RFW.name}`,
  short: "สมัคร RFW",
};

const display = (
  weight: 200 | 300,
  size: string | number,
  lineHeight: number,
) => ({
  fontFamily: EL_FONT.display,
  fontWeight: weight,
  fontSize: size,
  lineHeight,
});

function HeroFact({
  tag,
  value,
  sub,
}: {
  tag: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="min-w-0">
      <dt>
        <Tag>{tag}</Tag>
      </dt>
      <dd
        className="mt-1"
        style={{
          ...display(300, "clamp(1.25rem, 3vw, 1.5rem)", 1.3),
          color: EL.cream,
        }}
      >
        {value}
      </dd>
      {sub && (
        <dd className="mt-0.5 text-xs leading-5" style={{ color: CREAM_SOFT }}>
          {sub}
        </dd>
      )}
    </div>
  );
}

/** The calm valley from the Elemental key visual: ink title on the sky, cream copy on the ground. */
function Hero({ open }: { open: boolean }) {
  const price = priceLine(RFW.priceBaht);
  const closes = maybeThaiDate(RFW.closesOn);
  return (
    <header
      className="relative isolate overflow-hidden"
      style={{ backgroundColor: GROUND }}
    >
      <Image
        src={KEY_VISUAL_MEDIA.scenePoster}
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-10 object-cover object-[50%_40%] md:object-[60%_35%]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-24"
        style={{
          background:
            "linear-gradient(to bottom, rgba(12,13,12,0.6), transparent)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[74%] md:h-[62%]"
        style={{
          background: `linear-gradient(to top, ${GROUND} 0%, rgba(12,13,12,0.95) 42%, rgba(12,13,12,0.78) 62%, rgba(12,13,12,0.35) 84%, transparent 100%)`,
        }}
      />

      <div className="flex min-h-[clamp(620px,92svh,900px)] flex-col justify-between">
        <div className="mx-auto w-full max-w-5xl px-5 pt-28 sm:px-8 sm:pt-32">
          <h1
            style={{
              fontFamily: EL_FONT.display,
              color: EL.ink,
              lineHeight: 0.95,
            }}
          >
            <span
              className="block tracking-tight"
              style={{
                fontSize: "clamp(3rem, min(11vw, 12svh), 7.5rem)",
                fontWeight: 200,
              }}
            >
              Request for
            </span>
            <span
              className="block italic tracking-tight"
              style={{
                fontSize: "clamp(3.2rem, min(12vw, 13svh), 8rem)",
                fontWeight: 300,
              }}
            >
              Winners
            </span>
          </h1>
        </div>

        <div className="mx-auto w-full max-w-5xl px-5 pb-14 pt-10 sm:px-8 sm:pb-16">
          <p
            className="text-[clamp(1.4rem,3.4vw,2.1rem)] leading-snug"
            style={{
              fontFamily: EL_FONT.display,
              fontWeight: 300,
              color: EL.cream,
              textShadow: OVER_PHOTO,
            }}
          >
            {PAGE_COPY.headline[0]}
            <br />
            {PAGE_COPY.headline[1]}
          </p>
          <p
            className="mt-4 max-w-2xl text-sm leading-relaxed sm:text-base"
            style={{ color: CREAM_SOFT, textShadow: OVER_PHOTO }}
          >
            {PAGE_COPY.pitch(RFW.weeks)}
          </p>

          <dl
            className={`mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t pt-6 ${price ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}
            style={{ borderColor: "rgba(243,239,230,0.18)" }}
          >
            <HeroFact
              tag="สมัคร"
              value={open ? "เปิดแล้ว" : "ปิดแล้ว"}
              sub={open ? `ปิดรับ ${closes ?? SOON_TH}` : undefined}
            />
            <HeroFact
              tag="ระยะเวลา"
              value={`${RFW.weeks} สัปดาห์`}
              sub="จบด้วย Demo Day"
            />
            <HeroFact
              tag="เริ่ม"
              value={startsShort()}
              sub={RFW.startsOn ? undefined : "หลัง Demo Day ของ Elemental"}
            />
            {price && <HeroFact tag="ค่าเข้าร่วม" value={price} />}
          </dl>

          <div className="mt-10 flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-8">
            {open && (
              <PrimaryButton href="#apply" arrow>
                {PAGE_COPY.apply}
              </PrimaryButton>
            )}
            <EditorialLink href="/shift/next" size="sm">
              {PAGE_COPY.notWonYet}
            </EditorialLink>
          </div>
        </div>
      </div>
    </header>
  );
}

function Section({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={`border-t py-16 sm:py-24 ${className ?? ""}`}
      style={{ borderColor: v.rule }}
    >
      <div className={COLUMN}>
        <div className={TEXT}>
          <h2
            id={`${id}-title`}
            className="text-balance"
            style={display(200, "clamp(2rem, 5vw, 3.25rem)", 1.15)}
          >
            {title}
          </h2>
          {children}
        </div>
      </div>
    </section>
  );
}

/** A label on the left, its answer on the right; stacks on phones. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li
      className="grid grid-cols-1 gap-1.5 border-b py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:gap-8"
      style={{ borderColor: v.rule }}
    >
      <span style={display(300, 20, 1.4)}>{label}</span>
      <Body secondary={false}>{children}</Body>
    </li>
  );
}

function WhoCanApply() {
  return (
    <Section id="who" title={PAGE_COPY.whoTitle}>
      <ul className="mt-10 border-t" style={{ borderColor: v.rule }}>
        {PAGE_COPY.who.map((row) => (
          <Row key={row.label} label={row.label}>
            {row.body}
          </Row>
        ))}
      </ul>
    </Section>
  );
}

/**
 * The 4 weeks as a track: one cell per week, then Demo Day in the flame colour.
 * A week's line shows once the brain plans it; until then the cell is only its number.
 */
function WeekTrack() {
  const weeks = weekLines(RFW.weeks, RFW.weeksTh);
  return (
    <ol
      className="mt-10 grid grid-cols-1 sm:grid-cols-5"
      aria-label={PAGE_COPY.weeksSub}
    >
      {weeks.map((line, i) => (
        <li
          key={i}
          className="flex gap-4 border-l-2 py-4 pl-4 sm:block sm:border-l-0 sm:border-t-2 sm:py-0 sm:pl-0 sm:pr-4 sm:pt-4"
          style={{ borderColor: `rgba(243,239,230,${0.3 + i * 0.15})` }}
        >
          <Tag>{PAGE_COPY.week(i + 1)}</Tag>
          {line && <Body className="sm:mt-2">{line}</Body>}
        </li>
      ))}
      <li
        className="flex gap-4 border-l-2 py-4 pl-4 sm:block sm:border-l-0 sm:border-t-2 sm:py-0 sm:pl-0 sm:pt-4"
        style={{ borderColor: EL.flameCore }}
      >
        <Tag tone="action">{PAGE_COPY.demoDay}</Tag>
        <Body className="sm:mt-2">
          <span style={{ color: EL.flameCore }}>{PAGE_COPY.demoDayLine}</span>
        </Body>
      </li>
    </ol>
  );
}

function FourWeeks() {
  const demoDay = maybeThaiDate(RFW.demoDayOn);
  const price = priceLine(RFW.priceBaht);
  const closes = maybeThaiDate(RFW.closesOn);
  const pending = [
    !RFW.weeksTh && PAGE_COPY.weekPlanItem,
    !demoDay && "วัน Demo Day",
    !price && PAGE_COPY.priceLabel,
    !RFW.formatTh && "รูปแบบออนไลน์หรือตัวจริง",
    !closes && "วันปิดรับสมัคร",
  ].filter((item): item is string => Boolean(item));

  return (
    <Section
      id="weeks"
      title={
        <>
          {PAGE_COPY.weeksTitle(RFW.weeks)}
          <span
            className="block italic"
            style={{ fontWeight: 300, color: EL.flameCore }}
          >
            {PAGE_COPY.weeksSub}
          </span>
        </>
      }
    >
      <WeekTrack />
      <ul className="mt-12 border-t" style={{ borderColor: v.rule }}>
        <Row label={PAGE_COPY.whereLabel}>{PAGE_COPY.where}</Row>
        <Row label={PAGE_COPY.startsLabel}>{startsLine()}</Row>
        {demoDay && <Row label={PAGE_COPY.demoDayLabel}>{demoDay}</Row>}
        {price && <Row label={PAGE_COPY.priceLabel}>{price}</Row>}
        {RFW.formatTh && (
          <Row label={PAGE_COPY.formatLabel}>{RFW.formatTh}</Row>
        )}
        {closes && <Row label={PAGE_COPY.closesLabel}>{closes}</Row>}
      </ul>
      {pending.length > 0 && (
        <Fine className="mt-5">{PAGE_COPY.pending(pending)}</Fine>
      )}
    </Section>
  );
}

function GiveAndGet() {
  const column = (title: string, items: readonly string[], color: string) => (
    <div>
      <h3 style={display(200, "clamp(1.6rem, 3.5vw, 2rem)", 1.25)}>{title}</h3>
      <ul className="mt-6 border-t" style={{ borderColor: v.rule }}>
        {items.map((item) => (
          <li
            key={item}
            className="border-b py-4 text-base sm:text-lg"
            style={{ borderColor: v.rule, fontFamily: EL_FONT.body, color }}
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <section
      aria-label={`${PAGE_COPY.getTitle} และ${PAGE_COPY.askTitle}`}
      className="border-t py-16 sm:py-24"
      style={{ borderColor: v.rule }}
    >
      <div className={COLUMN}>
        <div className={`${TEXT} grid grid-cols-1 gap-14 md:grid-cols-2`}>
          {column(PAGE_COPY.getTitle, PAGE_COPY.get(RFW.weeks), EL.cream)}
          {column(PAGE_COPY.askTitle, PAGE_COPY.ask, CREAM_SOFT)}
        </div>
      </div>
    </section>
  );
}

/** Where the money goes (Big, 2026-11-22): every baht of Elemental fees left after its costs hosts this. */
function WhereTheMoneyGoes() {
  return (
    <Section id="money" title={PAGE_COPY.moneyTitle}>
      <Body className="mt-6 max-w-2xl">{PAGE_COPY.money(RFW.name)}</Body>
      <div className="mt-6">
        <EditorialLink href="/hackathon/elemental/sponsor" size="sm">
          {PAGE_COPY.sponsorLink}
        </EditorialLink>
      </div>
    </Section>
  );
}

function ForParents() {
  return (
    <Section id="parents" title={PAGE_COPY.parentsTitle}>
      <Body className="mt-6 max-w-2xl">{PAGE_COPY.parents}</Body>
    </Section>
  );
}

function Apply({ open }: { open: boolean }) {
  return (
    <section
      id="apply"
      aria-labelledby="apply-title"
      className="scroll-mt-20 border-t py-16 sm:py-24"
      style={{ borderColor: v.rule }}
    >
      <div className={COLUMN}>
        <div className="max-w-xl">
          <p
            className="text-balance"
            style={display(200, "clamp(1.9rem, 5vw, 2.75rem)", 1.2)}
          >
            {PAGE_COPY.closing}
          </p>
          <H2 id="apply-title" className="mt-8">
            {PAGE_COPY.applyTitle(RFW.name)}
          </H2>
          {open ? (
            <>
              <Body secondary className="mt-2">
                {PAGE_COPY.applyLead}
              </Body>
              <div className="mt-10">
                <RfwApplyForm />
              </div>
            </>
          ) : (
            <Body className="mt-3">{PAGE_COPY.closed}</Body>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * /rfw: the public page for students who have won a contest, with its
 * application form. The site's nav and footer around the Elemental type and
 * colours: the program is PassionSeed's, paid for by Elemental's fees. Every
 * fact comes from ./facts.ts.
 */
export function RequestForWinnersPage() {
  const open = acceptingApplications();
  return (
    <div
      className="site-shell relative min-h-screen font-bai-jamjuree antialiased"
      style={{ backgroundColor: GROUND, color: EL.cream }}
    >
      <SiteNav
        cta={
          open
            ? NAV_CTA
            : {
                ...NAV_CTA,
                href: "#weeks",
                label: FORM_COPY.closed,
                short: FORM_COPY.closed,
              }
        }
      />
      <main
        className={`${trirong.variable} ${shell.surface} ${cinema.cinemaRoot}`}
        style={{
          ...surfaceVars("ground"),
          backgroundColor: GROUND,
          color: EL_GROUND.text,
        }}
      >
        <div className={cinema.filmGrain} aria-hidden="true" />
        <Hero open={open} />
        <WhoCanApply />
        <FourWeeks />
        <GiveAndGet />
        <WhereTheMoneyGoes />
        <ForParents />
        <Apply open={open} />
      </main>
      <SiteFooter />
    </div>
  );
}
