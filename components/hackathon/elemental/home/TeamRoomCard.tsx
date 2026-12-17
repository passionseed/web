import { MessagesSquare, UsersRound } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import type { TeamRoom } from "@/lib/hackathon/elemental/team-room";

// From the lib, not ../ConnectDiscord: that file is a client module, and this server component would get a stub instead of the text.
import { ELEMENTAL_DISCORD_BUTTON_TH as CONNECT_DISCORD_LABEL } from "@/lib/hackathon/elemental/discordLink";
import { StepCardBody, stepCardFrame } from "./StepCardBody";

// [TH-REVIEW] DRAFT copy. The students asked in #ถามทีมงาน (4 Dec): "ไม่เห็นช่องแชทของทีม".
export const TEAM_ROOM_COPY = {
  open: { title: "ห้องทีมใน Discord", body: "ห้องแชทและห้องเสียงของทีม", link: "เปิดห้องทีม" },
  waitingFor: (names: readonly string[]) =>
    `${names.join(", ")} ยังไม่ได้เข้า Discord เลยยังไม่เห็นห้องทีม ให้เพื่อนเปิดหน้านี้ด้วยบัญชีของตัวเอง แล้วกดปุ่ม "${CONNECT_DISCORD_LABEL}"`,
  openingTitle: "ห้องทีมกำลังเปิด",
  openingBody: "ห้องแชทและห้องเสียงของทีมจะขึ้นใน Discord ภายในไม่กี่นาที ถ้าผ่านไป 15 นาทีแล้วยังไม่เห็น ถามทีมงานในห้อง #ถามทีมงาน",
  connectTitle: "ห้องทีมใน Discord",
  connectBody: `ห้องทีมจะขึ้นให้คุณหลังจากกดปุ่ม "${CONNECT_DISCORD_LABEL}" ด้านบน`,
} as const;

/**
 * The team's Discord room, under the main card (Big, 2026-12-05). Open: a link
 * straight to the team's channel. Not open yet: what happens next. Either
 * way, the teammates who haven't connected Discord, so the student can chase
 * them instead of asking staff. lib/hackathon/elemental/team-room.ts.
 */
export function TeamRoomCard({ room }: { room: TeamRoom }) {
  if (room.state === "connect") {
    // The main card above holds the one bright connect button.
    return <Note title={TEAM_ROOM_COPY.connectTitle} lines={[TEAM_ROOM_COPY.connectBody]} />;
  }
  const waiting = room.waitingFor.length ? TEAM_ROOM_COPY.waitingFor(room.waitingFor) : null;
  if (room.state === "open" && room.url) {
    const frame = stepCardFrame();
    return (
      <div className="space-y-2">
        <a href={room.url} target="_blank" rel="noopener noreferrer" className={frame.className} style={frame.style}>
          <StepCardBody icon={MessagesSquare} {...TEAM_ROOM_COPY.open} />
        </a>
        {waiting && (
          <p className="px-4 text-sm" style={{ color: EL.inkSoft }}>
            {waiting}
          </p>
        )}
      </div>
    );
  }
  if (room.state === "open") return waiting ? <Note title={TEAM_ROOM_COPY.open.title} lines={[waiting]} /> : null;
  return <Note title={TEAM_ROOM_COPY.openingTitle} lines={waiting ? [TEAM_ROOM_COPY.openingBody, waiting] : [TEAM_ROOM_COPY.openingBody]} />;
}

/** A card that explains, not a link: the frame's look without its hover. */
function Note({ title, lines }: { title: string; lines: string[] }) {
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
      </span>
    </section>
  );
}
