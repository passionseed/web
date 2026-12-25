"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useWorld } from "@/lib/next/world/store";
import { placeOf } from "@/lib/next/world/select";
import { whyNotText } from "@/lib/next/world/text";
import type { DayPart } from "@/lib/next/types";
import { OWN_ANNOYANCE_ID, SETTINGS, annoyance, annoyancesFor, settingOf, type Setting } from "@/lib/next/problems/content";
import {
  EMPTY_DRAFT, FREE_TIMES, STEPS, allowedStep, costWords, loadDraft, oftenWords, saveDraft, stepDone, titleOf, todayOf,
  type ProblemDraft, type Step,
} from "@/lib/next/problems/draft";
import { DAY_LETTERS, thaiDays } from "@/lib/next/problems/count";
import { QUIET, Choices, Frame, Lead, Missing, Part, Primary, Quiet, Title, Trouble, WordsField } from "./parts";
import { PostedProblem } from "./PostedProblem";
import { UseToday } from "./UseToday";
import parts from "./parts.module.css";
import styles from "./putUp.module.css";

type Change = (patch: Partial<ProblemDraft>) => void;
interface StepProps {
  draft: ProblemDraft;
  change: Change;
  go: (step: Step) => void;
}

const asOptions = (values: number[], unit: string, none: string) =>
  values.map((value) => ({ id: String(value), text: value === 0 ? none : `${value.toLocaleString("en-US")} ${unit}` }));

function PickStep({ draft, change, go, home }: StepProps & { home: Setting }) {
  const [setting, setSetting] = useState<Setting>(draft.kindId && draft.kindId !== OWN_ANNOYANCE_ID ? annoyance(draft.kindId).setting : home);
  // Coming back to words already typed: they open above the list, not under it.
  const [hadTyped] = useState(draft.kindId === OWN_ANNOYANCE_ID);
  const [typing, setTyping] = useState(hadTyped);
  const pick = (kindId: string) => {
    change({ kindId, ...(kindId === draft.kindId ? {} : { todayId: null, todayText: "" }) });
    go("tool");
  };
  const own = (
    <div className={styles.own}>
      <WordsField label="เรื่องอะไร" placeholder="เช่น ลูกค้าลืมร่มไว้ทุกวันฝนตก" value={draft.ownTitle} max={90}
        hint="กดไมค์ที่แป้นพิมพ์แล้วพูดก็ได้" problem={whyNotText(draft.ownTitle)} onChange={(ownTitle) => change({ ownTitle })} />
      <Primary disabled={draft.ownTitle.trim().length < 4 || whyNotText(draft.ownTitle) !== null} onClick={() => pick(OWN_ANNOYANCE_ID)}>ต่อไป</Primary>
    </div>
  );
  return (
    <>
      <Title>เรื่องไหนกวนใจ|ทุกอาทิตย์</Title>
      {hadTyped && own}
      <Choices legend="ที่ไหน" hideLegend as="chips" value={setting} onChange={(id) => setSetting(id as Setting)}
        options={SETTINGS.map(({ id, label }) => ({ id, text: label }))} />
      <ul className={styles.list}>
        {annoyancesFor(setting).map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => pick(item.id)}>{item.label}</button>
          </li>
        ))}
        <li>
          <button type="button" aria-expanded={typing} onClick={() => setTyping(!typing)}>เรื่องอื่น พิมพ์เอง</button>
        </li>
      </ul>
      {typing && !hadTyped && own}
    </>
  );
}

function ToolStep({ draft, go }: StepProps) {
  const item = annoyance(draft.kindId ?? OWN_ANNOYANCE_ID);
  return (
    <>
      <Title>{`${item.tool.name} |เอาไปใช้วันนี้ได้เลย`}</Title>
      <UseToday key={item.id} annoyance={item} />
      <Part title="อยากแก้เรื่องนี้ให้จบไหม">
        <Lead>ตอบอีก 3 ข้อ แล้วเรื่องนี้จะไปอยู่ในย่าน ให้ทีมนักเรียนที่อยากช่วยมาเห็น</Lead>
        <Link href="/next/partner" className={QUIET}>เอาแค่นี้ก่อน</Link>
      </Part>
      <div className={styles.foot}><Primary onClick={() => go("often")}>ให้ทีมมาช่วยเรื่องนี้</Primary></div>
    </>
  );
}

