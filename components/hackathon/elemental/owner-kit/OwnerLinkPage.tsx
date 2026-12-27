"use client";

import { useState, type ReactNode } from "react";

import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENT_CHAPTERS, elementLabel } from "@/components/hackathon/elemental/media";
import { mentorDayLabel } from "@/lib/elemental/core/mentor";
import { JUDGE_DATE, JUDGE_MINUTES, JUDGE_STARTS, judgeStartsAt } from "@/lib/hackathon/elemental/owner-judge";
import { keyDates, pickable, ROLE_CHIP, ROLE_PREP, type LinkPageState } from "@/lib/hackathon/elemental/owner-link-page";
import { QA_DATES, QA_MINUTES, qaLengthLabel, qaPartsOf, qaRangeLabel, qaStartsAt, qaStartTaken, qaStartTimes, type QaMinutes } from "@/lib/hackathon/elemental/owner-qa";
import type { MentorDate } from "@/lib/hackathon/elemental/owner-mentor";

const API = "/api/hackathon/elemental/owner-qa/link";
const G = EL_GROUND;

export type LinkParams = { o: string; el?: string; n?: string; r?: string; s: string };
type Kind = "qa" | "judge";
type Draft = { date: string; time: string; minutes: QaMinutes };
type SlotStatus = "free" | "taken" | "soon" | "same";

const dayOf = (startsAt: string) => qaPartsOf(startsAt).date;
const timeOf = (startsAt: string) => qaPartsOf(startsAt).time;

function Chip({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <span className="inline-flex min-h-[36px] items-center px-3 text-[16px]" style={{ border: `1px solid ${color ?? G.outline}`, color: G.text }}>
      {children}
    </span>
  );
}

function BigButton({ onClick, href, children, quiet }: { onClick?: () => void; href?: string; children: ReactNode; quiet?: boolean }) {
  const className = "flex min-h-[56px] w-full items-center justify-center px-4 text-[18px]";
  const style = quiet ? { border: `1px solid ${G.outline}`, color: G.text } : { background: G.action, color: G.actionInk, fontWeight: 500 };
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className} style={style}>
      {children}
    </button>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-[20px]" style={{ fontWeight: 500 }}>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Choice({ on, status, onClick, children }: { on: boolean; status: SlotStatus; onClick: () => void; children: ReactNode }) {
  const off = status === "taken" || status === "soon";
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={off}
      onClick={onClick}
      className="flex min-h-[60px] flex-col items-center justify-center px-2 py-2 text-[18px] leading-tight disabled:cursor-not-allowed"
      style={{
        background: on ? G.action : off ? G.ruleSoft : "transparent",
        color: on ? G.actionInk : off ? G.fine : G.text,
        border: `1px solid ${on ? G.action : off ? G.ruleSoft : G.outline}`,
        fontWeight: on ? 500 : 400,
      }}
    >
      {children}
    </button>
  );
}

const STATUS_NOTE: Record<SlotStatus, string | null> = { free: null, taken: "ไม่ว่าง", soon: "ปิดแล้ว", same: "ธาตุเดียวกัน" };

/**
 * The time picker in big steps: length (when there's a choice), day (when
 * there's more than one), start time. Taken times and times less than a day
 * away are crossed out. One save button stays at the bottom of the screen.
 */
