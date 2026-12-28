import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";


import { cancelledLineTh, RFW, startsLineTh } from "./facts";
import { buildCalendar, monthRange, sessionsLineTh, type CalendarDay } from "./journey";
import { BODY_FONT, Section, SectionTitle } from "./parts";

const WEEKDAYS = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];

/** Diagonal hatching for the break, drawn in CSS so it stays crisp. */
const HATCH = "repeating-linear-gradient(135deg, rgba(243,239,230,0.08) 0 1px, transparent 1px 7px)";

function Cell({ day }: { day: CalendarDay }) {
  const isDemo = day.kind === "demo";
  const isSession = day.kind === "session";
  return (
    <div
      className="relative flex aspect-square flex-col items-center justify-center sm:aspect-[4/3]"
      style={{
        backgroundColor: isDemo ? EL.flame : undefined,
        boxShadow: day.isStart ? `inset 0 0 0 1px ${EL.toxicCyan}` : undefined,
      }}
    >
      <span
        className="text-base tabular-nums sm:text-xl"
        style={{
          fontFamily: EL_FONT.display,
          fontWeight: isSession || isDemo ? 400 : 200,
          color: isDemo ? "#1d211f" : isSession ? "#faf8f4" : "rgba(243,239,230,0.3)",
        }}
      >
        {day.day}
      </span>
      {isSession && (
        <span aria-hidden="true" className="mt-1 block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: EL.toxicCyan }} />
      )}
      {isDemo && (
        <span className="mt-0.5 text-[9px] leading-none text-[#1d211f] sm:text-xs" style={{ fontFamily: EL_FONT.mono }}>
          Demo Day
        </span>
      )}
    </div>
  );
}

/**
 * The whole run as a month grid, built from facts.ts: a cyan dot on every
 * live session, the break hatched, Demo Day in flame. Hidden while
 * any date it needs is unknown.
 */
export function RfwCalendar() {
  const weeks = buildCalendar();
  if (!weeks) return null;
  const sessions = sessionsLineTh(weeks);
  return (
    <Section track="calendar">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16">
        <div>
          <SectionTitle>เจอกันวันไหน</SectionTitle>
          <p className="mt-6 text-base leading-relaxed text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
            {sessions} {RFW.scheduleTh}
            {RFW.formatTh ? ` ${RFW.formatTh}` : ""} {cancelledLineTh()}
          </p>
          <ul className="mt-8 space-y-3 text-sm text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
            {RFW.startsOn && (
              <li className="flex items-center gap-3">
                <span aria-hidden="true" className="block h-3 w-5" style={{ boxShadow: `inset 0 0 0 1px ${EL.toxicCyan}` }} />
                วันเริ่ม {startsLineTh()}
              </li>
            )}
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="block h-2 w-2 rounded-full" style={{ backgroundColor: EL.toxicCyan }} />
              เจอกันออนไลน์{RFW.sessionTime ? ` ${RFW.sessionTime} น.` : ""}
            </li>
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="block h-3 w-5" style={{ backgroundImage: HATCH, outline: "1px solid rgba(243,239,230,0.16)" }} />
              {RFW.breakLabelTh}
            </li>
            <li className="flex items-center gap-3">
              <span aria-hidden="true" className="block h-3 w-5" style={{ backgroundColor: EL.flame }} />
              Demo Day
            </li>
          </ul>
        </div>

        <div role="img" aria-label={`ปฏิทิน ${sessions} และ Demo Day`}>
          <p className="mb-4 text-sm text-[#e8e3d9]/80" style={{ fontFamily: EL_FONT.mono }}>
            {monthRange(weeks)}
          </p>
          <div className="grid grid-cols-7 border-b border-[#f3efe6]/15 pb-2">
            {WEEKDAYS.map((d) => (
              <span key={d} className="text-center text-xs text-[#e8e3d9]/70" style={{ fontFamily: BODY_FONT }}>
                {d}
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div
              key={week.days[0].iso}
              className="relative grid grid-cols-7 border-b border-[#f3efe6]/15"
              style={week.isBreak || week.isHoliday ? { backgroundImage: HATCH } : undefined}
            >
              {week.days.map((day) => (
                <Cell key={day.iso} day={day} />
              ))}
              {week.isBreak && (
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0.5 text-center text-[11px] leading-none text-[#e8e3d9] sm:bottom-2 sm:text-sm"
                  style={{ fontFamily: BODY_FONT }}
                >
                  {RFW.breakLabelTh}
                </span>
              )}
              {week.isHoliday && (
                <span
                  className="pointer-events-none absolute inset-x-0 bottom-0.5 text-center text-[11px] leading-none text-[#e8e3d9] sm:bottom-2 sm:text-sm"
                  style={{ fontFamily: BODY_FONT }}
                >
                  {RFW.holidayLabelTh}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
