"use client";

import { useState } from "react";
import type { Problem, Request } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";
import { thaiDay } from "@/lib/next/world/dates";
import { whyNotText } from "@/lib/next/world/text";
import { nickOf, placeOf } from "@/lib/next/world/select";
import { meetChoices } from "@/lib/next/world/actions/partner";
import { annoyance, settingOf } from "@/lib/next/problems/content";
import { makerGuide } from "@/lib/next/problems/guide";
import { WHY_THIS, textOf } from "@/lib/next/problems/reasons";
import { Choices, Lead, Missing, Primary, Trouble, WordsField } from "../partner/parts";
import styles from "./problems.module.css";

const OWN_GUESS = "own";

/** Asking to take a problem: guess first, then why, then when. A held request comes back filled in. */
export function AskForm({ problem, again }: { problem: Problem; again?: Request }) {
  const { world, act } = useWorld();
  const heard = makerGuide(problem).heard.slice(0, 3);
  const guesses = [...heard.map((text, index) => ({ id: String(index), text })), { id: OWN_GUESS, text: "เดาเอง" }];
  const [guessId, setGuessId] = useState<string | null>(again ? (guesses.find((item) => item.text === again.guess.text)?.id ?? OWN_GUESS) : null);
  const [own, setOwn] = useState(guessId === OWN_GUESS ? (again?.guess.text ?? "") : "");
  const guess = guessId === OWN_GUESS ? own : (heard[Number(guessId ?? -1)] ?? "");
  const [whyId, setWhy] = useState<string | null>(again?.whyId ?? null);
  const [ask, setAsk] = useState<"talk10" | "watch20">(again?.ask ?? "talk10");
  const [meetIndex, setMeet] = useState<string | null>(null);
  const [trouble, setTrouble] = useState("");
  const owner = nickOf(world, problem.ownerId);
  const atHome = annoyance(problem.kindId).setting === "home";
  const atSchool = settingOf(placeOf(world, problem.placeId)?.kind) === "school";
  const meets = meetChoices(world, problem);

  let missing = "";
  if (guess.trim().length < 4 || whyNotText(guess) !== null) missing = "ยังขาดที่เดาไว้";
  else if (!whyId) missing = "ยังไม่ได้บอกว่าทำไมถึงเป็นเรื่องนี้";
  else if (meetIndex === null) missing = `เหลือเลือกวันที่จะไปหา${owner}`;

  function send() {
    const result = act("askForProblem", {
      problemId: problem.id, guess, whyId: whyId!, whyLine: textOf(WHY_THIS, whyId!), ask, meet: meets[Number(meetIndex)],
    });
    setTrouble(result.ok ? "" : result.why);
  }

  return (
    <div className={styles.ask}>
      <Choices legend={`ก่อนไปเจอ${owner} เดาไว้ก่อนว่าเพราะอะไร`} value={guessId} options={guesses} onChange={setGuessId} />
      {guessId === OWN_GUESS && (
        <WordsField label="เดาว่า" placeholder="เช่น เพราะคนสั่งพร้อมกันหลายโต๊ะ" value={own} problem={whyNotText(own)} onChange={(text) => { setOwn(text); setTrouble(""); }} />
      )}
      <Lead>ผิดก็ไม่เป็นไร เดี๋ยวได้รู้ว่าตรงไหนที่เราเข้าใจผิด</Lead>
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
      <Missing>{missing}</Missing>
      <Primary disabled={Boolean(missing)} onClick={send}>ส่งให้ทีมงานตรวจ</Primary>
    </div>
  );
}