function SlotPicker({
  title,
  lengths,
  dates,
  startTimes,
  statusOf,
  initial,
  busy,
  error,
  onSave,
  onCancel,
}: {
  title: string;
  lengths: readonly QaMinutes[];
  dates: readonly string[];
  startTimes: (minutes: QaMinutes) => readonly string[];
  statusOf: (date: string, time: string, minutes: QaMinutes) => SlotStatus;
  initial: Draft;
  busy: boolean;
  error: string | null;
  onSave: (draft: Draft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(initial);
  let step = 0;

  function set(patch: Partial<Draft>) {
    setDraft((d) => {
      const next = { ...d, ...patch };
      const status = next.time ? statusOf(next.date, next.time, next.minutes) : "free";
      if (next.time && (!startTimes(next.minutes).includes(next.time) || status === "taken" || status === "soon")) next.time = "";
      return next;
    });
  }

  return (
    <div className="mt-4 pb-6" style={{ borderTop: `1px solid ${G.rule}` }}>
      <p className="mt-4 text-[20px]" style={{ fontWeight: 500 }}>
        {title}
      </p>
      {lengths.length > 1 && (
        <div className="mt-5">
          <p className="text-[17px]" style={{ color: G.secondary }}>
            {++step}. ยาวเท่าไร
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {lengths.map((m) => (
              <Choice key={m} on={draft.minutes === m} status="free" onClick={() => set({ minutes: m })}>
                {qaLengthLabel(m)}
              </Choice>
            ))}
          </div>
        </div>
      )}
      {dates.length > 1 && (
        <div className="mt-5">
          <p className="text-[17px]" style={{ color: G.secondary }}>
            {++step}. วันไหน
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {dates.map((d) => (
              <Choice key={d} on={draft.date === d} status="free" onClick={() => set({ date: d })}>
                {mentorDayLabel(d)}
              </Choice>
            ))}
          </div>
        </div>
      )}
      <div className="mt-5">
        <p className="text-[17px]" style={{ color: G.secondary }}>
          {++step}. เริ่มกี่โมง{dates.length === 1 ? ` (${mentorDayLabel(dates[0])})` : ""}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-2" style={{ fontFamily: EL_FONT.mono }}>
          {startTimes(draft.minutes).map((t) => {
            const status = statusOf(draft.date, t, draft.minutes);
            const off = status === "taken" || status === "soon";
            const note = STATUS_NOTE[status] ?? `ถึง ${qaRangeLabel(t, draft.minutes).slice(-5)}`;
            return (
              <Choice key={t} on={draft.time === t} status={status} onClick={() => set({ time: t })}>
                <span style={{ textDecoration: off ? "line-through" : undefined }}>{t}</span>
                <span className="text-[13px]" style={{ fontFamily: EL_FONT.body, opacity: 0.85 }}>
                  {note}
                </span>
              </Choice>
            );
          })}
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-10 px-5 pb-5 pt-3" style={{ background: G.bg, borderTop: `1px solid ${G.rule}` }}>
        <div className="mx-auto max-w-[560px]">
          {error && (
            <p className="mb-2 text-[17px]" style={{ color: G.error, fontWeight: 500 }} role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={() => onSave(draft)}
            disabled={busy || !draft.time}
            aria-busy={busy}
            className="min-h-[60px] w-full px-4 py-3 text-[19px] leading-snug disabled:opacity-40"
            style={{ background: G.action, color: G.actionInk, fontWeight: 500 }}
          >
            {busy ? "กำลังบันทึก" : draft.time ? `บันทึก ${mentorDayLabel(draft.date)} ${qaRangeLabel(draft.time, draft.minutes)}` : "เลือกเวลาเริ่มก่อน"}
          </button>
          <button type="button" onClick={onCancel} className="mt-1 min-h-[44px] w-full text-[16px]" style={{ color: G.secondary }}>
            ยกเลิก
          </button>
        </div>
      </div>
    </div>
  );
}

/** One of their times: big when saved, one obvious button when not. */
function TimeCard({
  label,
  startsAt,
  minutes,
  calendarUrl,
  pickLabel,
  open,
  onOpen,
  now,
  children,
}: {
  label: string;
  startsAt: string | null;
  minutes: number;
  calendarUrl: string | null;
  pickLabel: string;
  open: boolean;
  onOpen: () => void;
  now: number;
  children: ReactNode;
}) {
  const locked = startsAt !== null && !pickable(startsAt, now);
  return (
    <div className="mt-3 px-4 py-4" style={{ border: `${startsAt ? 2 : 1}px solid ${startsAt ? G.action : G.outline}` }}>
      <p className="text-[17px]" style={{ color: G.secondary }}>
        {label}
      </p>
      {startsAt ? (
        <>
          <p className="mt-1 text-[26px] leading-[1.3]" style={{ fontWeight: 500 }}>
            {mentorDayLabel(dayOf(startsAt))}
          </p>
          <p className="text-[26px] leading-[1.3]" style={{ fontFamily: EL_FONT.mono }}>
            {qaRangeLabel(timeOf(startsAt), minutes as QaMinutes)}
          </p>
          {!open && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              {calendarUrl && (
                <BigButton href={calendarUrl} quiet>
                  ลงปฏิทิน
                </BigButton>
              )}
              {locked ? (
                <p className="col-span-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
                  ใกล้เวลาแล้ว ถ้าต้องเปลี่ยน ทักทีมงาน
                </p>
              ) : (
                <BigButton onClick={onOpen} quiet>
                  เปลี่ยนเวลา
                </BigButton>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="mt-1 text-[20px]">ยังไม่ได้เลือก</p>
          {!open && (
            <div className="mt-3">
              <BigButton onClick={onOpen}>{pickLabel}</BigButton>
            </div>
          )}
        </>
      )}
      {open && children}
    </div>
  );
}

/**
 * An owner's, judge's or mentor's own page behind their signed link
 * (owner-qa-link.ts). Their own times first and big; then the Meet room,
 * the key dates, and one line per role on what to prepare. Phone-first, big
 * type and tap targets, short Thai lines.
 */
/** `children`: server-rendered sections under the page's own (the teams on the org's element, for owners and judges). */
export function OwnerLinkPage({ link, initial, children }: { link: LinkParams; initial: LinkPageState; children?: ReactNode }) {
  const [state, setState] = useState<LinkPageState>(initial);
  const [open, setOpen] = useState<Kind | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Kind | null>(null);
  const now = Date.now();
  const chapter = ELEMENT_CHAPTERS.find((c) => c.key === state.element);
  const anySaved = Boolean(state.qa?.session || state.judge?.session);

  function toggle(kind: Kind | null) {
    setError(null);
    setSaved(null);
    setOpen(kind);
  }

  async function save(kind: Kind, draft: Draft) {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...link, kind, ...draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" && data.error !== "forbidden" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      const next = data as LinkPageState;
      // Keep the other time as shown: the preview page never stores it.
      setState((prev) => ({ ...next, [kind === "qa" ? "judge" : "qa"]: prev[kind === "qa" ? "judge" : "qa"] }));
      setOpen(null);
      setSaved(kind);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  function qaStatus(date: string, time: string, minutes: QaMinutes): SlotStatus {
    if (!pickable(qaStartsAt(date as MentorDate, time), now)) return "soon";
    return qaStartTaken(date as MentorDate, time, minutes, state.qa?.taken ?? []) ? "taken" : "free";
  }

  function judgeStatus(_date: string, time: string): SlotStatus {
    const startsAt = judgeStartsAt(time);
    if (!pickable(startsAt, now)) return "soon";
    if ((state.judge?.taken ?? []).some((t) => Math.abs(Date.parse(t) - Date.parse(startsAt)) < JUDGE_MINUTES * 60_000)) return "taken";
    if ((state.judge?.sameElement ?? []).includes(startsAt)) return "same";
    return "free";
  }

  return (
    <div className={`mx-auto max-w-[560px] px-5 pt-8 ${open ? "pb-48" : "pb-16"}`} data-qa-link="ok">
      {state.preview && (
        <p className="mb-6 px-3 py-2 text-[16px]" style={{ border: `1px solid ${G.action}`, color: G.text }}>
          หน้าตัวอย่าง กดบันทึกได้ แต่ไม่มีอะไรถูกบันทึกจริง
        </p>
      )}
      <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
        Elemental Hackathon
      </p>
      <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {state.name}
      </h1>
      <div className="mt-3 flex flex-wrap gap-2">
        {chapter && <Chip color={chapter.color}>{elementLabel(chapter.th)}</Chip>}
        {state.roles.map((r) => (
          <Chip key={r}>{ROLE_CHIP[r]}</Chip>
        ))}
      </div>

      {(state.qa || state.judge) && (
        <Section title="เวลาของคุณ">
          {saved && (
            <p className="text-[18px]" style={{ color: G.action, fontWeight: 500 }} role="status">
              บันทึกแล้ว
            </p>
          )}
          {state.qa && (
            <TimeCard
              label="Q&A กับน้อง ๆ"
              startsAt={state.qa.session?.startsAt ?? null}
              minutes={state.qa.session?.minutes ?? 60}
              calendarUrl={state.qa.calendarUrl}
              pickLabel="เลือกเวลา Q&A"
              open={open === "qa"}
              onOpen={() => toggle("qa")}
              now={now}
            >
              <SlotPicker
                title={state.qa.session ? "เปลี่ยนเวลา Q&A" : "เลือกเวลา Q&A"}
                lengths={QA_MINUTES}
                dates={QA_DATES}
                startTimes={qaStartTimes}
                statusOf={qaStatus}
                initial={
                  state.qa.session
                    ? { date: dayOf(state.qa.session.startsAt), time: "", minutes: state.qa.session.minutes }
                    : { date: QA_DATES.find((d) => qaStartTimes(60).some((t) => qaStatus(d, t, 60) === "free")) ?? QA_DATES[0], time: "", minutes: 60 }
                }
                busy={busy}
                error={error}
                onSave={(d) => save("qa", d)}
                onCancel={() => toggle(null)}
              />
            </TimeCard>
          )}
          {state.judge && (
            <TimeCard
              label="ตัดสินผลงาน"
              startsAt={state.judge.session?.startsAt ?? null}
              minutes={JUDGE_MINUTES}
              calendarUrl={state.judge.calendarUrl}
              pickLabel="เลือกเวลาตัดสิน"
              open={open === "judge"}
              onOpen={() => toggle("judge")}
              now={now}
            >
              <SlotPicker
                title={state.judge.session ? "เปลี่ยนเวลาตัดสิน" : "เลือกเวลาตัดสิน"}
                lengths={[60]}
                dates={[JUDGE_DATE]}
                startTimes={() => JUDGE_STARTS}
                statusOf={judgeStatus}
                initial={{ date: JUDGE_DATE, time: "", minutes: 60 }}
                busy={busy}
                error={error}
                onSave={(d) => save("judge", d)}
                onCancel={() => toggle(null)}
              />
            </TimeCard>
          )}

          {anySaved && state.meetUrl ? (
            <div className="mt-5">
              <BigButton href={state.meetUrl}>เข้า Google Meet</BigButton>
              <p className="mt-2 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
                ห้องเดียวกันทุกนัด กด ขอเข้าร่วม (Ask to join) แล้วรอทีมงานกดรับ
              </p>
            </div>
          ) : anySaved ? (
            <p className="mt-4 text-[16px] leading-[1.5]" style={{ color: G.secondary }}>
              ทีมงานจะใส่ลิงก์ Google Meet ที่นี่ก่อนวันจริง
            </p>
          ) : null}
        </Section>
      )}

      <Section title="วันสำคัญ">
        <ul style={{ borderTop: `1px solid ${G.rule}` }}>
          {keyDates(state.roles).map((row) => (
            <li key={row.when} className="flex gap-4 py-3 text-[17px] leading-[1.45]" style={{ borderBottom: `1px solid ${G.rule}` }}>
              <span className="w-[104px] flex-none" style={{ fontWeight: 500 }}>
                {row.when}
              </span>
              <span>
                {row.what}
                {row.note && <span style={{ color: G.fine }}> · {row.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      {state.roles.length > 0 && (
        <Section title="ต้องเตรียมอะไร">
          <ul className="space-y-4">
            {state.roles.map((r) => (
              <li key={r} className="text-[17px] leading-[1.5]">
                <span style={{ fontWeight: 500 }}>{ROLE_PREP[r].title}</span>
                <br />
                <span style={{ color: G.secondary }}>{ROLE_PREP[r].line}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {children}
    </div>
  );
}
