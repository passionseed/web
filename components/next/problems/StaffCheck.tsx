"use client";

import { useState } from "react";
import type { Request } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { thaiDay } from "@/lib/next/world/dates";
import { nickOf, nicksOf, placeOf, problemOf, teamOf } from "@/lib/next/world/select";
import { unreadWords } from "@/lib/next/world/actions/staff";
import { settingOf } from "@/lib/next/problems/content";
import { HOLD_WHY, checkItemsFor, textOf } from "@/lib/next/problems/reasons";
import { Answers, Frame, Lead, Missing, Part, Primary, Quiet, Title, Trouble } from "../partner/parts";
import parts from "../partner/parts.module.css";
import styles from "./problems.module.css";

/** One team, one owner, one visit. Nobody meets until every line is true. */
function RequestCheck({ request }: { request: Request }) {
  const { world, act } = useWorld();
  const [ticked, setTicked] = useState<Record<string, boolean>>({});
  const [holding, setHolding] = useState(false);
  const [trouble, setTrouble] = useState("");
  const problem = problemOf(world, request.problemId);
  const team = teamOf(world, request.teamId);
  if (!problem || !team) return null;
  const owner = nickOf(world, problem.ownerId);
  const place = placeOf(world, problem.placeId);
  const checks = checkItemsFor(settingOf(place?.kind));
  const all = checks.every((item) => ticked[item.id]);

  function answer(kind: "pass" | "hold", note?: string) {
    const items = Object.fromEntries(checks.map((item) => [item.id, Boolean(ticked[item.id])]));
    const result = act("checkRequest", { requestId: request.id, items, answer: kind, note });
    if (!result.ok) return setTrouble(result.why);
    // Passing the visit also passes on what the owner wrote: it was read on this page.
    if (kind === "pass" && problem?.ownWords && !problem.ownWords.checked && !problem.ownWords.hidden) {
      act("checkWords", { ref: { in: "problem", id: problem.id }, answer: "pass" });
    }
  }

  return (
    <article className={styles.check}>
      <h2>{team.name} ขอไปหา{owner}</h2>
      <dl className={styles.facts}>
        <div><dt>ที่ไหน</dt><dd>{place?.name}</dd></div>
        <div><dt>เมื่อไหร่</dt><dd>{thaiDay(request.meet.date)} {request.meet.time} น. {request.ownerOk && `(${owner}เลือกเวลานี้เอง)`}</dd></div>
        <div><dt>ใครไป</dt><dd>{nicksOf(world, team.memberIds)}</dd></div>
        <div><dt>ขออะไร</dt><dd>{request.ask === "watch20" ? "ไปดูตอนทำงาน 20 นาที" : "คุย 10 นาที"}</dd></div>
      </dl>
      <div className={styles.readThese}>
        <p><b>{team.name}เขียนว่า</b>{request.guess.text}{request.why && ` ${request.why.text}`}</p>
        {problem.ownWords && <p><b>{owner}เขียนว่า</b>{problem.ownWords.text}</p>}
      </div>
      <fieldset className={parts.choices}>
        <legend className={parts.legend}>ตรวจให้ครบก่อนให้เจอกัน</legend>
        <div className={styles.ticks}>
          {checks.map((item) => (
            <label key={item.id}>
              <input type="checkbox" className="sr-only" checked={Boolean(ticked[item.id])}
                onChange={(event) => setTicked({ ...ticked, [item.id]: event.target.checked })} />
              <span>{item.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Trouble>{trouble}</Trouble>
      <Missing>{!all && `เหลืออีก ${checks.filter((item) => !ticked[item.id]).length} ข้อ`}</Missing>
      <Primary disabled={!all} onClick={() => answer("pass")}>{request.ownerOk ? "ผ่าน นัดได้เลย" : `ผ่าน ส่งไปถาม${owner}`}</Primary>
      <Quiet aria-expanded={holding} onClick={() => setHolding(!holding)}>ยังไม่ผ่าน</Quiet>
      {holding && <Answers legend="บอกทีมว่าต้องแก้อะไร" options={HOLD_WHY} onAnswer={(id) => answer("hold", textOf(HOLD_WHY, id))} />}
    </article>
  );
}

function WordsToRead() {
  const { world, act } = useWorld();
  // What an owner wrote is read together with the request that's asking to meet them.
  const withRequest = new Set(world.requests.filter((request) => request.state === "checking").map((request) => request.problemId));
  const waiting = unreadWords(world).filter(({ ref }) => !(ref.in === "problem" && withRequest.has(ref.id)));
  if (!waiting.length) return null;
  return (
    <Part title="ข้อความที่รออ่านก่อนส่งต่อ">
      <ul className={styles.reading}>
        {waiting.map(({ ref, words, placeId }) => (
          <li key={JSON.stringify(ref)}>
            <p><b>{nickOf(world, words.byId)}</b> {placeOf(world, placeId)?.name}</p>
            <blockquote>{words.text}</blockquote>
            <div>
              <Quiet onClick={() => act("checkWords", { ref, answer: "pass" })}>ส่งต่อได้</Quiet>
              <Quiet onClick={() => act("checkWords", { ref, answer: "hide" })}>ไม่ส่งต่อ</Quiet>
            </div>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** Someone outside asking about a maker. It ends here: our team answers, and no maker's contact is ever passed on. */
function Inquiries() {
  const { world, act } = useWorld();
  const waiting = world.inquiries.filter((inquiry) => inquiry.state === "withStaff");
  if (!waiting.length) return null;
  return (
    <Part title="คำถามจากคนนอก">
      <ul className={styles.reading}>
        {waiting.map((inquiry) => (
          <li key={inquiry.id}>
            <p><b>{nickOf(world, inquiry.visitorId)}</b> ถามถึง{nickOf(world, inquiry.makerId)}</p>
            <blockquote>{inquiry.question}</blockquote>
            <Lead>ทีมงานตอบเอง ไม่ส่งช่องทางติดต่อของใครให้</Lead>
            <Quiet onClick={() => act("answerInquiry", { inquiryId: inquiry.id })}>ตอบแล้ว</Quiet>
          </li>
        ))}
      </ul>
    </Part>
  );
}

/** Our team's own page: every first meeting and every typed line passes here. */
export function StaffCheck() {
  const { world, me, become } = useWorld();
  if (!me?.canCheck) {
    return (
      <Frame>
        <Title>หน้านี้เป็นของ|ทีมงาน</Title>
        <Lead>ก่อนนักเรียนกับเจ้าของเรื่องจะได้เจอกัน ทีมงานดูที่นัด เวลา คนที่ไป และข้อความทุกครั้ง</Lead>
        <Primary onClick={() => become("nan")}>เป็นพี่แนน</Primary>
      </Frame>
    );
  }
  const waiting = world.requests.filter((request) => request.state === "checking");
  return (
    <Frame>
      <Title>{waiting.length ? "ตรวจก่อนให้เจอกัน" : "ไม่มีใครรอนัดเจอกัน"}</Title>
      {!waiting.length && <Lead>พอมีทีมขอไปหาใคร จะมาขึ้นตรงนี้ก่อนเสมอ</Lead>}
      {waiting.map((request) => <RequestCheck key={request.id} request={request} />)}
      <WordsToRead />
      <Inquiries />
    </Frame>
  );
}
