"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { AskScreen, LookRow, Picks } from "@/components/shift/high/loop/Ask";
import { askFlow, LOOK } from "@/components/shift/high/loop/askFlow";
import { LineBox } from "@/components/shift/high/loop/LineBox";
import s from "@/components/shift/high/loop/loop.module.css";
import { Back } from "@/components/shift/high/loop/LoopShell";
import w from "@/components/shift/high/loop/send.module.css";
import m from "@/components/shift/high/map/map.module.css";
import { LOG_LINES, NO_RESULTS, NOT_YET, type Proof, RESULT_UNDER, RESULTS } from "@/lib/content/shift-high/voyage";
import { PEOPLE_COPY } from "@/lib/content/shift-high/voyage-skills";
import { closeLoop, haveMet, isCount, type LandingDraft, LINE_MAX, loopNumber, openLoop, PEOPLE_MAX } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import { FixedRow } from "./LoopEntry";
import v from "./voyage.module.css";
import { useVoyage, useVoyageDraft } from "./VoyageProvider";

const ASKS = ["proof", "people", "did", "think"] as const;
type Ask = (typeof ASKS)[number];
type Draft = LandingDraft & { at: Ask | typeof LOOK | null };
const EMPTY: Draft = { proof: null, people: 0, did: "", think: "", at: null };

/** What is missing on a screen. DRAFT */
function gapAt(draft: LandingDraft, at: Ask): string | null {
  switch (at) {
    case "proof":
      if (draft.proof === null) return "เลือก 1 ข้อ";
      return draft.proof === "result" ? null : NOT_YET[draft.proof];
    case "people":
      return isCount(draft.people) ? null : PEOPLE_COPY.gap;
    case "did":
      return draft.did.trim() ? null : "เขียนสิ่งที่เขาทำหรือเล่า 1 อย่าง";
    case "think":
      return draft.think.trim() ? null : "เขียนสั้นๆ 1 บรรทัด";
  }
}

/** Closing a loop: the result of what the team chose to do, then what it thinks now. */
export function LandLoop() {
  const { mine: team, update } = useVoyage();
  const router = useRouter();
  const n = loopNumber(team);
  const loop = openLoop(team);
  const [draft, setDraft] = useVoyageDraft<Draft>(`land:${team.id}:${n}`, EMPTY);
  const { at, go, answer } = askFlow<LandingDraft, Ask>({ draft, setDraft, asksFor: () => [...ASKS], gapAt, extras: [] });
  if (!loop) return <Back href={VOYAGE_ROUTES.sky}>ท้องฟ้าของทีม</Back>;

  if (at === LOOK) {
    const close = () => {
      update(team.id, (old) => closeLoop(old, draft));
      router.push(VOYAGE_ROUTES.landed);
    };
    return (
      <div className={s.form}>
        <p className={s.soft}>{`รอบที่ ${n} ในบันทึก`}</p>
        <h1 className={m.title}>{loop.question}</h1>
        <ul className={w.look}>
          <FixedRow label={LOG_LINES.guess} text={loop.guess} />
          <LookRow label={LOG_LINES.did[loop.way]} text={draft.did} onEdit={() => go("did")} />
          <LookRow label={PEOPLE_COPY.row} text={`${draft.people} คน`} onEdit={() => go("people")} />
          <LookRow label={LOG_LINES.think} text={draft.think} onEdit={() => go("think")} />
        </ul>
        <button type="button" className={s.main} onClick={close}>
          {`ปิดรอบที่ ${n}`}
        </button>
      </div>
    );
  }

  /** Whoever came here without the loop page's button has met them too, once there is a result. */
  const pickProof = (proof: Proof) => {
    if (proof === "result") update(team.id, haveMet);
    answer({ proof });
  };
  const place = ASKS.indexOf(at);
  const words: Record<Ask, { ask: string; under?: string }> = {
    proof: { ask: "ได้อะไรกลับมา", under: loop.way === "build" ? RESULT_UNDER : undefined },
    people: { ask: loop.circle === "post" ? PEOPLE_COPY.ask.post : PEOPLE_COPY.ask.met, under: PEOPLE_COPY.under },
    did: { ask: loop.way === "ask" ? "เขาเล่าว่าอะไร" : "เขาทำอะไร" },
    think: { ask: "ตอนนี้เราเลยคิดว่าอะไร", under: "เดาถูกหรือเดาผิดก็ได้" },
  };
  const results: { value: Proof; label: string }[] = [{ value: "result", label: RESULTS[loop.way] }, ...NO_RESULTS];
  const blocked = at === "proof" && draft.proof !== null ? gapAt(draft, "proof") : null;
  return (
    <AskScreen
      key={at}
      ask={words[at].ask}
      under={words[at].under}
      above={at === "did" ? <Guessed text={loop.guess} /> : undefined}
      place={place}
      count={ASKS.length}
      home={{ href: VOYAGE_ROUTES.loop, label: "รอบนี้" }}
      onBack={() => go(ASKS[place - 1] ?? at)}
      gap={gapAt(draft, at)}
      onNext={() => answer({})}
      next={at === "proof" || (at === "people" && draft.people <= FEW) ? null : undefined}
    >
      {at === "proof" && <Picks options={results} chosen={draft.proof} onPick={pickProof} />}
      {blocked && (
        <p className={v.notYet} role="status">
          {blocked}
          <Link className={s.link} href={draft.proof === "praise" ? VOYAGE_ROUTES.planet(1) : VOYAGE_ROUTES.plan}>
            {draft.proof === "praise" ? "ดูวิธีถาม" : "เปลี่ยนคน วัน หรือวิธี"}
          </Link>
        </p>
      )}
      {at === "people" && <PickCount count={draft.people} onPick={(people) => answer({ people })} onWrite={(people) => setDraft({ people })} />}
      {at === "did" && <LineBox aria-label={words.did.ask} rows={3} max={LINE_MAX} placeholder="ไม่ใส่ชื่อเขา" value={draft.did} onChange={(e) => setDraft({ did: e.target.value })} />}
      {at === "think" && <LineBox aria-label={words.think.ask} rows={3} max={LINE_MAX} value={draft.think} onChange={(e) => setDraft({ think: e.target.value })} />}
    </AskScreen>
  );
}

/** One tap for a few people. A post may bring more, so a larger number can be written. */
const FEW = 10;
function PickCount({ count, onPick, onWrite }: { count: number; onPick: (count: number) => void; onWrite: (count: number) => void }) {
  return (
    <>
      <div className={v.count} role="group" aria-labelledby="ask">
        {Array.from({ length: FEW }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-pressed={count === n} onClick={() => onPick(n)}>
            {n}
          </button>
        ))}
      </div>
      <label className={v.more}>
        {PEOPLE_COPY.more}
        <input type="number" inputMode="numeric" min={FEW + 1} max={PEOPLE_MAX} value={count > FEW ? count : ""} onChange={(e) => onWrite(Math.min(PEOPLE_MAX, Math.max(0, Math.floor(Number(e.target.value)))))} />
      </label>
    </>
  );
}

/** What the team wrote before it went, right above what happened: the two read as one comparison. */
function Guessed({ text }: { text: string }) {
  return (
    <p className={v.guessed}>
      <small>{`ก่อนไป ${LOG_LINES.guess}`}</small>
      {text}
    </p>
  );
}
