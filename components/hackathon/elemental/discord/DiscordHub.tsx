import { Check } from "lucide-react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import type { DiscordStep } from "@/lib/hackathon/elemental/discord-page";
import {
  ELEMENTAL_DISCORD_PAGE,
  NOT_MINE_LINK_TH,
  elementalNotMinePath,
  shownDiscordOutcome,
  type ElementalDiscordOutcome,
} from "@/lib/hackathon/elemental/discordLink";
import type { DiscordPageData } from "@/lib/supabase/elemental-discord-roster";

import { ConnectDiscord } from "../ConnectDiscord";
import { DISCORD_OUTCOME_COPY, DiscordOutcomeNote } from "../PaidAccount";
import { HomeFooter, HomeShell } from "../home/HomeView";
import { DiscordSignIn, HomeSignIn } from "../home/HomeSignIn";
import { TeamRoomCard } from "../home/TeamRoomCard";

/**
 * The permanent Discord link, passionseed.org/hackathon/discord (HAC-117).
 * The same URL for every student on every day: sign in, then one button that
 * does whatever is missing (connect Discord, or put the linked Discord back in
 * the server), then the team room.
 */

// [TH-REVIEW] DRAFT copy: every Thai string in this file.
export const DISCORD_PAGE_COPY = {
  title: "เข้า Discord ของงาน",
  signedOutBody: "เข้าสู่ระบบก่อน แล้วเราพาเข้า Discord ของงานกับห้องทีมให้",
  keepLink: "ลิงก์นี้ใช้ได้ทุกวัน เก็บไว้ได้เลย",
  steps: { account: "บัญชี PassionSeed", discord: "เชื่อม Discord", server: "อยู่ใน Discord ของงาน", room: "ห้องทีม" },
  connectBody: "ยังไม่ได้เชื่อม Discord กดปุ่มแล้วเข้าด้วย Discord ของตัวเอง เราพาเข้า Discord ของงานกับห้องทีมให้ในครั้งเดียว",
  rejoinBody: (username: string | null) =>
    `Discord ที่เชื่อมไว้${username ? ` (${username})` : ""} ยังไม่อยู่ใน Discord ของงาน กดปุ่มแล้วเข้าด้วย Discord บัญชีนี้ เราพาเข้าให้อีกครั้ง`,
  rejoinButton: "เข้า Discord ของงานอีกครั้ง",
  unrecordedBody: "อยู่ใน Discord ของงานแล้ว แต่ยังไม่ได้ผูกกับทีม กดปุ่มแล้วเข้าด้วย Discord บัญชีนี้ ห้องทีมจะขึ้นให้",
  unrecordedButton: "ผูก Discord กับทีม",
  serverLimitButton: "ออกจากเซิร์ฟเวอร์แล้ว ลองอีกครั้ง",
  readyBody: "อยู่ใน Discord ของงานแล้ว",
  openDiscord: "เปิด Discord",
  invite: "หรือเข้าด้วยลิงก์เชิญ",
} as const;

const button = "inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold";
const filled = { backgroundColor: EL.flame, color: EL.flameWhite };

function Heading() {
  return (
    <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
      {DISCORD_PAGE_COPY.title}
    </h1>
  );
}

function Intro({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-sm" style={{ color: EL.inkSoft }}>
        {ELEMENTAL.edition} Hackathon
      </p>
      <Heading />
      {children}
    </div>
  );
}

/** Signed out: Discord one-tap (which also finishes the link, see the callback) or the email code. A refused sign-in says why. */
export function DiscordPageSignedOut({ outcome, demo }: { outcome?: ElementalDiscordOutcome | null; demo?: boolean }) {
  const refused = outcome === "email" || outcome === "auth" ? DISCORD_OUTCOME_COPY[outcome] : null;
  return (
    <HomeShell>
      <Intro>
        <p style={{ color: EL.inkSoft }}>{DISCORD_PAGE_COPY.signedOutBody}</p>
      </Intro>
      {refused && (
        <p className="text-sm" style={{ color: EL.flame }} role="status">
          {refused}
        </p>
      )}
      <HomeSignIn next={ELEMENTAL_DISCORD_PAGE} demo={demo} />
      <p className="text-sm" style={{ color: EL.inkSoft }}>
        {DISCORD_PAGE_COPY.keepLink}
      </p>
      <HomeFooter />
    </HomeShell>
  );
}

type StepState = "done" | "todo";

function stepStates(step: DiscordStep, roomOpen: boolean): Record<keyof typeof DISCORD_PAGE_COPY.steps, StepState> {
  const linked = step.kind !== "connect";
  const inServer = step.kind === "ready";
  return { account: "done", discord: linked ? "done" : "todo", server: inServer ? "done" : "todo", room: inServer && roomOpen ? "done" : "todo" };
}

