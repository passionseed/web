"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { mentorDayLabel } from "@/lib/elemental/core/mentor";
import { MENTOR_DAY_LABELS, parseQaSessionCell, type MentorCell, type MentorDate } from "@/lib/hackathon/elemental/owner-mentor";
import {
  OWNER_QA_ROLE_TEXT,
  QA_DATES,
  QA_MINUTES,
  qaLengthLabel,
  qaPartsOf,
  qaPickOpen,
  qaStartTaken,
  qaStartTimes,
  qaTimeLabel,
  type OwnerQaState,
  type QaMinutes,
} from "@/lib/hackathon/elemental/owner-qa";

const RULE = "1px solid rgba(243,239,230,0.28)";
const API = "/api/hackathon/elemental/owner-qa";

/** Kept for the owner page's props (OwnerHome); owners have no bookings any more. */
export type PickerBooking = {
  id: string;
  slot: string;
  status: "pending" | "confirmed";
  team: string | null;
  notes: string | null;
  room: number | null;
};

type Draft = { date: MentorDate; time: string; minutes: QaMinutes };

function draftFrom(session: { startsAt: string; minutes: QaMinutes } | null): Draft {
  if (!session) return { date: QA_DATES[0], time: "", minutes: 60 };
  const { date, time } = qaPartsOf(session.startsAt);
  return { date: (QA_DATES as readonly string[]).includes(date) ? (date as MentorDate) : QA_DATES[0], time, minutes: session.minutes };
}

function Choice({ on, disabled, onClick, label, children, accent }: { on: boolean; disabled?: boolean; onClick: () => void; label?: string; children: ReactNode; accent: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="min-h-[44px] px-2 text-[15px] disabled:cursor-not-allowed"
      style={{
        background: on ? accent : disabled ? "rgba(243,239,230,0.08)" : "transparent",
        color: on ? EL.ink : disabled ? "rgba(243,239,230,0.35)" : EL.cream,
        border: on ? `1px solid ${accent}` : "1px solid rgba(243,239,230,0.3)",
        fontWeight: on ? 400 : 300,
        textDecoration: disabled && !on ? "line-through" : undefined,
      }}
    >
      {children}
    </button>
  );
}

/**
 * The owner's group Q&A on the owner page (Big, 2026-12-01; it replaces the
 * hour grid and team bookings). One session: a day on 6 to 9 Dec, a start
 * every 30 minutes, 30 or 60 minutes; times other owners took are greyed
 * (one staff host at a time). After saving: the session, the calendar
 * links, and the Google Meet link once staff add it. Read-only after the
 * deadline (Sat 5 Dec).
 *
 * The name and props stay as OwnerHome uses them (another PR owns that
 * file): `initialCells` carries the saved session as one qaSessionCell,
 * `awaitingApproval` says students can't see it yet. `bookings` and
 * `discordUrl` are unused now.
 */
