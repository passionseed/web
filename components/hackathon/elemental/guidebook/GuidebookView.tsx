import { ChevronDown, ExternalLink } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import {
  ABOUT,
  AIR_MENTORS,
  AWARDS,
  CRITERIA,
  DISCORD_HELP,
  ELEMENTS_INTRO,
  GUIDE_ELEMENTS,
  GUIDE_SECTIONS,
  MENTOR_BOOKING,
  PARTNERS,
  QUALIFIER,
  RUBRIC_NOTE,
  SCHEDULE,
  SCHEDULE_NOTES,
  SPEAKER_QA,
  SUBMIT,
  WORKSHOPS,
} from "@/lib/hackathon/elemental/guidebook";
import type { ElementKey } from "@/lib/hackathon/elemental/team-element";

import { HomeFooter, HomeShell } from "../home/HomeView";

/**
 * The Elemental guidebook: the orientation deck as one phone-first page, its
 * sections one tap away from the sticky row at the top. Content lives in
 * lib/hackathon/elemental/guidebook.ts. DRAFT copy: every Thai string here.
 */

/** Each element's mark, the same colours as its "poisoned" button (MoreButton.tsx). */
const ELEMENT_MARK: Record<ElementKey, string> = {
  water: EL.toxicGreen,
  earth: EL.toxicRust,
  air: EL.toxicYellow,
  fire: EL.ember,
  aether: EL.aetherViolet,
};

const line: CSSProperties = { boxShadow: `inset 0 0 0 1px ${EL.ink}26` };
const soft: CSSProperties = { color: EL.inkSoft };
const textLink = "underline underline-offset-4";

function Section({ id, kicker, title, children }: { id: string; kicker: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-4 border-t pt-8" style={{ borderColor: `${EL.ink}1f` }}>
      <div className="space-y-1">
        <p className="font-mono text-xs uppercase tracking-wider" style={{ color: EL.flame, fontFamily: EL_FONT.mono }}>
          {kicker}
        </p>
        <h2 id={`${id}-title`} className="text-pretty text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function Box({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl p-4 ${className}`} style={line}>
      {children}
    </div>
  );
}

