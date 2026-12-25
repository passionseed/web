"use client";

import { useState } from "react";
import type { Problem, Request } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { thaiDay } from "@/lib/next/world/dates";
import { whyNotText } from "@/lib/next/world/text";
import { nickOf, placeOf } from "@/lib/next/world/select";
import { meetChoices } from "@/lib/next/world/actions/partner";
import { annoyance, settingOf } from "@/lib/next/problems/content";
import { WHY_THIS, textOf } from "@/lib/next/problems/reasons";
import { Choices, Lead, Primary, Trouble, WordsField } from "../partner/parts";
import styles from "./problems.module.css";

/** Asking to take a problem: guess first, then why, then when. A held request comes back filled in. */
export function AskForm({ problem, again }: { problem: Problem; again?: Request }) {
  const { world, act } = useWorld();
  const [guess, setGuess] = useState(again?.guess.text ?? "");
  const [whyId, setWhy] = useState<string | null>(again?.whyId ?? null);
  const [ask, setAsk] = useState<"talk10" | "watch20">(again?.ask ?? "talk10");
  const [meetIndex, setMeet] = useState<string | null>(null);
  const [trouble, setTrouble] = useState("");
  const owner = nickOf(world, problem.ownerId);
  const atHome = annoyance(problem.kindId).setting === "home";
  const atSchool = settingOf(placeOf(world, problem.placeId)?.kind) === "school";
  const meets = meetChoices(world, problem);

  function send() {
    const result = act("askForProblem", {
      problemId: problem.id, guess, whyId: whyId!, whyLine: textOf(WHY_THIS, whyId!), ask, meet: meets[Number(meetIndex)],
    });
    setTrouble(result.ok ? "" : result.why);
  }

  return (
    <div className={styles.ask}>
      <WordsField label={`ก่อนไปเจอ${owner} เดาไว้ก่อนว่าเรื่องนี้เกิดเพราะอะไร`} placeholder="เช่น เพราะคนสั่งพร้อมกันหลายโต๊ะ"
        hint="ผิดก็ไม่เป็นไร เดี๋ยวได้รู้ว่าตรงไหนที่เราเข้าใจผิด" value={guess} problem={whyNotText(guess)} onChange={(text) => { setGuess(text); setTrouble(""); }} />
      <Choices legend="ทำไมถึงเป็นเรื่องนี้" value={whyId} options={WHY_THIS} onChange={setWhy} />
      {!atHome && (
        <Choices legend={"รอบแรกขออะไรก่อน"} value={ask} onChange={(id) => setAsk(id as "talk10")}
          options={[{ id: "talk10", text: "คุย 10 นาที" }, { id: "watch20", text: "ไปดูตอนทำงานจริง 20 นาที" }]} />
      )}
      <Choices legend={`${owner}ว่างช่วงนี้`} as="chips" value={meetIndex} onChange={setMeet}
        options={meets.map((meet, index) => ({ id: String(index), text: `${thaiDay(meet.date)} ${meet.time}` }))} />
      <Lead>{atHome ? "เรื่องในบ้านคุยออนไลน์เท่านั้น มีพี่ทีมงานอยู่ด้วย" : "ไปอย่างน้อย 2 คน มีพี่ทีมงานไปด้วย และบอกที่บ้านก่อนทุกครั้ง"}</Lead>
      {atSchool && <Lead>ที่โรงเรียนต้องผ่านครูที่ดูแลก่อน พี่ทีมงานเป็นคนคุยให้</Lead>}
      <Trouble>{trouble}</Trouble>
      <Primary disabled={guess.trim().length < 4 || whyNotText(guess) !== null || !whyId || meetIndex === null} onClick={send}>ส่งให้ทีมงานตรวจ</Primary>
    </div>
  );
}
