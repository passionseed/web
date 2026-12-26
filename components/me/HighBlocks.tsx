import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { NoteView } from "@/components/shift/high/loop/NoteView";
import { RiskiestBlock } from "@/components/shift/high/loop/RiskiestBlock";
import { CreateTeamForm } from "@/components/shift/high/team/CreateTeamForm";
import { Crew } from "@/components/shift/high/team/Crew";
import t from "@/components/shift/high/team/team.module.css";
import { InviteLink } from "@/components/shift/high/team/TeamControls";
import { FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { type NoTeam as NoTeamData, WINNER_LINE } from "@/lib/me/programs";
import type { Help as HelpData, HighHome, Week as WeekData } from "@/lib/me/types";
import { rocketColors } from "@/lib/shift-high/rocket";

import { AskAi } from "./actions";
import s from "./me.module.css";
import { Go, Links, MainButton, NextSession, Section } from "./parts";

/** A SHIFT High student's home: this week, the mentor, the team, help for the stop. The work itself happens on the team page. */
export function HighBlocks({ home }: { home: HighHome }) {
  return (
    <>
      <section className={s.main} aria-labelledby="me-heading">
        <Flight home={home} />
        <h1 id="me-heading" className={s.where}>
          SHIFT High · {home.team}
        </h1>
        <Week week={home.week} />
      </section>

      <div className={s.columns}>
        <div>
          <MentorTalk home={home} />
          <Better items={home.better} />
        </div>
        <div>
          <TeamSoFar home={home} />
        </div>
      </div>
      {home.help && <Help help={home.help} />}
    </>
  );
}

/** The team's ship flying at its stop's planet, over one mark per stop. */
function Flight({ home: { ship, question } }: { home: HighHome }) {
  const { stop, of } = ship;
  const at = (n: number) => {
    if (ship.finished || n < stop) return "passed";
    return n === stop ? "here" : "next";
  };
  return (
    <div className={s.flight}>
      <div className={s.planet} aria-hidden="true">
        {ship.danger ? <span className={s.hole} /> : <PlanetIcon station={stop} size={112} />}
      </div>
      <Rocket className={s.ship} design={rocketColors(ship.seed)} idPrefix="me-rocket" />
      <div className={s.stops} role="img" aria-label={ship.finished ? `ผ่านครบ ${of} สถานีแล้ว` : `สถานี ${stop} จาก ${of}`}>
        {Array.from({ length: of }, (_, i) => (
          <span key={i} className={t.stop} data-at={at(i + 1)} />
        ))}
      </div>
      {!ship.finished && <p className={s.stopName}>{`สถานี ${stop} จาก ${of}: ${question}`}</p>}
    </div>
  );
}

function Week({ week }: { week: WeekData }) {
  return (
    <div className={s.week}>
      {week.status && <p className={s.status}>{week.status}</p>}
      <p className={s.label}>สัปดาห์นี้ทำสิ่งนี้ก่อน</p>
      <h2 className={s.task}>{week.task}</h2>
      {week.sentBack && (
        <blockquote className={s.quote}>
          <span>พี่บอกว่า</span>
          {week.sentBack}
        </blockquote>
      )}
      {week.why && <p className={s.text}>{week.why}</p>}
      <div className={s.actions}>
        {week.invite && <InviteLink path={week.invite} main />}
        {week.action && <MainButton link={week.action} />}
        <Links links={week.links} />
      </div>
    </div>
  );
}

function MentorTalk({ home: { note, talk } }: { home: HighHome }) {
  const next = talk.booked || talk.times.length > 0 || talk.session;
  if (!note && !next) return null;
  return (
    <>
      {note && (
        <Section title="โน้ตล่าสุดจากพี่">
          {note.kind === "talk" ? (
            <NoteView note={note.note} />
          ) : (
            <>
              <p className={s.text}>{`สถานี ${note.station}: ${note.question} · ${note.when}`}</p>
              <blockquote className={s.quote}>{note.text}</blockquote>
            </>
          )}
        </Section>
      )}
      {next && (
        <Section title="คุยกับพี่ครั้งต่อไป">
          {talk.booked && (
            <>
              <p className={s.lead}>{talk.booked}</p>
              <p className={s.text}>คุยทั้งทีม ในห้องของทีมบน Discord</p>
              {talk.discord && <Links links={[{ href: talk.discord, label: "เข้าห้อง Discord" }]} />}
            </>
          )}
          {talk.times.length > 0 && (
            <>
              <p className={s.text}>เลือกเวลาที่ทั้งทีมว่าง คุย 20 นาที</p>
              <ul className={s.times}>
                {talk.times.map((time) => (
                  <li key={time.label}>
                    <Go link={time} className={s.quietButton} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {!talk.booked && <NextSession session={talk.times.length > 0 && talk.session ? `หรือในคาบ ${talk.session}` : talk.session} discord={talk.discord} />}
        </Section>
      )}
    </>
  );
}

/** How far the team has come, in the mentors' words. */
function Better({ items }: { items: HighHome["better"] }) {
  if (items.length === 0) return null;
  return (
    <Section title="ดีขึ้นตรงไหนแล้วบ้าง">
      <ul className={s.rows}>
        {items.map((item) => (
          <li key={item.key} className={s.row}>
            <p className={s.when}>{item.where}</p>
            <p>{item.text}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function TeamSoFar({ home }: { home: HighHome }) {
  return (
    <>
      {home.loop && (
        <Section title={FOUNDATION_COPY.title}>
          <RiskiestBlock team={home.loop} />
        </Section>
      )}
      <Section title="ทีมของเรา">
        {home.goal && <p className={s.lead}>{home.goal}</p>}
        {home.people.length > 0 && (
          <div className={s.crew}>
            <Crew people={home.people} />
          </div>
        )}
        {home.lately.length > 0 && (
          <ul className={s.rows}>
            {home.lately.map((event) => (
              <li key={event.key} className={s.event}>
                <span>
                  {event.who && <b>{event.who} </b>}
                  {event.text}
                </span>
                <span className={s.when}>{event.when}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

export function Help({ help }: { help: HelpData }) {
  return (
    <Section title={`ตัวช่วยของ${help.where}`}>
      <div className={s.help}>
        <div>
          <h3 className={s.sub}>ผ่านเมื่อ</h3>
          <ul className={s.list}>
            {help.checks.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </div>
        {help.activity && (
          <div>
            <h3 className={s.sub}>{`ทำด้วยกัน ${help.activity.minutes} นาที: ${help.activity.title}`}</h3>
            <ol className={s.list}>
              {help.activity.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}
        {help.lessons.length > 0 && (
          <div>
            <h3 className={s.sub}>บทเรียนสั้น</h3>
            <Links links={help.lessons} />
          </div>
        )}
        <div>
          <h3 className={s.sub}>ถาม AI</h3>
          <AskAi prompt={help.prompt} />
        </div>
      </div>
    </Section>
  );
}

/** In the round, no team yet: the form itself, then what they can read before friends arrive. */
export function NoTeam({ data, leads }: { data: NoTeamData; leads: boolean }) {
  const Title = leads ? "h1" : "h2";
  return (
    <>
      <section className={s.main}>
        <Title className={s.where}>คุณอยู่ใน SHIFT High</Title>
        {data.winner && <p className={s.status}>{WINNER_LINE}</p>}
        <p className={s.task}>ตั้งทีมก่อน แล้วได้ไวท์บอร์ดของทีมทันที</p>
        <p className={s.text}>เพื่อนมีทีมแล้ว? เปิดลิงก์ชวนที่เพื่อนส่งมา ไม่ต้องสร้างใหม่</p>
        <CreateTeamForm />
      </section>
      {data.session && (
        <Section title="เจอกันครั้งต่อไป">
          <NextSession session={data.session} discord={data.discord} />
        </Section>
      )}
      {data.help && <Help help={data.help} />}
    </>
  );
}
