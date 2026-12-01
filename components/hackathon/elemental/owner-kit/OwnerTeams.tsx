import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { bangkokDay, bangkokTime } from "@/lib/elemental/core";
import {
  FEED_PRIVACY_LINE,
  NOTE_CHANGED,
  NOTE_TRIED,
  bookingLine,
  elementTh,
  feedTimeLabel,
  handinDueLabel,
  ownerFeedHeadline,
  teamStatusLine,
  unmatchedBookingsLine,
  type FeedTeam,
  type OwnerFeed,
} from "@/lib/hackathon/elemental/owner-feed";
import type { OwnerElement } from "@/lib/hackathon/elemental/owner-link";

import { RULE } from "./OwnerFrame";

const soft = { fontWeight: 300, color: EL.creamSoft } as const;

function TeamRow({ team, accent }: { team: FeedTeam; accent: string }) {
  return (
    <li className="py-4" style={{ borderTop: RULE }}>
      <div className="flex items-start gap-3">
        <span
          className="mt-[9px] h-2.5 w-2.5 flex-none rounded-full"
          style={{ background: team.activeToday ? accent : "transparent", border: `1.5px solid ${team.active ? accent : "rgba(243,239,230,0.45)"}` }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[20px] leading-[1.35]" style={{ fontWeight: 400, fontStyle: team.named ? "normal" : "italic" }}>
            {team.label}
          </p>
          <p className="mt-0.5 text-[16px] leading-[1.5]" style={soft}>
            {team.activeToday && <span className="sr-only">มีความเคลื่อนไหววันนี้: </span>}
            {teamStatusLine(team)}
          </p>

          {team.notes.length > 0 && (
            <ul className="mt-3 space-y-3">
              {team.notes.map((n) => (
                <li key={n.at} className="pl-3 text-[16px] leading-[1.55]" style={{ borderLeft: `2px solid ${accent}`, fontWeight: 300 }}>
                  {n.tried && (
                    <span className="block">
                      <span style={{ color: EL.creamSoft }}>{NOTE_TRIED}: </span>
                      {n.tried}
                    </span>
                  )}
                  {n.changed && (
                    <span className="block">
                      <span style={{ color: EL.creamSoft }}>{NOTE_CHANGED}: </span>
                      {n.changed}
                    </span>
                  )}
                  <span className="mt-0.5 block text-[14px]" style={{ color: EL.creamSoft }}>
                    {feedTimeLabel(n.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {team.bookings.length > 0 && (
            <p className="mt-3 text-[16px] leading-[1.5]" style={{ fontWeight: 300 }}>
              <span style={{ color: EL.creamSoft }}>นัดคุยกับคุณ: </span>
              {team.bookings.map(bookingLine).join(", ")}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * "Your teams" on the owner home (Squad 3, 2026-11-30): the teams on the
 * owner's element, live, under the privacy rule in owner-feed.ts. Before the
 * opening it only says when the teams arrive.
 */
export function OwnerTeams({
  element,
  feed,
  now,
  opensAt,
  accent,
}: {
  element: OwnerElement;
  /** null: couldn't be read (or the island isn't set up yet). */
  feed: OwnerFeed | null;
  now: Date;
  opensAt: Date;
  accent: string;
}) {
  const th = elementTh(element);
  const open = now.getTime() >= opensAt.getTime();
  const opening = `${formatThaiDate(bangkokDay(opensAt))} ${bangkokTime(opensAt)}`;

  return (
    <section id="teams" className="mt-10 scroll-mt-6" aria-labelledby="teams-title">
      <h2 id="teams-title" className="text-[30px] leading-[1.2] sm:text-[40px]" style={{ fontFamily: EL_FONT.display, fontWeight: 200 }}>
        ทีมที่ทำโจทย์ธาตุ{th} <span className="text-[18px] sm:text-[20px]" style={soft}>(Your teams)</span>
      </h2>

      <TeamsBody feed={feed} open={open} opening={opening} accent={accent} />
    </section>
  );
}

function TeamsBody({ feed, open, opening, accent }: { feed: OwnerFeed | null; open: boolean; opening: string; accent: string }) {
  if (!open && (!feed || feed.total === 0)) {
    return (
      <p className="mt-3 text-[17px] leading-[1.55]" style={soft}>
        ข้อมูลทีมจะแสดงที่นี่ตั้งแต่เปิดงาน {opening} และเราส่งสรุปให้ทางอีเมลทุก 2 วัน
      </p>
    );
  }
  if (!feed) {
    return (
      <p className="mt-3 px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="alert">
        โหลดข้อมูลทีมไม่ได้ตอนนี้ ลองรีเฟรชอีกครั้งในอีกสักครู่
      </p>
    );
  }
  const unmatched = unmatchedBookingsLine(feed.unmatchedBookings);
  return (
    <>
      <p className="mt-3 text-[22px] leading-[1.4] sm:text-[26px]" style={{ fontWeight: 400 }}>
        {ownerFeedHeadline(feed)}
      </p>
      <p className="mt-1 text-[15px] leading-[1.5]" style={soft}>
        {handinDueLabel()} · {FEED_PRIVACY_LINE}
      </p>
      {feed.teams.length > 0 && (
        <ul className="mt-4" style={{ borderBottom: RULE }}>
          {feed.teams.map((team) => (
            <TeamRow key={team.id} team={team} accent={accent} />
          ))}
        </ul>
      )}
      {unmatched && (
        <p className="mt-3 text-[15px]" style={soft}>
          {unmatched}
        </p>
      )}
    </>
  );
}
