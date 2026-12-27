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
import { LADDER, LADDER_COPY, LOG_LINES, NOT_YET, PROOFS } from "@/lib/content/shift-high/voyage";
import { closeLoop, type LandingDraft, LINE_MAX, loopNumber, openLoop } from "@/lib/shift-high/voyage";
import { VOYAGE_ROUTES } from "@/lib/shift-high/voyageRoutes";

import v from "./voyage.module.css";
import { useVoyage, useVoyageDraft } from "./VoyageProvider";

const ASKS = ["proof", "did", "firstNo", "changed"] as const;
type Ask = (typeof ASKS)[number];
type Draft = LandingDraft & { at: Ask | typeof LOOK | null };
const EMPTY: Draft = { proof: null, did: "", firstNo: null, changed: "", at: null };

/** What is missing on a screen. Praise and an empty hand never close a loop. DRAFT */
function gapAt(draft: LandingDraft, at: Ask): string | null {
  switch (at) {
    case "proof":
      if (draft.proof === "praise" || draft.proof === "nobody") return NOT_YET[draft.proof];
      return draft.proof ? null : "เลือก 1 ข้อ";
    case "did":
      return draft.did.trim() ? null : "เขียนสิ่งที่เขาทำหรือเล่า 1 อย่าง";
    case "firstNo":
      return draft.firstNo ? null : "เลือก 1 ข้อ";
    case "changed":
      return draft.changed.trim() ? null : "เขียนสั้นๆ 1 บรรทัด";
  }
}

/** Closing a loop: what a real person did or said, the first question still answered no, then what the team changes. */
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
      router.push(VOYAGE_ROUTES.sky);
    };
    return (
      <div className={s.form}>
        <p className={s.soft}>{`รอบที่ ${n} ในบันทึก`}</p>
        <h1 className={m.title}>{loop.question}</h1>
        <ul className={w.look}>
          <LookRow label={LOG_LINES.guess} text={loop.guess} onEdit={() => router.push(VOYAGE_ROUTES.plan)} />
          <LookRow label={LOG_LINES.did} text={draft.did} onEdit={() => go("did")} />
          <LookRow label={LOG_LINES.changed} text={draft.changed} onEdit={() => go("changed")} />
        </ul>
        <button type="button" className={s.main} onClick={close}>
          {`ปิดรอบที่ ${n}`}
        </button>
      </div>
    );
  }

  const place = ASKS.indexOf(at);
  const words: Record<Ask, { ask: string; under?: string }> = {
    proof: { ask: "ได้อะไรกลับมา" },
    did: { ask: draft.proof === "saw" ? "เขาทำอะไร" : "เขาเล่าว่าอะไร", under: `เราเดาไว้ว่า ${loop.guess}` },
    firstNo: { ask: LADDER_COPY.ask, under: LADDER_COPY.under },
    changed: { ask: "ทีมเลยเปลี่ยนอะไร", under: "ไม่เปลี่ยนก็ได้ บอกว่าเพราะอะไร" },
  };
  const picks = at === "proof" || at === "firstNo";
  const blocked = at === "proof" && draft.proof !== null ? gapAt(draft, "proof") : null;
  return (
    <AskScreen
      key={at}
      ask={words[at].ask}
      under={words[at].under}
      place={place}
      count={ASKS.length}
      home={{ href: VOYAGE_ROUTES.loop, label: "รอบนี้" }}
      onBack={() => go(ASKS[place - 1] ?? at)}
      gap={gapAt(draft, at)}
      onNext={() => answer({})}
      next={picks ? null : undefined}
    >
      {at === "proof" && <Picks options={PROOFS} chosen={draft.proof} onPick={(proof) => answer({ proof })} />}
      {blocked && (
        <p className={v.notYet} role="status">
          {blocked}
          <Link className={s.link} href={draft.proof === "nobody" ? VOYAGE_ROUTES.plan : VOYAGE_ROUTES.planet(1)}>
            {draft.proof === "nobody" ? "เปลี่ยนคนหรือวัน" : "ดูวิธีถาม"}
          </Link>
        </p>
      )}
      {at === "did" && <LineBox aria-label={words.did.ask} rows={3} max={LINE_MAX} placeholder="ไม่ใส่ชื่อเขา" value={draft.did} onChange={(e) => setDraft({ did: e.target.value })} />}
      {at === "firstNo" && <Picks options={[...LADDER, { value: "none", label: LADDER_COPY.none }]} chosen={draft.firstNo} onPick={(firstNo) => answer({ firstNo })} />}
      {at === "changed" && <LineBox aria-label={words.changed.ask} rows={3} max={LINE_MAX} value={draft.changed} onChange={(e) => setDraft({ changed: e.target.value })} />}
    </AskScreen>
  );
}
