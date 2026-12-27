"use client";

import Link from "next/link";
import { answerDeadline } from "@/lib/hackathon/elemental/mentor-door";
import { googleCalendarUrl } from "@/lib/hackathon/elemental/mentor-schedule";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { RULE, Tag } from "@/components/hackathon/elemental/owner-kit/kit-ui";
import { FIELD, FIELD_CLASS } from "@/components/hackathon/mentor/mentor-ui";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { MentorBooking } from "@/types/mentor";

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: "Pending", color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  confirmed: { label: "Confirmed", color: "#34d399", bg: "rgba(52,211,153,0.12)" },
  cancelled: { label: "Cancelled", color: "#f87171", bg: "rgba(248,113,113,0.12)" },
};

/** The same three states on the Elemental dashboard: Space Mono [tags] in the brand's colours. */
const EL_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "รอตอบรับ", color: EL.flameCore },
  confirmed: { label: "ยืนยันแล้ว", color: EL.toxicCyan },
  cancelled: { label: "ยกเลิกแล้ว", color: EL.flameLight },
};

type Props = {
  booking: MentorBooking;
  onUpdate?: (updated: MentorBooking) => void;
  /** "classic" is the first edition's blue glass; "elemental" is the owner pages' cream on char. */
  look?: "classic" | "elemental";
  /**
   * Set when the mentor connected Google Calendar: whether this talk's event
   * is there and up to date. Unset: the card offers the add-by-hand link.
   */
  calendar?: "saved" | "unsaved";
};

type ParsedBookingNotes = {
  track: string | null;
  ideaDetails: string | null;
  mentorHelp: string | null;
};

function extractSectionValue(notes: string, label: string, nextLabels: string[]) {
  const startIndex = notes.indexOf(label);
  if (startIndex === -1) return null;

  const valueStart = startIndex + label.length;
  const remainingText = notes.slice(valueStart);

  const nextIndex = nextLabels
    .map((nextLabel) => {
      const index = remainingText.indexOf(nextLabel);
      return index === -1 ? Number.POSITIVE_INFINITY : index;
    })
    .reduce((smallest, current) => Math.min(smallest, current), Number.POSITIVE_INFINITY);

  const rawValue =
    nextIndex === Number.POSITIVE_INFINITY
      ? remainingText
      : remainingText.slice(0, nextIndex);

  const cleanedValue = rawValue.replace(/^\s+|\s+$/g, "");
  return cleanedValue.length > 0 ? cleanedValue : null;
}

function parseBookingNotes(notes: string | null): ParsedBookingNotes | null {
  if (!notes) return null;

  const normalizedNotes = notes.replace(/\r\n/g, "\n");
  const track = extractSectionValue(normalizedNotes, "Track:", [
    "รายละเอียด Idea:",
    "สิ่งที่ต้องการให้ Mentor ช่วย:",
  ]);
  const ideaDetails = extractSectionValue(normalizedNotes, "รายละเอียด Idea:", [
    "สิ่งที่ต้องการให้ Mentor ช่วย:",
  ]);
  const mentorHelp = extractSectionValue(
    normalizedNotes,
    "สิ่งที่ต้องการให้ Mentor ช่วย:",
    []
  );

  if (!track && !ideaDetails && !mentorHelp) return null;

  return {
    track,
    ideaDetails,
    mentorHelp,
  };
}