function OftenStep({ draft, change, go }: StepProps) {
  const toggle = (day: number) => change({ days: draft.days.includes(day) ? draft.days.filter((item) => item !== day) : [...draft.days, day] });
  const everyDay = draft.days.length === 7;
  const oftenMissing = !draft.days.length ? "เลือกวันก่อน" : !draft.timesPerDay && "เหลือเลือกว่าวันละกี่ครั้ง";
  return (
    <>
      <Title>เจอวันไหนบ้าง</Title>
      <div className={styles.week} role="group" aria-label="วันที่เจอ">
        {[1, 2, 3, 4, 5, 6, 0].map((day) => (
          <button key={day} type="button" aria-pressed={draft.days.includes(day)} aria-label={thaiDays([day])} onClick={() => toggle(day)}>
            {DAY_LETTERS[day]}
          </button>
        ))}
        <button type="button" aria-pressed={everyDay} onClick={() => change({ days: everyDay ? [] : [0, 1, 2, 3, 4, 5, 6] })}>ทุกวัน</button>
      </div>
      <Choices legend="วันหนึ่งเจอกี่ครั้ง" as="chips" value={draft.timesPerDay === null ? null : String(draft.timesPerDay)}
        onChange={(id) => change({ timesPerDay: Number(id) })} options={asOptions([1, 2, 3, 5, 10, 20], "ครั้ง", "")} />
      <Lead>กะเอาก็ได้ เดี๋ยวค่อยนับจริง</Lead>
      <div className={styles.foot}><Missing>{oftenMissing}</Missing><Primary disabled={!stepDone(draft, "often")} onClick={() => go("cost")}>ต่อไป</Primary></div>
    </>
  );
}

function CostStep({ draft, change, go }: StepProps) {
  return (
    <>
      <Title>แต่ละครั้ง|เสียอะไรไปบ้าง</Title>
      <Choices legend="เสียเวลา" as="chips" value={draft.minutesEach === null ? null : String(draft.minutesEach)}
        onChange={(id) => change({ minutesEach: Number(id) })} options={asOptions([0, 5, 10, 15, 30, 60], "นาที", "ไม่เสียเวลา")} />
      <Choices legend="เสียเงิน" as="chips" value={draft.bahtEach === null ? null : String(draft.bahtEach)}
        onChange={(id) => change({ bahtEach: Number(id) })} options={asOptions([0, 20, 50, 100, 300, 500], "บาท", "ไม่เสียเงิน")} />
      <div className={styles.foot}><Missing>{!stepDone(draft, "cost") && "เลือกทั้งเวลากับเงิน หรือข้ามไปก่อนก็ได้"}</Missing><Primary disabled={!stepDone(draft, "cost")} onClick={() => go("today")}>ต่อไป</Primary></div>
      <Quiet onClick={() => { change({ minutesEach: draft.minutesEach ?? 0, bahtEach: draft.bahtEach ?? 0 }); go("today"); }}>ไม่แน่ใจ ข้ามไปก่อน</Quiet>
    </>
  );
}

function TodayStep({ draft, change, go }: StepProps) {
  const item = annoyance(draft.kindId ?? OWN_ANNOYANCE_ID);
  return (
    <>
      <Title>ตอนนี้ทำยังไงอยู่</Title>
      <Choices legend="ตอนนี้ทำยังไงอยู่" hideLegend value={draft.todayId} onChange={(todayId) => change({ todayId })}
        options={[...item.today, { id: "typed", text: "อย่างอื่น" }]} />
      {draft.todayId === "typed" && (
        <WordsField label="ทำยังไง" value={draft.todayText} max={80} problem={whyNotText(draft.todayText)} onChange={(todayText) => change({ todayText })} />
      )}
      <WordsField label="ครั้งล่าสุดเกิดอะไรขึ้น (ไม่ใส่ก็ได้)" placeholder="เมื่อวานเที่ยง โต๊ะ 4 ได้ก๋วยเตี๋ยวของโต๊ะ 7"
        hint="ไม่ต้องใส่ชื่อหรือเบอร์ใคร ทีมงานอ่านก่อนส่งต่อ" value={draft.ownWords} max={160} rows={3} problem={whyNotText(draft.ownWords)}
        onChange={(ownWords) => change({ ownWords })} />
      <div className={styles.foot}><Missing>{!stepDone(draft, "today") && "เลือกสักข้อที่ใกล้ที่สุด"}</Missing><Primary disabled={!stepDone(draft, "today") || whyNotText(draft.ownWords) !== null} onClick={() => go("check")}>ต่อไป</Primary></div>
    </>
  );
}

