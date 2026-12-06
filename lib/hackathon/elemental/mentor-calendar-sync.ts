import type { MentorBooking } from "@/types/mentor";

/**
 * What a mentor's Google Calendar should hold, worked out from their bookings
 * (/hackathon/mentor/dashboard). Accepted talks belong in the calendar;
 * cancelled ones come out. Pure: shared by the server sync, the dashboard and
 * the test.
 */

/** booking id -> fingerprint of the event last written to Google for it. */
export type SyncedMap = Record<string, string>;

export type CalendarEvent = {
  id: string;
  summary: string;
  description: string;
  location: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
};

export type SyncPlan = {
  /** Accepted talks that are not in the calendar yet. */
  add: MentorBooking[];
  /** Talks in the calendar whose time, team or room changed since. */
  update: MentorBooking[];
  /** Booking ids whose event must come out: cancelled, or no longer the mentor's. */
  remove: string[];
  /** Booking ids whose event is in the calendar and up to date. */
  saved: string[];
};

/** What the dashboard is told about the connection. Never a token. */
export type CalendarState =
  | { configured: false }
  | { configured: true; connected: false }
  | { configured: true; connected: true; add: number; update: number; remove: number; saved: string[]; unsaved: string[] };

type Talk = Pick<MentorBooking, "id" | "slot_datetime" | "duration_minutes" | "discord_room" | "group_name" | "status">;

const endOf = (b: Talk) => new Date(b.slot_datetime).getTime() + b.duration_minutes * 60_000;

/**
 * The Google event id of a booking: Google takes ids of 0-9 and a-v, so the
 * booking's own hex id fits. One booking is always the same event, which is
 * what lets a second sync update it instead of adding a twin.
 */
export function eventIdFor(bookingId: string): string {
  return `ps${bookingId.replace(/-/g, "").toLowerCase()}`;
}

/**
 * The event written for an accepted talk. It carries the time, the team's
 * label and the Discord room only: what the team wrote stays on the dashboard,
 * out of the mentor's calendar.
 */
export function calendarEvent(booking: Talk, dashboardUrl: string): CalendarEvent {
  const start = new Date(booking.slot_datetime).getTime();
  return {
    id: eventIdFor(booking.id),
    summary: `Elemental Hackathon: คุยกับ${booking.group_name || "ทีมนักเรียน"}`,
    description: `ดูเรื่องที่ทีมอยากปรึกษาได้ที่ ${dashboardUrl}`,
    location: booking.discord_room != null ? `Discord Room ${booking.discord_room}` : "Discord",
    start: { dateTime: new Date(start).toISOString(), timeZone: "Asia/Bangkok" },
    end: { dateTime: new Date(start + booking.duration_minutes * 60_000).toISOString(), timeZone: "Asia/Bangkok" },
  };
}

/** Changes whenever anything the event shows changes. */
export function fingerprint(booking: Talk): string {
  return [new Date(booking.slot_datetime).toISOString(), booking.duration_minutes, booking.discord_room ?? "", booking.group_name ?? ""].join("|");
}

/**
 * Compares the bookings with what was last written to Google. A talk that has
 * ended is left alone: it stays in the calendar as a record and is never added
 * late.
 */
export function planSync(bookings: readonly MentorBooking[], synced: SyncedMap, now: Date | number = Date.now()): SyncPlan {
  const at = typeof now === "number" ? now : now.getTime();
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const plan: SyncPlan = { add: [], update: [], remove: [], saved: [] };

  for (const b of bookings) {
    if (b.status !== "confirmed") continue;
    const was = synced[b.id];
    if (was === fingerprint(b)) plan.saved.push(b.id);
    else if (endOf(b) <= at) {
      // Over: an event already there keeps counting as saved, a missing one stays out.
      if (was !== undefined) plan.saved.push(b.id);
    } else if (was === undefined) plan.add.push(b);
    else plan.update.push(b);
  }

  for (const id of Object.keys(synced)) {
    const b = byId.get(id);
    if (!b || b.status !== "confirmed") plan.remove.push(id);
  }

  const order = (a: MentorBooking, b: MentorBooking) => a.slot_datetime.localeCompare(b.slot_datetime) || a.id.localeCompare(b.id);
  plan.add.sort(order);
  plan.update.sort(order);
  plan.remove.sort();
  return plan;
}

export function connectedState(plan: SyncPlan): Extract<CalendarState, { connected: true }> {
  return {
    configured: true,
    connected: true,
    add: plan.add.length,
    update: plan.update.length,
    remove: plan.remove.length,
    saved: plan.saved,
    unsaved: [...plan.add, ...plan.update].map((b) => b.id),
  };
}

/** The one line the dashboard shows about what a sync would do, or null when nothing would change. */
export function pendingLine(state: { add: number; update: number; remove: number }): string | null {
  const parts = [
    state.add ? `ยังไม่ได้บันทึก ${state.add} นัด` : null,
    state.update ? `มีการเปลี่ยนแปลง ${state.update} นัด` : null,
    state.remove ? `ถูกยกเลิกแล้วต้องลบออก ${state.remove} นัด` : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}
