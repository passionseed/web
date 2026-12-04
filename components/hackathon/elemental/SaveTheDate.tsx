import { CalendarPlus, Download } from "lucide-react";
import type { ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { OPENING_ICS_PATH, openingGoogleCalendarUrl } from "@/lib/hackathon/elemental/opening-calendar";

import { openingLongTh } from "./elemental-faq";

/**
 * Before kickoff, in place of the hand-in step (Big, 2026-12-01): the
 * opening night on Discord, its day and time read from facts.ts, and the
 * Discord connect step as the action when it isn't done yet. On the home it
 * is the big card (`now`); on the paid page a quieter one under the account
 * step. Nothing is handed in before kickoff (research.ts, handInStarted).
 */
export function SaveTheDate({
  now,
  action,
  children,
}: {
  /** The home's big card: the bright border, and the `#now` anchor the checklist jumps to. */
  now?: boolean;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section
      id={now ? "now" : undefined}
      aria-labelledby="save-the-date-title"
      className="scroll-mt-6 space-y-4 rounded-2xl p-5 sm:p-7"
      style={{ boxShadow: now ? `inset 0 0 0 2px ${EL.flame}` : `inset 0 0 0 1px ${EL.ink}` }}
    >
      <div className="space-y-1.5">
        <p className="text-sm font-semibold" style={{ color: EL.flame }}>
          {SAVE_THE_DATE_EYEBROW}
        </p>
        <h2 id="save-the-date-title" className="text-pretty text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
          เปิดงานบน Discord <span className="block">{openingLongTh()} น.</span>
        </h2>
        {children && (
          <div className="text-pretty" style={{ color: EL.inkSoft }}>
            {children}
          </div>
        )}
      </div>
      {action}
      {now && <AddToCalendar />}
    </section>
  );
}

/** DRAFT copy. The opening into the calendar they already use: Google, or an .ics file for Apple and Outlook. */
function AddToCalendar() {
  const pill = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold";
  return (
    <div className="flex flex-wrap gap-2">
      <a href={openingGoogleCalendarUrl()} target="_blank" rel="noopener noreferrer" className={pill} style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}` }}>
        <CalendarPlus aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
        เพิ่มลง Google Calendar
      </a>
      <a href={OPENING_ICS_PATH} download className={pill} style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}` }}>
        <Download aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
        เพิ่มลงปฏิทิน iPhone / Outlook
      </a>
    </div>
  );
}

/** The small line over the date. */
export const SAVE_THE_DATE_EYEBROW = "จดวันไว้เลย";

/** Under the date while Discord isn't connected yet. */
export const SAVE_THE_DATE_CONNECT = "ดูประกาศ เข้าเวิร์กช็อป และคุยกับทีมได้ใน Discord เชื่อมไว้ก่อน วันเปิดงานจะเข้าได้ทันที";