/** The sticky row of section links: scrolls sideways on a phone. */
function JumpNav() {
  return (
    <nav aria-label="หัวข้อในคู่มือ" className="sticky top-0 z-10 -mx-4 px-4 py-3 sm:-mx-8 sm:px-8" style={{ backgroundColor: `${EL.cream}f2` }}>
      <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {GUIDE_SECTIONS.map((s) => (
          <li key={s.id} className="shrink-0">
            <a href={`#${s.id}`} className="inline-flex min-h-9 items-center rounded-full px-3 text-sm transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2" style={line}>
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function About() {
  return (
    <Section id="about" kicker="The hackathon" title={ABOUT.headline}>
      <ul className="grid grid-cols-2 gap-2">
        {ABOUT.stats.map((s) => (
          <li key={s.big} className="rounded-2xl p-4" style={line}>
            <p className="text-2xl font-semibold" style={{ fontFamily: EL_FONT.display }}>
              {s.big}
            </p>
            <p className="text-sm" style={soft}>
              {s.small}
            </p>
          </li>
        ))}
      </ul>
      <ul className="space-y-1">
        {ABOUT.rules.map((r) => (
          <li key={r} className="font-semibold">
            {r}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Elements() {
  return (
    <Section id="elements" kicker="The five elements" title="5 ธาตุ 5 โจทย์">
      <p className="text-pretty" style={soft}>
        {ELEMENTS_INTRO}
      </p>
      <ul className="space-y-3">
        {GUIDE_ELEMENTS.map((e) => (
          <li key={e.key} className="overflow-hidden rounded-2xl" style={line}>
            <div className="flex gap-4 p-4">
              <span aria-hidden="true" className="w-1.5 shrink-0 rounded-full" style={{ backgroundColor: ELEMENT_MARK[e.key] }} />
              <div className="min-w-0 space-y-2">
                <p className="flex items-baseline gap-2">
                  <span className="text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 400 }}>
                    {e.th}
                  </span>
                  <span className="text-sm" style={soft}>
                    {e.en}
                  </span>
                </p>
                <p className="font-semibold">{e.title}</p>
                <p className="text-sm" style={soft}>
                  {e.examples.join(" · ")}
                </p>
                <div className="space-y-1 pt-1">
                  <p className="text-xs font-semibold" style={soft}>
                    เจ้าของโจทย์
                  </p>
                  <ul className="space-y-1">
                    {e.owners.map((o) => (
                      <li key={o.name} className="text-sm">
                        <span className="font-semibold">{o.name}</span>
                        <span style={soft}> · {o.org}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm" style={soft}>
        {AIR_MENTORS}
      </p>
      <p className="text-sm">
        <Link href="/hackathon/elemental/problems" className={textLink}>
          ดูโจทย์เต็มที่บอร์ดโจทย์
        </Link>
      </p>
    </Section>
  );
}

function Awards() {
  return (
    <Section id="awards" kicker="Awards" title={`มูลค่ารางวัลรวม ${AWARDS.total}`}>
      <ol className="space-y-2">
        {AWARDS.places.map((p, i) => (
          <li
            key={p.rank}
            className="flex items-center gap-4 rounded-2xl p-4"
            style={i === 0 ? { backgroundColor: EL.flame, color: EL.ink } : line}
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{p.rank}</p>
              <p className="text-2xl font-semibold" style={{ fontFamily: EL_FONT.display }}>
                {p.amount}
              </p>
              <p className="text-sm" style={i === 0 ? undefined : soft}>
                {p.detail} {AWARDS.placesExtra}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <ul className="space-y-2">
        {AWARDS.more.map((m) => (
          <li key={m.who}>
            <Box>
              <p className="font-semibold">{m.who}</p>
              <p className="text-sm" style={soft}>
                {m.what}
              </p>
            </Box>
          </li>
        ))}
      </ul>
      <p className="text-sm" style={soft}>
        {AWARDS.everyone}
      </p>
    </Section>
  );
}

function Schedule() {
  return (
    <Section id="schedule" kicker="The nine days" title="ตารางงาน">
      <ol className="space-y-0">
        {SCHEDULE.map((d) => (
          <li key={d.day} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 border-b py-3 last:border-b-0" style={{ borderColor: `${EL.ink}14` }}>
            <p className="font-semibold">{d.day}</p>
            <ul className="space-y-1">
              {d.items.map((it) => (
                <li key={it.what}>
                  {it.time && (
                    <span className="mr-2 font-mono text-sm tabular-nums" style={{ color: EL.flame, fontFamily: EL_FONT.mono }}>
                      {it.time}
                    </span>
                  )}
                  {it.what}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <ul className="space-y-1 text-sm" style={soft}>
        {SCHEDULE_NOTES.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </Section>
  );
}

function Judging() {
  return (
    <Section id="judging" kicker="Judging" title="เกณฑ์การตัดสิน">
      <Box className="space-y-1">
        {SUBMIT.map((s) => (
          <p key={s} className="font-semibold">
            {s}
          </p>
        ))}
      </Box>
      <ul className="space-y-2">
        {CRITERIA.map((c) => (
          <li key={c.name}>
            {/* Tap a criterion for what a 1, 3 and 5 look like. */}
            <details className="group rounded-2xl" style={line}>
              <summary className="flex cursor-pointer list-none items-start gap-4 p-4 [&::-webkit-details-marker]:hidden">
                <span className="w-12 shrink-0 text-3xl font-semibold tabular-nums" style={{ fontFamily: EL_FONT.display, color: EL.flame }}>
                  {c.points}
                </span>
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="block font-semibold">{c.name}</span>
                  <span className="block text-sm" style={soft}>
                    {c.what}
                  </span>
                  <span className="block pt-1 text-sm font-semibold" style={{ color: EL.flame }}>
                    ดูรูบริก
                  </span>
                </span>
                <ChevronDown aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 transition-transform group-open:rotate-180" style={soft} />
              </summary>
              <dl className="space-y-3 px-4 pb-4">
                {c.rubric.map((r, i) => (
                  <div key={r} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2">
                    <dt className="font-mono text-sm font-semibold" style={{ fontFamily: EL_FONT.mono }}>
                      {[1, 3, 5][i]} คะแนน
                    </dt>
                    <dd className="text-sm">{r}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </li>
        ))}
      </ul>
      <p className="text-sm" style={soft}>
        {RUBRIC_NOTE}
      </p>
    </Section>
  );
}

function Help({ discordUrl }: { discordUrl: string | null }) {
  return (
    <Section id="help" kicker="Getting help" title="ติดตรงไหน ถามได้">
      <Box className="space-y-3">
        <h3 className="text-lg font-semibold">{MENTOR_BOOKING.title}</h3>
        <ol className="space-y-2">
          {MENTOR_BOOKING.steps.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="font-mono text-sm font-semibold" style={{ color: EL.flame, fontFamily: EL_FONT.mono }}>
                0{i + 1}
              </span>
              <span>
                <span className="block font-semibold">{s.title}</span>
                <span className="block text-sm" style={soft}>
                  {s.body}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-sm font-semibold">{MENTOR_BOOKING.goal}</p>
        <Link
          href={MENTOR_BOOKING.href}
          className="inline-flex w-full items-center justify-center rounded-full px-6 py-3 font-semibold"
          style={{ boxShadow: `inset 0 0 0 1.5px ${EL.ink}` }}
        >
          ไปหน้าจองเมนเทอร์
        </Link>
        <p className="text-sm" style={soft}>
          {MENTOR_BOOKING.safety}
        </p>
      </Box>

      <Box className="space-y-3">
        <h3 className="text-lg font-semibold">{SPEAKER_QA.title}</h3>
        <p className="text-sm" style={soft}>
          {SPEAKER_QA.lead}
        </p>
        <ul className="space-y-3">
          {SPEAKER_QA.sessions.map((s) => (
            <li key={s.name} className="text-sm">
              <span className="block" style={soft}>
                {s.element} · {s.when}
              </span>
              <span className="block font-semibold">{s.name}</span>
              <span className="block" style={soft}>
                {s.org}
              </span>
            </li>
          ))}
        </ul>
      </Box>

      <Box className="space-y-3">
        <h3 className="text-lg font-semibold">{DISCORD_HELP.title}</h3>
        <p className="text-sm" style={soft}>
          {DISCORD_HELP.lead}
        </p>
        <ul className="flex flex-wrap gap-2">
          {DISCORD_HELP.examples.map((q) => (
            <li key={q} className="rounded-full px-3 py-1 text-sm" style={{ backgroundColor: `${EL.ink}0d` }}>
              {q}
            </li>
          ))}
        </ul>
        <p className="font-semibold">{DISCORD_HELP.how}</p>
        <dl className="space-y-1 text-sm">
          {DISCORD_HELP.which.map((w) => (
            <div key={w.when} className="flex gap-2">
              <dt className="font-semibold">{w.when}:</dt>
              <dd style={soft}>{w.where}</dd>
            </div>
          ))}
        </dl>
        {discordUrl && (
          <a
            href={discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold"
            style={{ boxShadow: `inset 0 0 0 1.5px ${EL.ink}` }}
          >
            เปิด Discord ของงาน
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        )}
      </Box>
    </Section>
  );
}

function Qualifier() {
  return (
    <Section id="qualifier" kicker="Onsite qualifier" title="รอบคัดเลือก ออนไซต์">
      <p className="text-xl font-semibold">{QUALIFIER.when}</p>
      <dl className="space-y-3">
        {QUALIFIER.rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
            <dt className="text-sm font-semibold" style={soft}>
              {r.label}
            </dt>
            <dd>{r.value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Workshops() {
  return (
    <Section id="workshops" kicker="Workshops" title={WORKSHOPS.title}>
      <ol className="space-y-2">
        {WORKSHOPS.items.map((w) => (
          <li key={w.title}>
            <Box className="space-y-1">
              <p className="font-mono text-sm" style={{ color: EL.flame, fontFamily: EL_FONT.mono }}>
                {w.when}
              </p>
              <p className="font-semibold">{w.title}</p>
              <p className="text-sm" style={soft}>
                {w.body}
              </p>
              {w.recordings && w.recordings.length > 0 && (
                <div className="space-y-1 pt-2">
                  <p className="text-sm font-semibold">ดูย้อนหลัง</p>
                  <ol className="space-y-1 text-sm">
                    {w.recordings.map((r) => (
                      <li key={r.url}>
                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-baseline gap-1.5">
                          <span className={textLink}>{r.title}</span>
                          <span className="font-mono text-xs" style={{ ...soft, fontFamily: EL_FONT.mono }}>
                            {r.length}
                          </span>
                          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5 shrink-0 self-center" style={soft} />
                        </a>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </Box>
          </li>
        ))}
      </ol>
      <ul className="space-y-1 text-sm" style={soft}>
        {WORKSHOPS.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </Section>
  );
}

function Partners() {
  return (
    <Section id="partners" kicker="Our partners" title="พาร์ทเนอร์ของเรา">
      <ul className="grid gap-2 sm:grid-cols-2">
        {PARTNERS.map((p) => (
          <li key={p.name}>
            <Box>
              <p className="font-semibold">{p.name}</p>
              <p className="text-sm" style={soft}>
                {p.org}
              </p>
            </Box>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function GuidebookView({ discordUrl, demo }: { discordUrl: string | null; demo?: boolean }) {
  return (
    <HomeShell>
      <div className="space-y-3">
        <p className="text-sm">
          <Link href={demo ? "/hackathon/elemental/home/demo" : "/hackathon/elemental/home"} className={textLink} style={soft}>
            ← หน้าหลัก
          </Link>
        </p>
        <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
          คู่มือ Elemental Hackathon
        </h1>
        <p className="text-pretty" style={soft}>
          ทุกอย่างจากวันเปิดงาน ในหน้าเดียว: โจทย์ รางวัล ตารางงาน เกณฑ์ตัดสิน และจะขอความช่วยเหลือยังไง
        </p>
      </div>
      <JumpNav />
      <About />
      <Elements />
      <Awards />
      <Schedule />
      <Judging />
      <Help discordUrl={discordUrl} />
      <Qualifier />
      <Workshops />
      <Partners />
      <HomeFooter />
    </HomeShell>
  );
}
