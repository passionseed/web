import type { Metadata } from "next";

import { Body, EditorialLink, Fine, H1, H2, Page, SkyBand, v } from "@/components/hackathon/elemental/share/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { MENTOR_DOOR_PATH, mentorDayOf } from "@/lib/elemental/core/mentor";
import { buildCalendar, type CalendarRow } from "@/lib/hackathon/elemental/calendar";
import { loadStudentQa, type StudentQaSession } from "@/lib/hackathon/elemental/owner-qa-store";
import { lessonsOpen } from "@/lib/elemental/web/lessons";
import { sessionAnchor, sessionAt, sessionLinks, type SpeakerSession } from "@/lib/elemental/web/sessions";
import { loadSessions } from "@/lib/supabase/elemental-sessions";

// Owners add and move their Q&A times, so read them on every visit.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ปฏิทิน | ${ELEMENTAL.edition} Hackathon`,
  description: "ทุกกิจกรรมของ Elemental Hackathon ในที่เดียว: วันเวลา ใครสอน และเข้าที่ไหน",
};

async function loadQa(now: number): Promise<{ sessions: StudentQaSession[]; failed: boolean }> {
  try {
    return { sessions: await loadStudentQa(now, false), failed: false };
  } catch (error) {
    console.error(`[calendar] Q&A list failed: ${error instanceof Error ? error.message.split(":")[0] : "error"}`);
    return { sessions: [], failed: true };
  }
}

/** The speaker session's place on Island learn, when this row is one with links and the learn page is open (HAC-120). */
function replayHref(all: readonly SpeakerSession[], date: string, time: string | null): string | null {
  if (!lessonsOpen()) return null;
  // Staff-saved links count too (loadSessions merges them over the seed; Grok review).
  const session = sessionAt(all, date, time);
  if (!session || sessionLinks(session).length === 0) return null;
  return `/hackathon/island/learn?from=calendar#${sessionAnchor(session.id)}`;
}

function Row({ row, replay }: { row: CalendarRow; replay?: string | null }) {
  return (
    <li className="grid grid-cols-[88px_1fr] gap-x-4 border-b py-4 sm:grid-cols-[120px_1fr]" style={{ borderColor: v.ruleSoft }}>
      <span className="text-[15px] leading-[1.6]" style={{ color: row.kind === "due" ? v.action : v.secondary }}>
        {row.time ? `${row.time} น.` : "ทั้งวัน"}
      </span>
      <div>
        <p className="text-[17px] leading-[1.5]" style={{ color: row.kind === "due" ? v.action : v.text }}>
          {row.what}
        </p>
        {row.who ? (
          <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: v.secondary }}>
            {row.who}
          </p>
        ) : null}
        {row.where ? (
          <p className="mt-1 text-[15px] font-semibold leading-[1.5]" style={{ color: v.text }}>
            ที่ {row.where}
          </p>
        ) : null}
        {replay ? (
          <p className="mt-1 text-[15px] leading-[1.5]">
            {/* [TH-REVIEW] */}
            <a href={replay} className="underline underline-offset-[3px]" style={{ color: v.text }}>
              ดูย้อนหลัง
            </a>
          </p>
        ) : null}
      </div>
    </li>
  );
}

/**
 * /hackathon/elemental/calendar: the one calendar for Elemental. Fixed slots
 * come from facts.ts (the same list the landing and the FAQ read); owner
 * Q&As come live from owner-qa-store. Meet links are not shown here: they
 * open on the mentors page and in each team's Discord channel 10 minutes
 * before a session.
 */
export default async function ElementalCalendarPage() {
  const now = Date.now();
  const [{ sessions, failed }, { sessions: speakerSessions }] = await Promise.all([loadQa(now), loadSessions()]);
  const days = buildCalendar(ELEMENTAL.schedule, sessions);
  const today = mentorDayOf(new Date(now).toISOString());

  return (
    <Page
      surface="ground"
      sky={<SkyBand title={<H1>ปฏิทิน Elemental</H1>} lead="ทุกกิจกรรมในที่เดียว: วันเวลา ใครสอน และเข้าที่ไหน" height={240} />}
    >
      <div lang="th">
        <Fine className="mt-2">
          เวลาไทยทั้งหมด ลิงก์ Google Meet ของ Q&amp;A ดูได้เลยที่หน้า{" "}
          <EditorialLink href={MENTOR_DOOR_PATH} size="sm">
            คุยกับ Mentor
          </EditorialLink>{" "}
          (เข้าสู่ระบบก่อน) และบอทจะส่งในช่องทีมบน Discord 10 นาทีก่อนเริ่ม
        </Fine>
        {failed ? (
          <Body className="mt-4" secondary>
            ตอนนี้โหลดเวลา Q&amp;A กับเจ้าของโจทย์ไม่ได้ ลองรีเฟรชอีกครั้ง
          </Body>
        ) : null}

        {days.map((day) => {
          const isToday = day.date === today;
          const past = day.date < today;
          return (
            <section key={day.date} className="mt-10" aria-labelledby={`day-${day.date}`} style={past ? { opacity: 0.55 } : undefined}>
              <H2 id={`day-${day.date}`}>
                {day.label}
                {isToday ? (
                  <span className="ml-3 align-middle text-[15px] font-semibold" style={{ color: v.action, fontFamily: "inherit" }}>
                    วันนี้
                  </span>
                ) : null}
              </H2>
              <ol className="mt-3 border-t" style={{ borderColor: v.rule }}>
                {day.rows.map((row) => (
                  <Row key={row.key} row={row} replay={row.kind === "qa" ? null : replayHref(speakerSessions, day.date, row.time)} />
                ))}
              </ol>
            </section>
          );
        })}
      </div>
    </Page>
  );
}