function CheckStep({ draft, change, go, onPost, trouble }: StepProps & { onPost: () => void; trouble: string }) {
  const free = (id: DayPart) => change({ freeTimes: draft.freeTimes.includes(id) ? draft.freeTimes.filter((item) => item !== id) : [...draft.freeTimes, id] });
  const row = (step: Step, words: string, before: string) => (
    <p>{before} <button type="button" onClick={() => go(step)} aria-label={`แก้: ${words}`}>{words}</button></p>
  );
  return (
    <>
      <Title>เราเข้าใจถูกไหม</Title>
      <div className={styles.readBack}>
        {row("pick", draft.kindId === OWN_ANNOYANCE_ID ? titleOf(draft) : annoyance(draft.kindId ?? "").happens, "")}
        {row("often", oftenWords({ days: draft.days, timesPerDay: draft.timesPerDay ?? 0 }), "เจอ")}
        {row("cost", costWords({ minutesEach: draft.minutesEach ?? 0, bahtEach: draft.bahtEach ?? 0 }), "แต่ละครั้ง")}
        {row("today", todayOf(draft), "ตอนนี้")}
        {draft.ownWords.trim() && <blockquote><button type="button" onClick={() => go("today")} aria-label={`แก้: ${draft.ownWords.trim()}`}>{draft.ownWords.trim()}</button></blockquote>}
      </div>
      <Lead>ตรงไหนไม่ใช่ แตะที่คำนั้นได้เลย</Lead>
      <fieldset className={parts.choices}>
        <legend className={parts.legend}>ถ้ามีทีมนักเรียนอยากมาคุย 10 นาที สะดวกช่วงไหน</legend>
        <div className={parts.chips}>
          {FREE_TIMES.map((time) => (
            <label key={time.id} className={parts.chip}>
              <input type="checkbox" className="sr-only" checked={draft.freeTimes.includes(time.id)} onChange={() => free(time.id)} />
              <span>{time.text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Trouble>{trouble}</Trouble>
      <div className={styles.foot}><Missing>{!stepDone(draft, "check") && "เลือกช่วงที่สะดวกก่อน"}</Missing><Primary disabled={!stepDone(draft, "check")} onClick={onPost}>ใช่ ลงเรื่องนี้เลย</Primary></div>
      <Lead>ทีมงานคุยกับทีมนักเรียนก่อนทุกครั้ง ไม่มีใครมาหาโดยที่คุณยังไม่ตกลง</Lead>
    </>
  );
}

const BACK = { href: "/next", label: "กลับไปที่ย่าน" };
const NUMBERED: Step[] = ["often", "cost", "today"];

/** Telling the town about a problem: something useful first, then three questions. */
export function PutUpProblem() {
  const { world, me, act, ready } = useWorld();
  const router = useRouter();
  const search = useSearchParams();
  const [draft, setDraft] = useState<ProblemDraft>(EMPTY_DRAFT);
  const [loaded, setLoaded] = useState(false);
  const [trouble, setTrouble] = useState("");
  const [postedId, setPostedId] = useState<string | null>(null);

  const meId = me?.id ?? "";
  useEffect(() => {
    if (!ready) return;
    setDraft(loadDraft(meId));
    setLoaded(true);
  }, [ready, meId]);

  const wanted = STEPS.find((step) => step === search.get("step")) ?? "pick";
  const step = allowedStep(draft, wanted);
  const home = useMemo(() => settingOf(placeOf(world, me?.placeId)?.kind), [world, me?.placeId]);

  const change: Change = (patch) => {
    setTrouble("");
    setDraft((now) => {
      const next = { ...now, ...patch };
      saveDraft(meId, next);
      return next;
    });
  };
  // Each step is a real page in the phone's history, so Back goes to the last question.
  const go = (next: Step) => {
    router.push(`/next/partner/new?step=${next}`, { scroll: true });
  };

  function post() {
    const result = act("postProblem", {
      kindId: draft.kindId ?? OWN_ANNOYANCE_ID, title: titleOf(draft), days: draft.days, timesPerDay: draft.timesPerDay ?? 1,
      minutesEach: draft.minutesEach ?? 0, bahtEach: draft.bahtEach ?? 0, today: todayOf(draft), freeTimes: draft.freeTimes,
      ownWords: draft.ownWords.trim() || undefined, tipId: draft.tipId,
    });
    if (!result.ok) {
      setTrouble(result.why);
      return;
    }
    saveDraft(meId, null);
    setPostedId(result.id ?? null);
    window.scrollTo({ top: 0 });
  }

  if (!loaded) return <Frame back={BACK}><div style={{ minHeight: 420 }} /></Frame>;
  if (postedId) return <Frame back={BACK}><PostedProblem problemId={postedId} /></Frame>;

  const props = { draft, change, go };
  const number = NUMBERED.indexOf(step);
  return (
    <Frame back={BACK}>
      {number >= 0 && <p className={styles.count}>ข้อ {number + 1} จาก 3</p>}
      <div className={styles.step} key={step}>
        {step === "pick" && <PickStep {...props} home={home} />}
        {step === "tool" && <ToolStep {...props} />}
        {step === "often" && <OftenStep {...props} />}
        {step === "cost" && <CostStep {...props} />}
        {step === "today" && <TodayStep {...props} />}
        {step === "check" && <CheckStep {...props} onPost={post} trouble={trouble} />}
      </div>
    </Frame>
  );
}
