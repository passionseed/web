import type { ElementalSlot } from "@/components/hackathon/poster/elemental/facts";
import { mentorDayLabel } from "@/lib/elemental/core/mentor";
import { qaClockLabel, qaDay, type QaSession } from "@/lib/elemental/core/qa";
import { elementTh } from "@/lib/hackathon/elemental/mentor-door";

/** One line of the calendar: when, what, who and where. */
export type CalendarRow = {
  key: string;
  /** "19:00", "17:00 ถึง 18:00", or null for an all-day slot. */
  time: string | null;
  what: string;
  who: string | null;
  where: string | null;
  kind: ElementalSlot["kind"] | "qa";
};

export type CalendarDay = { date: string; label: string; rows: CalendarRow[] };

/** "HH:MM" for sorting; an all-day slot sorts first. */
const sortTime = (time: string | null) => time?.slice(0, 5) ?? "00:00";

/**
 * The whole Elemental programme by Bangkok day: the fixed slots from
 * facts.ts plus every owner Q&A students can see (owner-qa-store), in time
 * order. Pure, so the page and its test share it.
 */
export function buildCalendar(slots: readonly ElementalSlot[], qa: readonly Pick<QaSession, "name" | "element" | "startsAt" | "minutes">[]): CalendarDay[] {
  const rows: (CalendarRow & { date: string })[] = [
    ...slots.map((s) => ({
      key: `slot|${s.date}|${s.time}|${s.kind}`,
      date: s.date,
      time: s.time,
      what: s.th,
      who: s.whoTh ?? null,
      where: s.whereTh ?? null,
      kind: s.kind,
    })),
    ...qa.map((s) => {
      const element = elementTh(s.element);
      return {
        key: `qa|${s.startsAt}|${s.name}`,
        date: qaDay(s),
        time: qaClockLabel(s),
        what: element ? `Q&A กับเจ้าของโจทย์ ธาตุ${element}` : "Q&A กับเจ้าของโจทย์",
        who: s.name,
        where: "Google Meet",
        kind: "qa" as const,
      };
    }),
  ];

  const byDay = new Map<string, CalendarRow[]>();
  for (const { date, ...row } of rows) byDay.set(date, [...(byDay.get(date) ?? []), row]);

  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, dayRows]) => ({
      date,
      label: mentorDayLabel(date),
      rows: dayRows.sort((a, b) => sortTime(a.time).localeCompare(sortTime(b.time))),
    }));
}
