import { MENTOR_DAYS, mentorDayLabel, mentorDayOf } from "@/lib/elemental/core/mentor";
import type { MentorBooking } from "@/types/mentor";

/**
 * A mentor's dashboard as a calendar (/hackathon/mentor/dashboard): each
 * mentor day with the talks teams hold on it in time order, and the open
 * time nobody has booked yet. Pure: shared by the page and its test.
 */

export type OpenSlot = { day_of_week: number; hour: number; minute: number };

export type ScheduleDay = {
  /** Bangkok date, YYYY-MM-DD. */
  date: string;
  label: string;
  /** Pending and accepted talks that have not ended, earliest first. */
  bookings: MentorBooking[];
  /** Open time still free to book, as "09:00-11:30" ranges. */
  free: string[];
};

export type MentorSchedule = {
  /** How many upcoming talks wait for the mentor's answer. */
  waiting: number;
  days: ScheduleDay[];
  /** Ended or cancelled, newest first. */
  past: MentorBooking[];
};

const two = (n: number) => String(n).padStart(2, "0");
const clock = (minutes: number) => `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
const endOf = (b: MentorBooking) => new Date(b.slot_datetime).getTime() + b.duration_minutes * 60_000;

/** mentor_availability.day_of_week (0 = Monday) of a Bangkok date. */
function weekdayOf(date: string): number {
  return (new Date(`${date}T12:00:00+07:00`).getUTCDay() + 6) % 7;
}

/** Runs of back-to-back half-hours (minutes of the day) as "HH:MM-HH:MM". */
function ranges(starts: number[]): string[] {
  const out: string[] = [];
  const sorted = [...new Set(starts)].sort((a, b) => a - b);
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 30) j++;
    out.push(`${clock(sorted[i])}-${clock(sorted[j] + 30)}`);
    i = j + 1;
  }
  return out;
}

export function buildMentorSchedule(bookings: readonly MentorBooking[], open: readonly OpenSlot[], now: Date | number = Date.now()): MentorSchedule {
  const at = typeof now === "number" ? now : now.getTime();
  const today = mentorDayOf(new Date(at).toISOString());
  const live = bookings.filter((b) => b.status !== "cancelled" && endOf(b) > at);
  const liveIds = new Set(live.map((b) => b.id));
  const taken = new Set(live.map((b) => new Date(b.slot_datetime).getTime()));

  // Every mentor day still to come, plus any other day a team holds a talk on.
  const dates = new Set<string>(MENTOR_DAYS.filter((d) => d >= today));
  for (const b of live) dates.add(mentorDayOf(b.slot_datetime));

  const days = [...dates].sort().map((date): ScheduleDay => {
    const isMentorDay = (MENTOR_DAYS as readonly string[]).includes(date);
    const weekday = weekdayOf(date);
    const freeStarts = isMentorDay
      ? open
          .filter((s) => s.day_of_week === weekday)
          .map((s) => s.hour * 60 + s.minute)
          .filter((m) => {
            const start = new Date(`${date}T${clock(m)}:00+07:00`).getTime();
            return start > at && !taken.has(start);
          })
      : [];
    return {
      date,
      label: mentorDayLabel(date),
      bookings: live.filter((b) => mentorDayOf(b.slot_datetime) === date).sort((a, b) => a.slot_datetime.localeCompare(b.slot_datetime) || a.id.localeCompare(b.id)),
      free: ranges(freeStarts),
    };
  });

  return {
    waiting: live.filter((b) => b.status === "pending").length,
    days,
    past: bookings.filter((b) => !liveIds.has(b.id)).sort((a, b) => new Date(b.slot_datetime).getTime() - new Date(a.slot_datetime).getTime()),
  };
}

const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

/**
 * A link that opens Google Calendar with this talk filled in. It carries the
 * time, the team's label and the Discord room only: what the team wrote stays
 * on the dashboard, out of the link.
 */
export function googleCalendarUrl(booking: Pick<MentorBooking, "slot_datetime" | "duration_minutes" | "discord_room" | "group_name">, dashboardUrl: string): string {
  const start = new Date(booking.slot_datetime).getTime();
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `Elemental Hackathon: คุยกับ${booking.group_name || "ทีมนักเรียน"}`,
    dates: `${stamp(start)}/${stamp(start + booking.duration_minutes * 60_000)}`,
    details: `ดูเรื่องที่ทีมอยากปรึกษาได้ที่ ${dashboardUrl}`,
    location: booking.discord_room != null ? `Discord Room ${booking.discord_room}` : "Discord",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