export default function MentorBookingCard({ booking: initial, onUpdate, look = "classic", calendar }: Props) {
  const [booking, setBooking] = useState(initial);
  const [loading, setLoading] = useState<"confirmed" | "cancelled" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showDetails, setShowDetails] = useState(false);

  const style = STATUS_STYLES[booking.status] ?? STATUS_STYLES.pending;
  const dt = new Date(booking.slot_datetime);
  const parsedNotes = parseBookingNotes(booking.notes);

  const updateStatus = async (status: "confirmed" | "cancelled", reason?: string) => {
    setLoading(status);
    setError(null);
    try {
      const res = await fetch(`/api/hackathon/mentor/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, reason }),
      });
      const data = await res.json();
      if (res.ok && data.booking) {
        setBooking(data.booking);
        onUpdate?.(data.booking);
        setShowCancelModal(false);
        setCancelReason("");
      } else {
        setError(data.error ?? "Failed to update booking");
      }
    } catch {
      setError("Network error — please try again");
    }
    setLoading(null);
  };

  const canConfirmCancel = cancelReason.trim().length >= 10;

  if (look === "elemental") {
    const status = EL_STATUS[booking.status] ?? EL_STATUS.pending;
    const who = booking.group_name || booking.student_name || (booking.student_id ? `นักเรียน ${booking.student_id.slice(0, 6)}` : "ยังไม่มีทีมจอง");
    const when = `${dt.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Bangkok" })} ${dt.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" })} น.`;
    const busy = loading !== null;
    const outline = { border: `1px solid ${EL.cream}`, color: EL.cream, fontWeight: 400 } as const;
    const details: Array<[string, string | null]> = parsedNotes
      ? [
          ["Track", parsedNotes.track],
          ["รายละเอียดไอเดีย", parsedNotes.ideaDetails],
          ["สิ่งที่อยากให้ Mentor ช่วย", parsedNotes.mentorHelp],
        ]
      : [];

    return (
      <div className="px-4 py-4 sm:px-5" style={{ border: RULE, background: "rgba(30,28,26,0.6)" }}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[20px] leading-[1.35]" style={{ fontWeight: 400 }}>
              {who}
            </p>
            <p className="mt-1 text-[15px]" style={{ fontFamily: EL_FONT.mono, color: EL.creamSoft }}>
              {when} · {booking.duration_minutes} นาที
            </p>
            {booking.status === "confirmed" && booking.discord_room != null && (
              <p className="mt-1 text-[15px]" style={{ fontFamily: EL_FONT.mono, color: EL.toxicCyan }}>
                Discord Room {booking.discord_room}
              </p>
            )}
            {booking.notes && !parsedNotes && (
              <p className="mt-2 whitespace-pre-wrap break-words text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                <span style={{ fontWeight: 400, color: EL.cream }}>เรื่องที่ทีมอยากปรึกษา: </span>
                {booking.notes}
              </p>
            )}
            {booking.status === "cancelled" && booking.cancellation_reason && (
              <p className="mt-2 text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.flameLight }}>
                เหตุผล: {booking.cancellation_reason}
              </p>
            )}
          </div>
          <span className="flex-none whitespace-nowrap">
            <Tag color={status.color}>{status.label}</Tag>
          </span>
        </div>

        {error && (
          <p className="mt-3 text-[16px]" style={{ color: EL.flameLight }} role="alert">
            {error}
          </p>
        )}

        {booking.status === "pending" && booking.elemental_team_id && (
          <p className="mt-3 text-[15px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
            ตอบรับก่อน {new Date(answerDeadline(booking.slot_datetime)).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" })} น. ถ้ายังไม่ตอบ ระบบจะยกเลิกนัดนี้ให้ทีม
          </p>
        )}

        {booking.status === "pending" && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updateStatus("confirmed")}
              disabled={busy}
              className={`min-h-[48px] px-4 text-[17px] ${busy ? "opacity-40" : ""}`}
              style={{ background: EL.cream, color: EL.ink, fontWeight: 400 }}
            >
              {loading === "confirmed" ? "กำลังบันทึก" : "ตอบรับ"}
            </button>
            <button type="button" onClick={() => updateStatus("cancelled")} disabled={busy} className={`min-h-[48px] px-4 text-[17px] ${busy ? "opacity-40" : ""}`} style={outline}>
              {loading === "cancelled" ? "กำลังบันทึก" : "ไม่สะดวก"}
            </button>
          </div>
        )}

        {parsedNotes && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowDetails((current) => !current)}
              aria-expanded={showDetails}
              className="flex min-h-[44px] items-center gap-2 text-[16px] underline underline-offset-4"
              style={{ fontWeight: 300 }}
            >
              {showDetails ? "ซ่อนรายละเอียด" : "ดูรายละเอียดจากทีม"}
              {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showDetails && (
              <dl className="mt-2 space-y-4 pt-4" style={{ borderTop: RULE }}>
                {details.map(([label, value]) =>
                  value ? (
                    <div key={label}>
                      <dt className="text-[14px]" style={{ fontFamily: EL_FONT.mono, color: EL.creamSoft }}>
                        {label}
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap text-[17px] leading-[1.6]" style={{ fontWeight: 300 }}>
                        {value}
                      </dd>
                    </div>
                  ) : null
                )}
              </dl>
            )}
          </div>
        )}

        {booking.elemental_team_id && booking.status !== "cancelled" && (
          <Link href={`/hackathon/mentor/team-board/${booking.id}`} className="mt-3 flex min-h-[44px] items-center text-[16px] underline underline-offset-4" style={{ fontWeight: 400 }}>
            ดูบอร์ดของทีมนี้
          </Link>
        )}

        {booking.status === "confirmed" &&
          dt.getTime() + booking.duration_minutes * 60_000 > Date.now() &&
          (calendar ? (
            <p className="mt-3 text-[15px]" style={{ fontFamily: EL_FONT.mono, color: calendar === "saved" ? EL.toxicCyan : EL.flameCore }}>
              {calendar === "saved" ? "[อยู่ใน Google Calendar แล้ว]" : "[ยังไม่อยู่ใน Google Calendar]"}
            </p>
          ) : (
            <a
              href={googleCalendarUrl(booking, "https://www.passionseed.org/hackathon/mentor/dashboard")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-[48px] items-center px-4 text-[17px]"
              style={outline}
            >
              เพิ่มใน Google Calendar
            </a>
          ))}

        {booking.status === "confirmed" && !showCancelModal && (
          <button
            type="button"
            onClick={() => setShowCancelModal(true)}
            disabled={busy}
            className="mt-2 block min-h-[44px] text-[16px] underline underline-offset-4"
            style={{ fontWeight: 300, color: EL.creamSoft }}
          >
            ยกเลิกนัดนี้
          </button>
        )}

        {booking.status === "confirmed" && showCancelModal && (
          <div className="mt-4 px-4 py-4" style={{ border: `1px solid ${EL.flame}` }}>
            <label className="block">
              <span className="text-[18px]" style={{ fontWeight: 400 }}>
                ยกเลิกนัดนี้
              </span>{" "}
              <span className="text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                บอกเหตุผลให้ทีมทราบ อย่างน้อย 10 ตัวอักษร
              </span>
              <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={3} className={`${FIELD_CLASS} resize-none`} style={FIELD} />
            </label>
            {!canConfirmCancel && (
              <p className="mt-2 text-[15px]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                อีก {10 - cancelReason.trim().length} ตัวอักษร
              </p>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateStatus("cancelled", cancelReason)}
                disabled={!canConfirmCancel || busy}
                className={`min-h-[48px] px-4 text-[17px] ${!canConfirmCancel || busy ? "opacity-40" : ""}`}
                style={{ border: `1px solid ${EL.flameLight}`, color: EL.flameLight, fontWeight: 400 }}
              >
                {loading === "cancelled" ? "กำลังยกเลิก" : "ยืนยันยกเลิก"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowCancelModal(false);
                  setCancelReason("");
                  setError(null);
                }}
                disabled={busy}
                className={`min-h-[48px] px-4 text-[17px] ${busy ? "opacity-40" : ""}`}
                style={outline}
              >
                เก็บนัดไว้
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="px-5 py-4 rounded-2xl space-y-3"
      style={{
        background: "linear-gradient(to right, rgba(13,18,25,0.9), rgba(18,28,41,0.8))",
        border: "1px solid rgba(74,107,130,0.25)",
      }}
    >
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <p className="text-sm text-white font-medium font-[family-name:var(--font-bai-jamjuree)]">
            {booking.group_name
              ? booking.group_name
              : booking.student_name
              ? booking.student_name
              : booking.student_id
              ? `Student ${booking.student_id.slice(0, 6)}`
              : "No student yet"}
          </p>
          <p
            className="text-xs font-[family-name:var(--font-space-mono)]"
            style={{ color: "#91C4E3" }}
          >
            {dt.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              timeZone: "Asia/Bangkok",
            })}{" "}
            {dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" })}
            {" · "}
            {booking.duration_minutes} min
          </p>
          {booking.status === "confirmed" && booking.discord_room != null && (
            <p
              className="text-xs font-medium font-[family-name:var(--font-space-mono)] mt-1"
              style={{ color: "#a78bfa" }}
            >
              🎮 Discord Room {booking.discord_room}
            </p>
          )}
          {booking.notes && !parsedNotes && (
            <p
              className="text-xs mt-1 font-[family-name:var(--font-mitr)]"
              style={{ color: "#5a7a94" }}
            >
              {booking.notes}
            </p>
          )}
          {booking.status === "cancelled" && booking.cancellation_reason && (
            <p
              className="text-xs mt-1 font-[family-name:var(--font-mitr)]"
              style={{ color: "#f87171" }}
            >
              Reason: {booking.cancellation_reason}
            </p>
          )}
        </div>
        <span
          className="text-xs px-3 py-1 rounded-full font-medium font-[family-name:var(--font-mitr)] shrink-0"
          style={{
            color: style.color,
            background: style.bg,
            border: `1px solid ${style.color}40`,
          }}
        >
          {style.label}
        </span>
      </div>

      {error && (
        <p className="text-xs font-[family-name:var(--font-mitr)]" style={{ color: "#f87171" }}>
          {error}
        </p>
      )}

      {booking.status === "pending" && (
        <div className="flex gap-2">
          <button
            onClick={() => updateStatus("confirmed")}
            disabled={loading !== null}
            className="flex-1 py-1.5 rounded-xl text-xs font-medium font-[family-name:var(--font-mitr)] transition-all"
            style={{
              background: "rgba(52,211,153,0.15)",
              border: "1px solid rgba(52,211,153,0.3)",
              color: "#34d399",
              opacity: loading !== null ? 0.5 : 1,
              cursor: loading !== null ? "not-allowed" : "pointer",
            }}
          >
            {loading === "confirmed" ? "..." : "Accept"}
          </button>
          <button
            onClick={() => updateStatus("cancelled")}
            disabled={loading !== null}
            className="flex-1 py-1.5 rounded-xl text-xs font-medium font-[family-name:var(--font-mitr)] transition-all"
            style={{
              background: "rgba(248,113,113,0.1)",
              border: "1px solid rgba(248,113,113,0.25)",
              color: "#f87171",
              opacity: loading !== null ? 0.5 : 1,
              cursor: loading !== null ? "not-allowed" : "pointer",
            }}
          >
            {loading === "cancelled" ? "..." : "Decline"}
          </button>
        </div>
      )}

      {parsedNotes && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setShowDetails((current) => !current)}
            className="w-full px-3 py-2 rounded-xl text-xs font-medium font-[family-name:var(--font-mitr)] transition-all flex items-center justify-between"
            style={{
              background: showDetails
                ? "rgba(145,196,227,0.12)"
                : "rgba(90,122,148,0.08)",
              border: showDetails
                ? "1px solid rgba(145,196,227,0.28)"
                : "1px solid rgba(74,107,130,0.22)",
              color: showDetails ? "#C0D8F0" : "#91C4E3",
            }}
          >
            <span>{showDetails ? "Hide detail" : "See more detail"}</span>
            {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showDetails && (
            <div
              className="rounded-xl p-4 space-y-4"
              style={{
                background: "rgba(8,12,18,0.72)",
                border: "1px solid rgba(74,107,130,0.24)",
              }}
            >
              {parsedNotes.track && (
                <div className="space-y-1.5">
                  <p
                    className="text-[11px] uppercase tracking-[0.14em] font-[family-name:var(--font-mitr)]"
                    style={{ color: "#7FA8C8" }}
                  >
                    Track
                  </p>
                  <p
                    className="text-sm font-[family-name:var(--font-bai-jamjuree)]"
                    style={{ color: "#F2F7FB" }}
                  >
                    {parsedNotes.track}
                  </p>
                </div>
              )}

              {parsedNotes.ideaDetails && (
                <div className="space-y-1.5">
                  <p
                    className="text-[11px] uppercase tracking-[0.14em] font-[family-name:var(--font-mitr)]"
                    style={{ color: "#7FA8C8" }}
                  >
                    Idea Details
                  </p>
                  <p
                    className="text-sm leading-6 whitespace-pre-wrap font-[family-name:var(--font-bai-jamjuree)]"
                    style={{ color: "#D7E6F3" }}
                  >
                    {parsedNotes.ideaDetails}
                  </p>
                </div>
              )}

              {parsedNotes.mentorHelp && (
                <div className="space-y-1.5">
                  <p
                    className="text-[11px] uppercase tracking-[0.14em] font-[family-name:var(--font-mitr)]"
                    style={{ color: "#7FA8C8" }}
                  >
                    What They Need Help With
                  </p>
                  <p
                    className="text-sm leading-6 whitespace-pre-wrap font-[family-name:var(--font-bai-jamjuree)]"
                    style={{ color: "#D7E6F3" }}
                  >
                    {parsedNotes.mentorHelp}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {booking.status === "confirmed" && !showCancelModal && (
        <div className="flex justify-end">
          <button
            onClick={() => setShowCancelModal(true)}
            disabled={loading !== null}
            className="py-1.5 px-3 rounded-xl text-xs font-medium font-[family-name:var(--font-mitr)] transition-all"
            style={{
              background: "rgba(248,113,113,0.1)",
              border: "1px solid rgba(248,113,113,0.25)",
              color: "#f87171",
              opacity: loading !== null ? 0.5 : 1,
              cursor: loading !== null ? "not-allowed" : "pointer",
            }}
          >
            Cancel Session
          </button>
        </div>
      )}

      {booking.status === "confirmed" && showCancelModal && (
        <div
          className="rounded-xl p-4 space-y-3"
          style={{
            background: "rgba(248,113,113,0.05)",
            border: "1px solid rgba(248,113,113,0.2)",
          }}
        >
          <p className="text-sm font-medium font-[family-name:var(--font-mitr)]" style={{ color: "#f87171" }}>
            Cancel Session
          </p>
          <textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Please provide a reason for cancelling..."
            rows={3}
            className="w-full rounded-lg text-xs resize-none outline-none font-[family-name:var(--font-bai-jamjuree)]"
            style={{
              background: "rgba(13,18,25,0.8)",
              border: "1px solid rgba(74,107,130,0.3)",
              color: "#fff",
              padding: "10px 12px",
            }}
          />
          <p className="text-xs font-[family-name:var(--font-mitr)]" style={{ color: "#5a7a94" }}>
            {cancelReason.trim().length < 10
              ? `${10 - cancelReason.trim().length} more characters required`
              : ""}
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => updateStatus("cancelled", cancelReason)}
              disabled={!canConfirmCancel || loading !== null}
              className="flex-1 py-1.5 rounded-xl text-xs font-medium font-[family-name:var(--font-mitr)] transition-all"
              style={{
                background: canConfirmCancel ? "rgba(248,113,113,0.15)" : "rgba(248,113,113,0.05)",
                border: "1px solid rgba(248,113,113,0.3)",
                color: canConfirmCancel ? "#f87171" : "rgba(248,113,113,0.4)",
                cursor: !canConfirmCancel || loading !== null ? "not-allowed" : "pointer",
              }}
            >
              {loading === "cancelled" ? "..." : "Confirm Cancel"}
            </button>
            <button
              onClick={() => {
                setShowCancelModal(false);
                setCancelReason("");
                setError(null);
              }}
              disabled={loading !== null}
              className="flex-1 py-1.5 rounded-xl text-xs font-medium font-[family-name:var(--font-mitr)] transition-all"
              style={{
                background: "rgba(90,122,148,0.15)",
                border: "1px solid rgba(90,122,148,0.3)",
                color: "#5a7a94",
                opacity: loading !== null ? 0.5 : 1,
                cursor: loading !== null ? "not-allowed" : "pointer",
              }}
            >
              Keep Session
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
