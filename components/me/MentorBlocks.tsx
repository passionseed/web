import { ChevronRight } from "lucide-react";

import type { MentorHome, MentorRow } from "@/lib/me/types";

import s from "./me.module.css";
import { Go, Links, NextSession, Section } from "./parts";

/** What a mentor opens /me for: which team needs them now. */
export function MentorBlocks({ home, leads }: { home: MentorHome; leads: boolean }) {
  const { waiting, tonight, stuck } = home;
  const teams = new Set([...waiting, ...tonight, ...stuck].map((row) => row.key)).size;
  const Title = leads ? "h1" : "h2";
  // Tonight can't wait, so it comes first on the day; otherwise the longest wait does.
  return (
    <>
      <section className={s.main}>
        <p className={s.where}>mentor ของ SHIFT High</p>
        <Title className={s.task}>{queueTitle(home.known, teams)}</Title>
        <Queue title="คุยคืนนี้" rows={tonight} />
        <Queue title="รอคำตอบจากพี่" rows={waiting} />
        <Queue title="อยู่ในหลุมดำ" rows={stuck} />
        <Links links={home.links} />
      </section>
      {/* A mentor who is also in a team sees the session with their team. */}
      {leads && home.session && (
        <Section title="เจอกันครั้งต่อไป">
          <NextSession session={home.session} discord={home.discord} />
        </Section>
      )}
    </>
  );
}

function queueTitle(known: boolean, teams: number): string {
  if (!known) return "เปิดรายชื่อทีมที่รอไม่ได้ตอนนี้";
  return teams > 0 ? `${teams} ทีมรอคุณอยู่` : "ตรวจครบทุกทีมแล้ว";
}

/** The panel stays short: the page every row leads to lists all of them. */
const QUEUE_MAX = 5;

function Queue({ title, rows }: { title: string; rows: MentorRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className={s.queue}>
      <h3 className={s.sub}>{title}</h3>
      <ul>
        {rows.slice(0, QUEUE_MAX).map((row) => (
          <li key={row.key}>
            <Go link={{ href: row.href, label: row.team }} className={s.team}>
              <span>
                <b>{row.team}</b>
                <span className={s.when}>{[row.where, row.when].filter(Boolean).join(" · ")}</span>
                {row.detail && <span className={s.detail}>{row.detail}</span>}
              </span>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </Go>
          </li>
        ))}
      </ul>
      {rows.length > QUEUE_MAX && <p className={s.when}>{`และอีก ${rows.length - QUEUE_MAX} ทีม`}</p>}
    </div>
  );
}
