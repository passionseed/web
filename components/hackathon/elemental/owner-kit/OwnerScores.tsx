"use client";

import { useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { RUBRIC_NOTE } from "@/lib/hackathon/elemental/guidebook";
import { COMMENT_MAX, SCORE_FIELDS, scoreCriteria, type JudgeTeam, type ScoreField } from "@/lib/hackathon/elemental/final-score";

import { RULE, Tag } from "./kit-ui";

type Draft = Partial<Record<ScoreField, number>>;
type SignedLink = { o?: unknown; el?: unknown; s?: unknown };
type ElementInfo = Record<string, { th: string; color: string }>;

const soft = { fontWeight: 300, color: EL.creamSoft } as const;
const CHOICES = [1, 2, 3, 4, 5] as const;
const ANCHORS = [1, 3, 5] as const;

const timeTh = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });

function TeamCard({ team, locked, link, elements, onSaved }: { team: JudgeTeam; locked: boolean; link: SignedLink | null; elements: ElementInfo; onSaved: (id: string) => void }) {
  const [draft, setDraft] = useState<Draft>(team.mine?.scores ?? {});
  const [comment, setComment] = useState(team.mine?.comment ?? "");
  const [savedAt, setSavedAt] = useState<string | null>(team.mine?.updatedAt ?? null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const complete = SCORE_FIELDS.every((f) => draft[f] !== undefined);
  const el = elements[team.element];
  const accent = el?.color ?? EL.cream;

  async function save() {
    if (!complete || busy || locked) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/hackathon/elemental/final-scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId: team.id, scores: draft, comment, ...(link ? { link } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { savedAt?: string; error?: string };
      if (!res.ok || !data.savedAt) throw new Error(data.error || "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      setSavedAt(data.savedAt);
      setDirty(false);
      onSaved(team.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  const status = error ? null : dirty ? "ยังไม่ได้บันทึก" : savedAt ? `บันทึกแล้ว ${timeTh(savedAt)} น.` : "ยังไม่ได้ให้คะแนน";

  return (
    <section className="mt-10 pt-8" style={{ borderTop: RULE }} aria-labelledby={`team-${team.id}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`team-${team.id}`} className="text-[28px] leading-[1.2]" style={{ fontWeight: 300 }}>
          {team.label}
        </h2>
        <Tag color={accent}>{el?.th ?? team.element}</Tag>
      </div>
      {team.work.title && (
        <p className="mt-2 text-[20px]" style={{ fontWeight: 400 }}>
          {team.work.title}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {team.work.clipUrl ? (
          <a href={team.work.clipUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-4 text-[17px] underline-offset-4 hover:underline" style={{ border: `1px solid ${accent}`, color: EL.cream }}>
            ดูคลิป ↗
          </a>
        ) : (
          <span className="inline-flex min-h-11 items-center text-[17px]" style={soft}>
            {team.work.title || team.work.description || team.work.prototypeUrl ? "ไม่มีลิงก์คลิป" : "ยังไม่ส่งงาน"}
          </span>
        )}
        {team.work.prototypeUrl && (
          <a href={team.work.prototypeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center px-4 text-[17px] underline-offset-4 hover:underline" style={{ border: RULE, color: EL.cream }}>
            ลองใช้ผลงาน ↗
          </a>
        )}
      </div>
      {team.work.description && (
        <p className="mt-4 max-w-[680px] whitespace-pre-line break-words text-[17px] leading-[1.65]" style={soft}>
          {team.work.description}
        </p>
      )}

      <fieldset disabled={locked} className="mt-6 space-y-6">
        {scoreCriteria().map(({ field, criterion }) => (
          <div key={field} role="radiogroup" aria-label={`${criterion.name} ${criterion.points} คะแนน`}>
            <p className="text-[19px]" style={{ fontWeight: 400 }}>
              {criterion.name} <span style={{ fontFamily: EL_FONT.mono, fontSize: 14, color: EL.creamSoft }}>{criterion.points} คะแนน</span>
            </p>
            <p className="mt-1 text-[15px] leading-[1.55]" style={soft}>
              {criterion.what}
            </p>
            <ul className="mt-2 space-y-1 text-[14px] leading-[1.5]" style={soft}>
              {criterion.rubric.map((line, i) => (
                <li key={ANCHORS[i]}>
                  <span style={{ fontFamily: EL_FONT.mono, color: EL.cream }}>{ANCHORS[i]}</span> {line}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2">
              {CHOICES.map((n) => {
                const on = draft[field] === n;
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setDraft((d) => ({ ...d, [field]: n }));
                      setDirty(true);
                    }}
                    className="h-11 w-11 text-[18px] disabled:opacity-60"
                    style={{ fontFamily: EL_FONT.mono, border: on ? `2px solid ${accent}` : RULE, backgroundColor: on ? accent : "transparent", color: on ? EL.char : EL.cream }}
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <label className="block">
          <span className="text-[17px]">ความเห็น (ไม่บังคับ) ทีมงานเท่านั้นที่เห็น</span>
          <textarea
            value={comment}
            maxLength={COMMENT_MAX}
            rows={3}
            onChange={(e) => {
              setComment(e.target.value);
              setDirty(true);
            }}
            className="mt-2 block w-full max-w-[680px] bg-transparent px-3 py-2 text-[16px] leading-[1.5] outline-none"
            style={{ border: RULE, color: EL.cream, fontWeight: 300 }}
          />
        </label>
      </fieldset>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={save}
          disabled={!complete || busy || locked || (!dirty && savedAt !== null)}
          className="min-h-11 px-6 text-[17px] disabled:opacity-50"
          style={{ backgroundColor: EL.cream, color: EL.char, fontWeight: 400 }}
        >
          {busy ? "กำลังบันทึก…" : "บันทึกคะแนน"}
        </button>
        <span role="status" className="text-[16px]" style={{ color: dirty ? EL.flameLight : EL.creamSoft, fontWeight: 300 }}>
          {!complete && !locked ? "ให้คะแนนให้ครบ 4 ข้อก่อน" : status}
        </span>
      </div>
      {error && (
        <p className="mt-3 px-4 py-3 text-[16px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

export function OwnerScores({ teams, locked, link, elements }: { teams: JudgeTeam[]; locked: boolean; link: SignedLink | null; elements: ElementInfo }) {
  const [done, setDone] = useState(() => new Set(teams.filter((t) => t.mine).map((t) => t.id)));
  return (
    <div>
      {locked && (
        <p className="mt-6 max-w-[640px] px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="status">
          ทีมงานปิดการให้คะแนนแล้ว ดูคะแนนที่ให้ไว้ได้ แต่แก้ไม่ได้
        </p>
      )}
      <p className="mt-6 text-[16px]" style={{ ...soft, fontFamily: EL_FONT.mono }}>
        ให้คะแนนแล้ว {done.size} จาก {teams.length} ทีม · {RUBRIC_NOTE}
      </p>
      {teams.map((team) => (
        <TeamCard key={team.id} team={team} locked={locked} link={link} elements={elements} onSaved={(id) => setDone((s) => new Set(s).add(id))} />
      ))}
    </div>
  );
}
