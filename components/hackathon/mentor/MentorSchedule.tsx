import { RULE } from "@/components/hackathon/elemental/owner-kit/kit-ui";
import MentorBookingCard from "@/components/hackathon/mentor/MentorBookingCard";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { MentorSchedule as Schedule } from "@/lib/hackathon/elemental/mentor-schedule";
import type { MentorBooking } from "@/types/mentor";

/**
 * The mentor's calendar on their dashboard: one block per day, the talks in
 * time order (requests to answer and accepted ones), then the open time no
 * team has booked yet. In the Elemental owner pages' look.
 */
export function MentorSchedule({
  schedule,
  hasOpenHours,
  onUpdate,
  savedInCalendar,
}: {
  schedule: Schedule;
  hasOpenHours: boolean;
  onUpdate: (b: MentorBooking) => void;
  /** Booking ids already in the mentor's Google Calendar; null when it is not connected. */
  savedInCalendar: ReadonlySet<string> | null;
}) {
  return (
    <div className="mt-6 space-y-10">
      {schedule.days.map((day) => {
        const accepted = day.bookings.filter((b) => b.status === "confirmed").length;
        const waiting = day.bookings.length - accepted;
        const counts = [accepted ? `ตอบรับแล้ว ${accepted}` : null, waiting ? `รอตอบรับ ${waiting}` : null].filter(Boolean).join(" · ");
        return (
          <section key={day.date} aria-label={day.label}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 pb-2" style={{ borderBottom: RULE }}>
              <h3 className="text-[24px] leading-[1.3]" style={{ fontWeight: 400 }}>
                {day.label}
              </h3>
              <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: counts ? EL.cream : EL.creamSoft }}>
                {counts || "ยังไม่มีทีมจอง"}
              </p>
            </div>

            {day.bookings.length > 0 && (
              <div className="mt-3 space-y-3">
                {day.bookings.map((b) => (
                  <MentorBookingCard key={b.id} booking={b} look="elemental" onUpdate={onUpdate} calendar={savedInCalendar ? (savedInCalendar.has(b.id) ? "saved" : "unsaved") : undefined} />
                ))}
              </div>
            )}

            <p className="mt-3 text-[16px] leading-[1.6]" style={{ fontWeight: 300, color: EL.creamSoft }}>
              {day.free.length > 0 ? (
                <>
                  เวลาที่ยังว่างให้จอง:{" "}
                  <span className="tabular-nums" style={{ fontFamily: EL_FONT.mono, color: EL.cream }}>
                    {day.free.join(", ")}
                  </span>
                </>
              ) : hasOpenHours ? (
                "ไม่มีเวลาว่างเหลือให้จองในวันนี้"
              ) : (
                "คุณยังไม่ได้เปิดเวลาในวันนี้"
              )}
            </p>
          </section>
        );
      })}
    </div>
  );
}