function Steps({ states }: { states: Record<keyof typeof DISCORD_PAGE_COPY.steps, StepState> }) {
  return (
    <ol className="space-y-2">
      {(Object.keys(DISCORD_PAGE_COPY.steps) as (keyof typeof DISCORD_PAGE_COPY.steps)[]).map((key, i) => {
        const done = states[key] === "done";
        return (
          <li key={key} className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold"
              style={done ? { backgroundColor: EL.ink, color: EL.cream } : { boxShadow: `inset 0 0 0 1.5px ${EL.ink}40`, color: EL.inkSoft }}
            >
              {done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : i + 1}
            </span>
            <span style={{ color: done ? EL.ink : EL.inkSoft }}>
              {DISCORD_PAGE_COPY.steps[key]}
              <span className="sr-only">{done ? " (เสร็จแล้ว)" : " (ยังไม่เสร็จ)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function InviteLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="block text-center text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
      {DISCORD_PAGE_COPY.invite}
    </a>
  );
}

/** The one action for this step. */
function Action({ data, demo }: { data: DiscordPageData; demo?: boolean }) {
  const { step } = data;
  if (step.kind === "conflict") {
    return (
      <p className="text-sm" style={{ color: EL.flame }} role="status">
        {DISCORD_OUTCOME_COPY.conflict}
      </p>
    );
  }
  if (step.kind === "connect") {
    return (
      <div className="space-y-3">
        <p style={{ color: EL.inkSoft }}>{DISCORD_PAGE_COPY.connectBody}</p>
        <ConnectDiscord token={data.token} link={data.hasAccount} returnTo="discord" className={button} style={filled} demo={demo} />
      </div>
    );
  }
  if (step.kind === "rejoin") {
    const full = step.reason === "server_limit";
    const unrecorded = step.reason === "unrecorded";
    return (
      <div className="space-y-3">
        <p style={{ color: full ? EL.flame : EL.inkSoft }} role={full ? "status" : undefined}>
          {full ? DISCORD_OUTCOME_COPY.server_limit : unrecorded ? DISCORD_PAGE_COPY.unrecordedBody : DISCORD_PAGE_COPY.rejoinBody(data.discordUsername)}
        </p>
        {/* A Discord sign-in back to this page: the callback finds the sign-up by this Discord and adds it to the server again.
            Always Discord's account screen, so a shared device can't go through on someone else's Discord. */}
        <DiscordSignIn
          next={ELEMENTAL_DISCORD_PAGE}
          consent
          label={full ? DISCORD_PAGE_COPY.serverLimitButton : unrecorded ? DISCORD_PAGE_COPY.unrecordedButton : DISCORD_PAGE_COPY.rejoinButton}
          demo={demo}
        />
        {/* The invite fails the same way while their Discord is full, and adds nothing for someone already in. */}
        {!full && !unrecorded && data.invite && <InviteLink href={data.invite} />}
      </div>
    );
  }
  const roomUrl = data.room?.state === "open" ? data.room.url : null;
  return (
    <div className="space-y-3">
      <p style={{ color: EL.inkSoft }}>{DISCORD_PAGE_COPY.readyBody}</p>
      {data.room ? <TeamRoomCard room={data.room} /> : null}
      {!roomUrl && data.invite && (
        <a href={data.invite} target="_blank" rel="noopener noreferrer" className={button} style={filled}>
          {DISCORD_PAGE_COPY.openDiscord}
        </a>
      )}
    </div>
  );
}

export function DiscordHub({ data, outcome, demo }: { data: DiscordPageData; outcome: ElementalDiscordOutcome | null; demo?: boolean }) {
  // A "joined" in the URL never hides what Discord says now; the live step wins.
  const shown = shownDiscordOutcome({ discordJoined: data.step.kind === "ready", discordConflict: data.step.kind === "conflict" }, outcome);
  const note = shown && shown !== "joined" && shown !== "conflict" && !(shown === "server_limit" && data.step.kind === "rejoin") ? shown : null;
  return (
    <HomeShell>
      <Intro>
        <Steps states={stepStates(data.step, data.room?.state === "open")} />
      </Intro>
      {note && (
        <div className="space-y-2">
          <DiscordOutcomeNote links={{ line: null, discord: data.invite }} discordOutcome={note} token={data.token} returnTo="discord" demo={demo} />
        </div>
      )}
      <Action data={data} demo={demo} />
      {/* A friend's Discord left signed in: the sign-up page's undo, behind a fresh email code (discord-unlink.ts). */}
      {data.step.kind !== "connect" && (
        <a href={elementalNotMinePath(data.token)} className="block text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
          {NOT_MINE_LINK_TH}
        </a>
      )}
      <p className="text-sm" style={{ color: EL.inkSoft }}>
        {DISCORD_PAGE_COPY.keepLink}
      </p>
      <HomeFooter />
    </HomeShell>
  );
}
