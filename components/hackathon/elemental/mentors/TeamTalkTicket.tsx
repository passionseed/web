import type { CSSProperties, ReactNode } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { mentorClockLabel, mentorDayLabel, mentorDayOf, type MentorDoorBooking } from "@/lib/elemental/core/mentor";
import { DOOR_COPY, answerDeadline } from "@/lib/hackathon/elemental/mentor-door";

import { Fine, Tag, v } from "../share/ui";
import { TeamTalkCancel } from "./TeamTalkCancel";

/**
 * One of the team's coming talks as a ticket: who and when on the body, the
 * state and the room on the stub, torn along a dashed line with a notch at
 * each end. The stub sits under the body on a phone and beside it from sm up.
 * Cancelling lives on the stub, so the whole talk is one object.
 */

const label: CSSProperties = { fontFamily: EL_FONT.mono, fontSize: 12, lineHeight: "18px", letterSpacing: "0.04em", color: v.fine };
const big: CSSProperties = { fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 28, lineHeight: 1.2, color: v.number };

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt style={label}>{name}</dt>
      <dd className="tabular-nums" style={big}>
        {children}
      </dd>
    </div>
  );
}

/**
 * A half circle bitten out of the ticket's edge where the tear line meets it:
 * a disc in the page's colour, centred on the border and clipped to its inner
 * half so nothing shows outside the ticket.
 */
function Notch({ at }: { at: "start" | "end" }) {
  const size = 18;
  const base: CSSProperties = { position: "absolute", width: size, height: size, borderRadius: "50%", background: "var(--el-bg)", border: `1px solid ${v.rule}` };
  // Phone: the tear runs across, notches on the left and right edges. sm up: it runs down, notches top and bottom.
  return (
    <>
      <span
        aria-hidden="true"
        className="sm:hidden"
        style={{
          ...base,
          top: -size / 2,
          ...(at === "start" ? { left: -size / 2 - 1, clipPath: "inset(0 0 0 calc(50% - 1px))" } : { right: -size / 2 - 1, clipPath: "inset(0 calc(50% - 1px) 0 0)" }),
        }}
      />
      <span
        aria-hidden="true"
        className="hidden sm:block"
        style={{
          ...base,
          left: -size / 2,
          ...(at === "start" ? { top: -size / 2 - 1, clipPath: "inset(calc(50% - 1px) 0 0 0)" } : { bottom: -size / 2 - 1, clipPath: "inset(0 0 calc(50% - 1px) 0)" }),
        }}
      />
    </>
  );
}

export function TeamTalkTicket({ booking, teamLabel }: { booking: MentorDoorBooking; teamLabel: string }) {
  const accepted = booking.status === "confirmed";
  return (
    <article className="flex flex-col border sm:flex-row" style={{ borderColor: v.rule, background: v.cell }} aria-label={`${DOOR_COPY.ticketTag} ${booking.mentorName}`}>
      <div className="min-w-0 flex-1 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <Tag tone="text">{DOOR_COPY.ticketTag}</Tag>
          <Tag bracket={false}>No. {booking.bookingId.slice(0, 6).toUpperCase()}</Tag>
        </div>

        <p className="mt-4" style={label}>
          {DOOR_COPY.ticketWith}
        </p>
        <p className="break-words" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: 32, lineHeight: 1.2, color: v.text }}>
          {booking.mentorName}
        </p>

        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-3">
          <Field name={DOOR_COPY.ticketDay}>{mentorDayLabel(mentorDayOf(booking.slot))}</Field>
          <Field name={DOOR_COPY.ticketTime}>{mentorClockLabel(booking.slot)} น.</Field>
        </dl>

        <Fine className="mt-4">
          {DOOR_COPY.ticketLength} · {DOOR_COPY.ticketWhere}
        </Fine>
        <Fine>{teamLabel}</Fine>
      </div>

      {/* The stub, past the tear line. */}
      <div className="relative border-t border-dashed p-5 sm:w-[220px] sm:shrink-0 sm:border-l sm:border-t-0 sm:p-6" style={{ borderColor: v.rule }}>
        <Notch at="start" />
        <Notch at="end" />
        <Tag tone={accepted ? "text" : "action"}>{accepted ? DOOR_COPY.ticketConfirmed : DOOR_COPY.ticketPending}</Tag>
        <p className="mt-4" style={label}>
          {DOOR_COPY.ticketRoom}
        </p>
        {accepted && booking.room ? (
          <p className="tabular-nums" style={{ ...big, fontSize: 40 }}>
            {booking.room}
          </p>
        ) : (
          <Fine>{accepted ? DOOR_COPY.confirmed(null) : DOOR_COPY.ticketRoomWait}</Fine>
        )}
        {!accepted ? <Fine className="mt-2">{DOOR_COPY.ticketAutoCancel(mentorClockLabel(answerDeadline(booking.slot)))}</Fine> : null}
        <div className="mt-3">
          <TeamTalkCancel bookingId={booking.bookingId} mentorName={booking.mentorName} slot={booking.slot} />
        </div>
      </div>
    </article>
  );
}
