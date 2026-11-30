"use client";

import { useMemo, useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import {
  MENTOR_DATES,
  MENTOR_DAY_LABELS,
  MENTOR_HOURS,
  bookingTimeLabel,
  cellId,
  mentorCellsSummary,
  type MentorCell,
} from "@/lib/hackathon/elemental/owner-mentor";

const RULE = "1px solid rgba(243,239,230,0.28)";
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

export type PickerBooking = {
  id: string;
  slot: string;
  status: "pending" | "confirmed";
  team: string | null;
  notes: string | null;
  room: number | null;
};

/**
 * The mentor-time grid on the owner page: Sun 6 to Wed 9 Dec down the
 * columns, 09:00 to 21:00 down the rows, one tap per free hour. Under it,
 * the bookings teams have made, to accept or decline.
 */
export function OwnerMentorPicker({
  initialCells,
  awaitingApproval,
  bookings: initialBookings,
  discordUrl,
  accent,
}: {
  initialCells: MentorCell[];
  /** A self-registered owner the team hasn't approved yet: students can't see their hours. */
  awaitingApproval: boolean;
  bookings: PickerBooking[];
  discordUrl: string | null;
  accent: string;
}) {
  const [saved, setSaved] = useState<MentorCell[]>(initialCells);
  const [picked, setPicked] = useState<Set<MentorCell>>(() => new Set(initialCells));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [waiting, setWaiting] = useState(awaitingApproval);
  const [bookings, setBookings] = useState(initialBookings);
  const [bookingBusy, setBookingBusy] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const dirty = useMemo(() => saved.length !== picked.size || saved.some((c) => !picked.has(c)), [saved, picked]);

  function toggle(cell: MentorCell) {
    setJustSaved(false);
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(cell)) next.delete(cell);
      else next.add(cell);
      return next;
    });
  }

  async function save() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/hackathon/elemental/owner-mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cells: [...picked] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" && data.error !== "forbidden" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      setSaved(data.cells);
      setPicked(new Set(data.cells as MentorCell[]));
      setWaiting(!data.approved);
      setJustSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  async function answer(id: string, status: "confirmed" | "cancelled") {
    setBookingError(null);
    setBookingBusy(id);
    try {
      const res = await fetch("/api/hackathon/elemental/owner-mentor/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" && data.error !== "forbidden" ? data.error : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
      setBookings((list) =>
        status === "cancelled" ? list.filter((b) => b.id !== id) : list.map((b) => (b.id === id ? { ...b, status: "confirmed", room: data.room ?? null } : b))
      );
    } catch (e) {
      setBookingError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBookingBusy(null);
    }
  }

  return (
    <div>
      <p className="text-[17px] leading-[1.55]" style={{ fontWeight: 400 }}>
        แตะชั่วโมงที่คุณว่าง ทีมละ 30 นาที ชั่วโมงหนึ่งรับได้ 2 ทีม
      </p>
      <p className="mt-1 text-[16px] leading-[1.55]" style={{ fontWeight: 300, color: EL.creamSoft }}>
        คุยกับทั้งทีมในห้องเสียงกลุ่มบน Discord เท่านั้น ไม่มีคุยตัวต่อตัวกับน้อง
      </p>
      {waiting && (
        <p className="mt-3 px-3 py-2 text-[16px] leading-[1.55]" style={{ border: `1px solid ${EL.flameCore}`, color: EL.cream, fontWeight: 300 }}>
          ทีมงานกำลังตรวจ น้อง ๆ จะเห็นเวลาของคุณหลังทีมงานยืนยัน เลือกเวลาไว้ก่อนได้เลย
        </p>
      )}

      <div className="mt-5 grid gap-1" style={{ gridTemplateColumns: `48px repeat(${MENTOR_DATES.length}, minmax(0, 1fr))` }}>
        <span aria-hidden="true" />
        {MENTOR_DATES.map((d) => (
          <span key={d} className="pb-1 text-center leading-tight">
            <span className="block text-[15px]" style={{ fontWeight: 400 }}>{MENTOR_DAY_LABELS[d].day}</span>
            <span className="block text-[13px]" style={{ fontWeight: 300, color: EL.creamSoft }}>{MENTOR_DAY_LABELS[d].date}</span>
          </span>
        ))}
        {MENTOR_HOURS.map((h) => (
          <div key={h} className="contents">
            <span className="flex items-center text-[13px]" style={{ fontFamily: EL_FONT.mono, color: EL.creamSoft }}>
              {hh(h)}
            </span>
            {MENTOR_DATES.map((d) => {
              const cell = cellId(d, h);
              const on = picked.has(cell);
              return (
                <button
                  key={cell}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${MENTOR_DAY_LABELS[d].day} ${MENTOR_DAY_LABELS[d].date} ${hh(h)} ถึง ${hh(h + 1)}`}
                  onClick={() => toggle(cell)}
                  className="h-11 text-[14px]"
                  style={{
                    background: on ? accent : "transparent",
                    color: on ? EL.ink : EL.creamSoft,
                    border: on ? `1px solid ${accent}` : "1px solid rgba(243,239,230,0.3)",
                    fontWeight: on ? 400 : 300,
                  }}
                >
                  {on ? "ว่าง" : ""}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="mt-3 text-[16px]" style={{ fontWeight: 300, color: EL.creamSoft }} aria-live="polite">
        {mentorCellsSummary([...picked])}
        {dirty ? " · ยังไม่ได้บันทึก" : justSaved ? " · บันทึกแล้ว" : ""}
      </p>
      {error && (
        <p className="mt-2 text-[17px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={save}
        disabled={busy || !dirty}
        aria-busy={busy}
        className={`mt-3 min-h-[56px] w-full px-5 py-4 ${busy || !dirty ? "opacity-40" : ""}`}
        style={{ background: EL.cream, color: EL.ink, fontSize: 20, fontWeight: 400 }}
      >
        {busy ? "กำลังบันทึก" : "บันทึกเวลา"}
      </button>

      {bookings.length > 0 && (
        <div className="mt-8 pt-4" style={{ borderTop: RULE }}>
          <p className="text-[18px]" style={{ fontWeight: 400 }}>นัดของคุณ</p>
          <ul className="mt-2">
            {bookings.map((b) => (
              <li key={b.id} className="py-3" style={{ borderTop: RULE }}>
                <p className="text-[17px]" style={{ fontWeight: 400 }}>
                  {bookingTimeLabel(b.slot)} · {b.team ? `ทีม ${b.team}` : "ทีมน้อง ๆ"}
                </p>
                {b.status === "confirmed" ? (
                  <p className="mt-0.5 text-[16px]" style={{ color: EL.toxicCyan, fontWeight: 300 }}>
                    รับนัดแล้ว{b.room ? ` · ห้อง Discord ที่ ${b.room}` : ""}
                  </p>
                ) : (
                  <p className="mt-0.5 text-[16px]" style={{ color: EL.flameCore, fontWeight: 300 }}>รอคุณรับนัด</p>
                )}
                {b.notes && (
                  <details className="mt-1">
                    <summary className="min-h-[44px] cursor-pointer py-2 text-[15px] underline underline-offset-4" style={{ color: EL.creamSoft, fontWeight: 300 }}>
                      ทีมอยากคุยเรื่องอะไร
                    </summary>
                    <p className="whitespace-pre-line text-[15px] leading-[1.55]" style={{ color: EL.creamSoft, fontWeight: 300 }}>{b.notes}</p>
                  </details>
                )}
                {b.status === "pending" && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={bookingBusy !== null}
                      onClick={() => answer(b.id, "confirmed")}
                      className="min-h-[48px] text-[17px]"
                      style={{ background: EL.cream, color: EL.ink, fontWeight: 400, opacity: bookingBusy ? 0.5 : 1 }}
                    >
                      รับนัด
                    </button>
                    <button
                      type="button"
                      disabled={bookingBusy !== null}
                      onClick={() => answer(b.id, "cancelled")}
                      className="min-h-[48px] text-[17px]"
                      style={{ border: `1px solid ${EL.cream}`, color: EL.cream, fontWeight: 300, opacity: bookingBusy ? 0.5 : 1 }}
                    >
                      ไม่สะดวก
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {bookingError && (
            <p className="mt-2 text-[17px]" style={{ color: EL.flame, fontWeight: 400 }} role="alert">
              {bookingError}
            </p>
          )}
          {discordUrl && (
            <a href={discordUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block min-h-[44px] py-2 text-[16px] underline underline-offset-4" style={{ color: EL.cream, fontWeight: 300 }}>
              เข้า Discord ของงาน
            </a>
          )}
        </div>
      )}
    </div>
  );
}