export function OwnerMentorPicker({
  initialCells,
  awaitingApproval,
  accent,
}: {
  initialCells: MentorCell[];
  /** A self-registered org the team hasn't approved yet: students can't see its session. */
  awaitingApproval: boolean;
  bookings: PickerBooking[];
  discordUrl: string | null;
  accent: string;
}) {
  const initial = initialCells.length ? parseQaSessionCell(initialCells[0]) : null;
  const [state, setState] = useState<OwnerQaState | null>(null);
  const [draft, setDraft] = useState<Draft>(() => draftFrom(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(API, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "โหลดไม่สำเร็จ ลองรีเฟรช");
        if (live) setState(data as OwnerQaState);
      })
      .catch((e) => live && setError(e instanceof Error ? e.message : "โหลดไม่สำเร็จ ลองรีเฟรช"));
    return () => {
      live = false;
    };
  }, []);

  const saved = state ? state.session : initial ? { ...qaPartsOf(initial.startsAt), ...initial } : null;
  const open = state ? state.open : qaPickOpen();
  const taken = useMemo(() => state?.taken ?? [], [state]);
  const dirty = !saved || saved.startsAt !== `${draft.date}T${draft.time}:00+07:00` || saved.minutes !== draft.minutes;
  const draftTaken = draft.time !== "" && qaStartTaken(draft.date, draft.time, draft.minutes, taken);
  const closesOn = mentorDayLabel(ELEMENTAL.registrationClosesOn);

  function set(patch: Partial<Draft>) {
    setJustSaved(false);
    setError(null);
    setDraft((d) => {
      const next = { ...d, ...patch };
      // A 1-hour session can't start at 20:30.
      if (next.time && !qaStartTimes(next.minutes).includes(next.time)) next.time = "";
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
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (Array.isArray(data.taken) && state) setState({ ...state, taken: data.taken });
        throw new Error(typeof data.error === "string" && data.error !== "forbidden" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      }
      setState(data as OwnerQaState);
      setJustSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-[17px] leading-[1.55]" style={{ fontWeight: 400 }}>
        {OWNER_QA_ROLE_TEXT}
      </p>
      <p className="mt-1 text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        ไม่ต้องใช้ Discord เข้าทาง Google Meet ที่ทีมงานเปิดให้ ลิงก์จะขึ้นที่หน้านี้
      </p>
      {awaitingApproval && (
        <p className="mt-3 px-3 py-2 text-[16px] leading-[1.55]" style={{ border: `1px solid ${EL.flameCore}`, color: EL.cream, fontWeight: 300 }}>
          ทีมงานกำลังตรวจ น้อง ๆ จะเห็นช่วงของคุณหลังทีมงานยืนยัน เลือกไว้ก่อนได้เลย
        </p>
      )}

      {saved && (
        <div className="mt-5 px-4 py-4" style={{ border: `1px solid ${accent}` }}>
          <p className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            ช่วงของคุณ{justSaved ? " · บันทึกแล้ว" : ""}
          </p>
          <p className="mt-1 text-[20px] leading-[1.35]" style={{ fontWeight: 400 }}>
            {qaTimeLabel(saved)} <span style={{ fontWeight: 300, color: EL.creamSoft }}>({qaLengthLabel(saved.minutes)})</span>
          </p>
          {state?.meetUrl ? (
            <a
              href={state.meetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-block min-h-[44px] py-2 text-[17px] underline underline-offset-4"
              style={{ color: EL.cream, fontWeight: 400 }}
            >
              เข้า Google Meet
            </a>
          ) : (
            <p className="mt-2 text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              ทีมงานจะใส่ลิงก์ Google Meet ที่นี่ก่อนวันจริง
            </p>
          )}
          {state?.host && (
            <p className="mt-1 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              ทีมงานที่ดูแล: {state.host}
            </p>
          )}
          {state?.googleCalendarUrl && (
            <div className="mt-2 flex flex-wrap gap-x-5">
              <a
                href={state.googleCalendarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block min-h-[44px] py-2 text-[16px] underline underline-offset-4"
                style={{ color: EL.cream, fontWeight: 300 }}
              >
                เพิ่มลง Google Calendar
              </a>
              <a href={`${API}/ics`} download className="inline-block min-h-[44px] py-2 text-[16px] underline underline-offset-4" style={{ color: EL.cream, fontWeight: 300 }}>
                ไฟล์ปฏิทิน (.ics)
              </a>
            </div>
          )}
        </div>
      )}

      {open ? (
        <div className="mt-6">
          <p className="text-[18px]" style={{ fontWeight: 400 }}>
            {saved ? "เปลี่ยนช่วง" : "เลือกช่วง"}
          </p>
          <p className="mt-1 text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            เลือกหรือเปลี่ยนได้ถึงสิ้นวัน {closesOn} ช่วงสีเทามีเจ้าของโจทย์คนอื่นเลือกแล้ว
          </p>

          <p className="mt-4 text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            ความยาว
          </p>
          <div className="mt-1 grid grid-cols-2 gap-1">
            {QA_MINUTES.map((m) => (
              <Choice key={m} on={draft.minutes === m} onClick={() => set({ minutes: m })} accent={accent}>
                {qaLengthLabel(m)}
              </Choice>
            ))}
          </div>

          <p className="mt-4 text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            วัน
          </p>
          <div className="mt-1 grid grid-cols-4 gap-1">
            {QA_DATES.map((d) => (
              <Choice key={d} on={draft.date === d} onClick={() => set({ date: d })} accent={accent}>
                {MENTOR_DAY_LABELS[d].day} {MENTOR_DAY_LABELS[d].date}
              </Choice>
            ))}
          </div>

          <p className="mt-4 text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            เวลาเริ่ม
          </p>
          <div className="mt-1 grid grid-cols-4 gap-1" style={{ fontFamily: EL_FONT.mono }}>
            {qaStartTimes(draft.minutes).map((t) => {
              const busyTime = qaStartTaken(draft.date, t, draft.minutes, taken);
              return (
                <Choice
                  key={t}
                  on={draft.time === t}
                  disabled={busyTime}
                  onClick={() => set({ time: t })}
                  label={busyTime ? `${t} มีคนเลือกแล้ว` : t}
                  accent={accent}
                >
                  {t}
                </Choice>
              );
            })}
          </div>

          {error && (
            <p className="mt-3 text-[17px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={busy || !dirty || !draft.time || draftTaken}
            aria-busy={busy}
            className={`mt-4 min-h-[56px] w-full px-5 py-4 ${busy || !dirty || !draft.time || draftTaken ? "opacity-40" : ""}`}
            style={{ background: EL.cream, color: EL.ink, fontSize: 20, fontWeight: 400 }}
          >
            {busy ? "กำลังบันทึก" : "บันทึกช่วงนี้"}
          </button>
        </div>
      ) : (
        <div className="mt-6 pt-4" style={{ borderTop: RULE }}>
          <p className="text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            {saved ? "ปิดการเลือกแล้ว ถ้าต้องเปลี่ยน ทักทีมงาน" : "ปิดการเลือกแล้ว ทักทีมงานเพื่อให้ช่วยเลือกช่วง"}
          </p>
          {error && (
            <p className="mt-2 text-[17px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
