"use client";

import { useState, type ReactNode } from "react";

import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { mentorDayLabel } from "@/lib/elemental/core/mentor";
import { MENTOR_DAY_LABELS, type MentorDate } from "@/lib/hackathon/elemental/owner-mentor";
import {
  OWNER_QA_ROLE_DETAIL,
  QA_DATES,
  QA_MINUTES,
  qaLengthLabel,
  qaPartsOf,
  qaRangeLabel,
  qaStartTaken,
  qaStartTimes,
  qaTimeLabel,
  type OwnerQaState,
  type QaMinutes,
} from "@/lib/hackathon/elemental/owner-qa";

const API = "/api/hackathon/elemental/owner-qa/link";
const G = EL_GROUND;

type Draft = { date: MentorDate; time: string; minutes: QaMinutes };
export type QaLinkParams = { o: string; el?: string; n?: string; s: string };

function draftFrom(session: OwnerQaState["session"]): Draft {
  if (!session) return { date: QA_DATES[0], time: "", minutes: 60 };
  const { date, time } = qaPartsOf(session.startsAt);
  return { date: (QA_DATES as readonly string[]).includes(date) ? (date as MentorDate) : QA_DATES[0], time, minutes: session.minutes };
}

function Choice({ on, disabled, onClick, label, children }: { on: boolean; disabled?: boolean; onClick: () => void; label?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-[60px] flex-col items-center justify-center px-2 py-2 text-[18px] leading-tight disabled:cursor-not-allowed"
      style={{
        background: on ? G.action : disabled ? G.ruleSoft : "transparent",
        color: on ? G.actionInk : disabled ? G.fine : G.text,
        border: `1px solid ${on ? G.action : disabled ? G.ruleSoft : G.outline}`,
        fontWeight: on ? 500 : 400,
      }}
    >
      {children}
    </button>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-[20px]" style={{ fontWeight: 500 }}>
        {n}. {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/**
 * The page behind an org's signed Q&A link (owner-qa-link.ts): one group
 * Q&A, picked in three big steps (length, day, start time), with times other
 * owners took crossed out. Made for phones and for owners who don't use the
 * owner page: no login, one button to save. Copy reuses the owner page's
 * approved lines where it can.
 */
export function QaLinkPicker({ link, name, initial }: { link: QaLinkParams; name: string; initial: OwnerQaState }) {
  const [state, setState] = useState<OwnerQaState>(initial);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial.session));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  const saved = state.session;
  const taken = state.taken;
  const dirty = !saved || saved.startsAt !== `${draft.date}T${draft.time}:00+07:00` || saved.minutes !== draft.minutes;
  const draftTaken = draft.time !== "" && qaStartTaken(draft.date, draft.time, draft.minutes, taken);
  const canSave = !busy && dirty && draft.time !== "" && !draftTaken;
  const closesOn = mentorDayLabel(ELEMENTAL.registrationClosesOn);

  function saveLabel(): string {
    if (busy) return "กำลังบันทึก";
    if (draft.time) return `บันทึก ${MENTOR_DAY_LABELS[draft.date].day} ${MENTOR_DAY_LABELS[draft.date].date} ${qaRangeLabel(draft.time, draft.minutes)}`;
    if (saved && !justSaved) return "เลือกเวลาเริ่มใหม่";
    return "เลือกเวลาเริ่มก่อน";
  }

  function set(patch: Partial<Draft>) {
    setJustSaved(false);
    setError(null);
    setDraft((d) => {
      const next = { ...d, ...patch };
      // A 1-hour session can't start at 20:30, and a time taken on the new day or length is cleared.
      if (next.time && (!qaStartTimes(next.minutes).includes(next.time) || qaStartTaken(next.date, next.time, next.minutes, taken))) next.time = "";
      return next;
    });
  }

  async function save() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...link, ...draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (Array.isArray(data.taken)) setState((s) => ({ ...s, taken: data.taken }));
        throw new Error(typeof data.error === "string" && data.error !== "forbidden" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      }
      setState(data as OwnerQaState);
      setJustSaved(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-[560px] px-5 pb-40 pt-8" data-qa-link="ok">
      <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
        Elemental Hackathon
      </p>
      <h1 className="mt-2 text-[34px] leading-[1.2]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        เลือกเวลา Q&A
      </h1>
      <p className="mt-1 text-[20px]" style={{ fontWeight: 500 }}>
        {name}
      </p>
      <p className="mt-3 text-[17px] leading-[1.6]" style={{ color: G.secondary, fontWeight: 300 }}>
        {OWNER_QA_ROLE_DETAIL} เข้าทาง Google Meet
      </p>

      {saved && (
        <div className="mt-6 px-4 py-4" style={{ border: `2px solid ${G.action}` }} role="status">
          <p className="text-[16px]" style={{ color: G.secondary }}>
            เวลาของคุณ{justSaved ? " · บันทึกแล้ว" : ""}
          </p>
          <p className="mt-1 text-[24px] leading-[1.35]" style={{ fontWeight: 500 }}>
            {qaTimeLabel(saved)}
          </p>
          <p className="text-[17px]" style={{ color: G.secondary }}>
            {qaLengthLabel(saved.minutes)}
          </p>
          {state.meetUrl ? (
            <a
              href={state.meetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex min-h-[56px] items-center justify-center text-[18px]"
              style={{ background: G.action, color: G.actionInk, fontWeight: 500 }}
            >
              เข้า Google Meet
            </a>
          ) : null}
          {state.meetUrl ? (
            <p className="mt-2 text-[16px] leading-[1.55]" style={{ color: G.secondary }}>
              เปิดลิงก์แล้วกด ขอเข้าร่วม (Ask to join) รอทีมงานกดรับสักครู่
            </p>
          ) : (
            <p className="mt-3 text-[17px] leading-[1.55]" style={{ color: G.secondary }}>
              ทีมงานจะใส่ลิงก์ Google Meet ที่นี่ก่อนวันจริง
            </p>
          )}
          {state.host && (
            <p className="mt-2 text-[16px]" style={{ color: G.secondary }}>
              ทีมงานที่ดูแล: {state.host}
            </p>
          )}
          {state.googleCalendarUrl && (
            <a
              href={state.googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex min-h-[52px] items-center justify-center text-[17px]"
              style={{ border: `1px solid ${G.outline}`, color: G.text }}
            >
              เพิ่มลง Google Calendar
            </a>
          )}
        </div>
      )}

      {state.open ? (
        <>
          <p className="mt-8 text-[17px] leading-[1.55]" style={{ color: G.secondary }}>
            {saved ? "เปลี่ยนเวลาได้" : "เลือกเวลาได้"}ถึงสิ้นวัน {closesOn} ช่องที่ขีดฆ่ามีเจ้าของโจทย์คนอื่นเลือกแล้ว
          </p>

          <Step n={1} title="ความยาว">
            <div className="grid grid-cols-2 gap-2">
              {QA_MINUTES.map((m) => (
                <Choice key={m} on={draft.minutes === m} onClick={() => set({ minutes: m })}>
                  {qaLengthLabel(m)}
                </Choice>
              ))}
            </div>
          </Step>

          <Step n={2} title="วัน">
            <div className="grid grid-cols-2 gap-2">
              {QA_DATES.map((d) => (
                <Choice key={d} on={draft.date === d} onClick={() => set({ date: d })}>
                  {MENTOR_DAY_LABELS[d].day} {MENTOR_DAY_LABELS[d].date}
                </Choice>
              ))}
            </div>
          </Step>

          <Step n={3} title="เวลาเริ่ม">
            <div className="grid grid-cols-3 gap-2" style={{ fontFamily: EL_FONT.mono }}>
              {qaStartTimes(draft.minutes).map((t) => {
                const off = qaStartTaken(draft.date, t, draft.minutes, taken);
                const range = qaRangeLabel(t, draft.minutes);
                return (
                  <Choice key={t} on={draft.time === t} disabled={off} onClick={() => set({ time: t })} label={off ? `${range} มีคนเลือกแล้ว` : range}>
                    <span style={{ textDecoration: off ? "line-through" : undefined }}>{t}</span>
                    <span className="text-[13px]" style={{ fontFamily: EL_FONT.body, opacity: 0.8 }}>
                      {off ? "ไม่ว่าง" : `ถึง ${range.slice(-5)}`}
                    </span>
                  </Choice>
                );
              })}
            </div>
          </Step>

          <div className="fixed inset-x-0 bottom-0 z-10 px-5 pb-5 pt-3" style={{ background: G.bg, borderTop: `1px solid ${G.rule}` }}>
            <div className="mx-auto max-w-[560px]">
              {error && (
                <p className="mb-2 text-[17px]" style={{ color: G.error, fontWeight: 500 }} role="alert">
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={save}
                disabled={!canSave}
                aria-busy={busy}
                className="min-h-[60px] w-full px-4 py-3 text-[19px] leading-snug disabled:opacity-40"
                style={{ background: G.action, color: G.actionInk, fontWeight: 500 }}
              >
                {saveLabel()}
              </button>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-8 pt-4 text-[17px] leading-[1.55]" style={{ color: G.secondary, borderTop: `1px solid ${G.rule}` }}>
          {saved ? "ปิดการเลือกแล้ว ถ้าต้องเปลี่ยน ทักทีมงาน" : "ปิดการเลือกแล้ว ทักทีมงานเพื่อให้ช่วยเลือกช่วง"}
        </p>
      )}
    </div>
  );
}
