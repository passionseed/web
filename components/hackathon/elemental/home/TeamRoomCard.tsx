import { MessagesSquare, UsersRound } from "lucide-react";
import type { ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ROOM_MIN_STUDENTS, type TeamRoom } from "@/lib/hackathon/elemental/team-room";

import { CONNECT_DISCORD_LABEL } from "../ConnectDiscord";
import { StepCardBody, stepCardFrame } from "./StepCardBody";

// [TH-REVIEW] DRAFT copy. The title is the students' own question in #ถามทีมงาน (4 Dec): "ไม่เห็นช่องแชทของทีม".
export const TEAM_ROOM_COPY = {
  open: { title: "ห้องทีมใน Discord", body: "ห้องแชทและห้องเสียงของทีม", link: "เปิดห้องทีม" },
  waitingTitle: "ยังไม่เห็นห้องทีมใน Discord?",
  waitingBody: (n: number) => `ห้องทีมจะเปิดเองเมื่อคนในทีมเข้า Discord ครบ ${ROOM_MIN_STUDENTS} คน ตอนนี้เข้าแล้ว ${n} คน`,
  waitingFor: (names: readonly string[]) =>
    `ยังไม่ได้เข้า: ${names.join(", ")} ให้เพื่อนเปิดหน้านี้ด้วยบัญชีของตัวเอง แล้วกดปุ่ม "${CONNECT_DISCORD_LABEL}"`,
  youToo: `คุณเองก็ยังไม่ได้เข้า Discord กดปุ่ม "${CONNECT_DISCORD_LABEL}" ด้านบนก่อน`,
  openingTitle: "ห้องทีมกำลังเปิด",
  openingBody: "คนในทีมเข้า Discord ครบแล้ว ห้องทีมจะขึ้นใน Discord ภายในไม่กี่นาที ถ้าผ่านไป 15 นาทีแล้วยังไม่เห็น ถามทีมงานในห้อง #ถามทีมงาน",
  aloneTitle: "ห้องทีมใน Discord",
  aloneBody: `ห้องทีมจะเปิดเมื่อทีมมีสมาชิกอย่างน้อย ${ROOM_MIN_STUDENTS} คน ชวนเพื่อนเข้าทีมก่อน`,
  teamUp: "หาเพื่อนในโอเพนแชท",
} as const;

/**
 * The team's Discord room, under the main card (Big, 2026-12-05). Open: a link
 * straight to the team's channel. Not open yet: why, in one card, and who in
 * the team still has to connect Discord, so the student can chase them instead
 * of asking staff. The rule behind it (at least 2 students before a room
 * exists) is the bot's safeguarding rule: lib/hackathon/elemental/team-room.ts.
 */
export function TeamRoomCard({ room, teamUpUrl }: { room: TeamRoom; teamUpUrl: string | null }) {
  if (room.state === "open") {
    if (!room.url) return null;
    const frame = stepCardFrame();
    return (
      <a href={room.url} target="_blank" rel="noopener noreferrer" className={frame.className} style={frame.style}>
        <StepCardBody icon={MessagesSquare} {...TEAM_ROOM_COPY.open} />
      </a>
    );
  }
  if (room.state === "opening") {
    return <Note title={TEAM_ROOM_COPY.openingTitle} lines={[TEAM_ROOM_COPY.openingBody]} />;
  }
  if (room.state === "alone") {
    return (
      <Note
        title={TEAM_ROOM_COPY.aloneTitle}
        lines={[TEAM_ROOM_COPY.aloneBody]}
        action={
          teamUpUrl ? (
            <a href={teamUpUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold underline underline-offset-4" style={{ color: EL.flame }}>
              {TEAM_ROOM_COPY.teamUp}
            </a>
          ) : null
        }
      />
    );
  }
  const lines = [TEAM_ROOM_COPY.waitingBody(room.inDiscord)];
  if (room.waitingFor.length) lines.push(TEAM_ROOM_COPY.waitingFor(room.waitingFor));
  if (!room.youInDiscord) lines.push(TEAM_ROOM_COPY.youToo);
  // Not in Discord yourself: the main card above already holds the one bright connect button.
  return <Note title={TEAM_ROOM_COPY.waitingTitle} lines={lines} />;
}

/** A card that explains, not a link: the frame of the cards around it, with no chevron. */
function Note({ title, lines, action }: { title: string; lines: string[]; action?: ReactNode }) {
  // The frame's look without its hover: this card isn't a link.
  return (
    <section aria-label={title} className="flex w-full items-start gap-4 rounded-2xl p-4 text-left" style={stepCardFrame().style}>
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `${EL.ink}0d` }}>
        <UsersRound className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block font-semibold">{title}</span>
        {lines.map((line) => (
          <span key={line} className="block text-sm" style={{ color: EL.inkSoft }}>
            {line}
          </span>
        ))}
        {action && <span className="block pt-2">{action}</span>}
      </span>
    </section>
  );
}
