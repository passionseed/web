import {
  BookOpen,
  CalendarCheck,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  DoorOpen,
  type LucideIcon,
  Map as MapIcon,
  MessageCircle,
  MessagesSquare,
  PenLine,
  MessageSquareText,
  Shapes,
  Share2,
  Target,
  Upload,
  UserRound,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { EL, EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, demoDayLine, teamChangeDeadlineTh, teamElementLockTh } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { NOT_MINE_LINK_TH, elementalNotMinePath, shownDiscordOutcome, type ElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { homeFacts, type HomeData } from "@/lib/hackathon/elemental/home-facts";
import { placeholderName, type LobbyPayload } from "@/lib/hackathon/elemental/lobby";
import { CERTIFICATE_PATH } from "@/lib/hackathon/elemental/research";
import { checklist, demoDayOver, handInShown, homePhase, nextStep, phaseLineTh, thaiWhen, type CheckKey, type NextStep } from "@/lib/hackathon/elemental/home-phase";
import { GUIDEBOOK_PATH } from "@/lib/hackathon/elemental/guidebook";
import { ORIENTATION_PATH } from "@/lib/hackathon/elemental/orientation-form";
import { TEAM_NOTES_COPY, teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { elementalTeamSignupOpen } from "@/lib/hackathon/elemental/registration";
import { TEAM_ELEMENT_READY, elementTh } from "@/lib/hackathon/elemental/team-element";
import { paidInviteState } from "@/lib/hackathon/elemental/team-invite";

import { CONNECT_DISCORD_LABEL, ConnectDiscord } from "../ConnectDiscord";
import { StepCardBody, stepCardFrame, type StepCardContent } from "./StepCardBody";
import { TeamBoardCard } from "./TeamBoardCard";
import { TeamRoomCard } from "./TeamRoomCard";
import { DemoDayCard, demoDayStepCard } from "@/components/hackathon/elemental/demo-day-rsvp/DemoDayCard";
import { DISCORD_OUTCOME_COPY, DiscordOutcomeNote } from "../PaidAccount";
import { PaidInvite } from "../PaidInvite";
import { BuddySection, joinNotes, Team, whoAndPeople } from "../PayView";
import { placeFor, ticketNumber } from "../places";
import { Ticket } from "../Ticket";
import { LobbyPanel } from "../lobby/LobbyView";
import { BeforeStart } from "../research/BeforeStart";
import { surfaceVars } from "../share/ui";
import { StyledTeamName } from "../team-style/StyledTeamName";
import { SAVE_THE_DATE_CONNECT, SaveTheDate } from "../SaveTheDate";
import { Countdown } from "./Countdown";
import { ElementChip } from "./ElementChip";
import { TeamNamePreview } from "./TeamNamePreview";

/**
 * The signed-in hackathon home (Big, 2026-11-30; laid out for computers
 * 2026-12-02), in one order for every phase: the team's name as the
 * headline; ONE big card with the ONE bright button (the next thing to do,
 * nextStep in lib/hackathon/elemental/home-phase.ts); the checklist; #451's
 * questionnaire card; the name preview, the team and the buddy pass. On a
 * computer the live waiting room, the ticket and small links sit on the
 * right; on a phone they come last. LINE is only a footer link: Discord is
 * the main channel.
 *
 * DRAFT copy: every Thai string in this file.
 */

type Props = {
  data: HomeData;
  now: Date;
  discordOutcome?: ElementalDiscordOutcome | null;
  /** The waiting room for the side panel (null: not loaded, no panel). */
  lobby?: LobbyPayload | null;
  /** The demo: nothing saves, and the countdowns stand still at `now`. */
  demo?: boolean;
};

const bright = "inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold";
const brightStyle: CSSProperties = { backgroundColor: EL.flame, color: EL.flameWhite };
const textLink = "underline underline-offset-4";

/**
 * The one bright button that goes to Discord: open it, or connect it first.
 * Never over a stored island conflict (this Discord account holds another
 * sign-up's seat): then only the line saying to ask staff.
 */
function DiscordAction({ data, label, demo }: { data: HomeData; label: string; demo?: boolean }) {
  const { reg, links, token } = data;
  if (reg.discordConflict) {
    return (
      <p className="text-sm" style={{ color: EL.flame }} role="status">
        {DISCORD_OUTCOME_COPY.conflict}
      </p>
    );
  }
  if (reg.discordJoined && links.discord) {
    return (
      <a href={links.discord} target="_blank" rel="noopener noreferrer" className={bright} style={brightStyle}>
        {label}
      </a>
    );
  }
  return (
    <ConnectDiscord
      token={token}
      className={bright}
      style={brightStyle}
      label={reg.discordLinked ? label : CONNECT_DISCORD_LABEL}
      link={!reg.discordLinked}
      demo={demo}
    />
  );
}

function Card({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <section id="now" aria-labelledby="now-title" className="scroll-mt-6 space-y-4 rounded-2xl p-5 sm:p-7" style={{ boxShadow: `inset 0 0 0 2px ${EL.flame}` }}>
      <div className="space-y-1.5">
        <p className="text-sm font-semibold" style={{ color: EL.flame }}>
          ตอนนี้ทำอันนี้
        </p>
        <h2 id="now-title" className="text-pretty text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
          {title}
        </h2>
        {children && (
          <div className="text-pretty" style={{ color: EL.inkSoft }}>
            {children}
          </div>
        )}
      </div>
      {action}
    </section>
  );
}

const time = (d: Date) => thaiWhen(d).split(" ").slice(-2).join(" ");

/** The team step: the invite (its LINE button is the bright one), the deadline and the find-a-team OpenChat. */
function TeamCard({ data, closesAt, demo }: { data: HomeData; closesAt: Date; demo?: boolean }) {
  const { reg, token, teamUpUrl } = data;
  const invite = paidInviteState({ team: reg.team, teamChangeOpen: true, signUpOpen: demo || elementalTeamSignupOpen() });
  const after = (
    <p className="text-sm" style={{ color: EL.inkSoft }}>
      ทีมละ {ELEMENTAL.teamMin}–{ELEMENTAL.teamMax} คน เปลี่ยนทีมได้ถึง {thaiWhen(closesAt)}
      {teamUpUrl && (
        <>
          {" · "}
          <a href={teamUpUrl} target="_blank" rel="noopener noreferrer" className={textLink}>
            หาเพื่อนในโอเพนแชท
          </a>
        </>
      )}
    </p>
  );
  if (invite) {
    return (
      <div id="now" className="scroll-mt-6 space-y-3">
        <p className="text-sm font-semibold" style={{ color: EL.flame }}>
          ตอนนี้ทำอันนี้
        </p>
        <PaidInvite token={token} team={reg.team} startNotes={joinNotes(reg)} until={teamChangeDeadlineTh()} buddyPassAvailable={reg.buddyPass?.state === "available"} demo={demo} />
        {after}
      </div>
    );
  }
  return (
    <Card
      title={`ทีมยังไม่ครบ ${ELEMENTAL.teamMin} คน`}
      action={
        teamUpUrl ? (
          <a href={teamUpUrl} target="_blank" rel="noopener noreferrer" className={bright} style={brightStyle}>
            หาเพื่อนในโอเพนแชท
          </a>
        ) : (
          <a href="#team" className={bright} style={brightStyle}>
            เข้าทีมเพื่อน
          </a>
        )
      }
    >
      <p>เปลี่ยนทีมได้ถึง {thaiWhen(closesAt)}</p>
    </Card>
  );
}

function NowCard({ step, data, now, demo }: { step: NextStep; data: HomeData; now: Date; demo?: boolean }) {
  const frozen = demo ? now.toISOString() : undefined;
  switch (step.kind) {
    case "save-the-date":
      return step.connectDiscord ? (
        <SaveTheDate now action={<DiscordAction data={data} label="เข้า Discord" demo={demo} />}>
          <p>{SAVE_THE_DATE_CONNECT}</p>
        </SaveTheDate>
      ) : (
        <SaveTheDate now action={<DiscordAction data={data} label="เข้า Discord รอไว้เลย" demo={demo} />}>
          <p>
            <Countdown at={step.at.toISOString()} frozenNow={frozen} prefix="อีก " doneText="ถึงเวลาเปิดงานแล้ว" />
          </p>
        </SaveTheDate>
      );
    case "team":
      return <TeamCard data={data} closesAt={step.closesAt} demo={demo} />;
    case "name":
      return (
        <Card
          title="ตั้งชื่อทีม"
          action={
            <Link href={demo ? "#now" : `/hackathon/join/${data.token}/team`} className={bright} style={brightStyle}>
              ตั้งชื่อทีม
            </Link>
          }
        >
          <p>ชื่อทีมจะขึ้นในห้องรอ ให้ทุกทีมเห็นก่อนเปิดงาน</p>
        </Card>
      );
    case "opening":
      return (
        <Card title="เปิดงานแล้ว · เข้า Discord ได้เลย" action={<DiscordAction data={data} label="เข้า Discord" demo={demo} />}>
          <p>เริ่ม {time(step.at)} ทาง Discord</p>
        </Card>
      );
    case "workshop":
      return (
        <Card title={step.slot.th} action={<DiscordAction data={data} label="เข้าเวิร์กช็อปใน Discord" demo={demo} />}>
          {step.started ? (
            <p>เริ่มตั้งแต่ {time(step.at)}</p>
          ) : (
            <p>
              {thaiWhen(step.at)} · <Countdown at={step.at.toISOString()} frozenNow={frozen} prefix="อีก " doneText="ถึงเวลาแล้ว" />
            </p>
          )}
        </Card>
      );
    case "island":
      return (
        <Card
          title="แปลงของทีมรออยู่บนเกาะ Elemental"
          action={
            <Link href={data.islandUrl ?? "#now"} className={bright} style={brightStyle}>
              ไปที่เกาะ
            </Link>
          }
        >
          <p>ส่งงาน {thaiWhen(step.handInAt)}</p>
        </Card>
      );
    case "build":
      return (
        <Card title="ช่วงสร้างผลงาน" action={<DiscordAction data={data} label="เปิด Discord" demo={demo} />}>
          <p>คุยงานกับทีมใน Discord ส่งงาน {thaiWhen(step.handInAt)}</p>
        </Card>
      );
    case "consent":
      return (
        <Card
          title="ก่อนส่งงาน: แบบสอบถามและความยินยอมผู้ปกครอง"
          action={
            <a href="#consent" className={bright} style={brightStyle}>
              ทำให้ครบ
            </a>
          }
        >
          <p>ทุกคนในทีมต้องตอบแบบสอบถาม คนที่อายุไม่ถึง 20 ปีต้องให้ผู้ปกครองยืนยันด้วย ปิดรับ {time(step.handInAt)}</p>
        </Card>
      );
    case "hand-in":
      return (
        <Card
          title={step.handedIn ? "ส่งผลงานแล้ว" : "ส่งผลงานวันนี้"}
          action={
            // The main hand-in (Angpao, 2026-12-10): the biggest, brightest button on the page.
            <Link
              href={demo ? "/hackathon/join/demo/hand-in" : `/hackathon/join/${data.token}/hand-in`}
              className="inline-flex min-h-16 w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-xl font-bold motion-safe:transition-transform motion-safe:hover:scale-[1.02] motion-safe:active:scale-[0.98]"
              style={{ ...brightStyle, boxShadow: `0 0 0 4px ${EL.flameCore}, 0 10px 28px ${EL.flame}80` }}
            >
              <Upload className="h-6 w-6" aria-hidden="true" />
              {step.handedIn ? "ดูหรือแก้ผลงาน" : "ส่งผลงานที่นี่"}
            </Link>
          }
        >
          <p>
            ปิดรับ {time(step.at)} · <Countdown at={step.at.toISOString()} frozenNow={frozen} prefix="อีก " doneText="ปิดรับแล้ว" />
            {step.handedIn ? " แก้ได้จนปิดรับ" : ""}
          </p>
          <p>คลิป รูปปก ภาพหน้าจอ และเล่าปัญหากับวิธีแก้ ใช้ตัดสินและขึ้นแกลเลอรีของงาน</p>
        </Card>
      );
    case "judging":
      return (
        <Card title="กรรมการกำลังตรวจผลงาน" action={<DiscordAction data={data} label="ติดตามใน Discord" demo={demo} />}>
          <p>{demoDayLine()}</p>
        </Card>
      );
    case "certificate": {
      const handInHref = demo ? "/hackathon/join/demo/hand-in" : `/hackathon/join/${data.token}/hand-in`;
      return step.handedIn ? (
        <Card
          title="รับเกียรติบัตร"
          action={
            <Link href={CERTIFICATE_PATH} className={bright} style={brightStyle}>
              รับเกียรติบัตร
            </Link>
          }
        >
          <p>ทีมเราส่งผลงานแล้ว ตอบแบบสอบถามสั้นๆ แล้วดาวน์โหลดเกียรติบัตรได้เลย</p>
        </Card>
      ) : (
        <Card
          title="ส่งผลงานเพื่อรับเกียรติบัตร"
          action={
            <Link href={handInHref} className={bright} style={brightStyle}>
              ส่งผลงาน
            </Link>
          }
        >
          <p>ทีมเรายังไม่ได้ส่งผลงาน ยังส่งได้เพื่อขึ้นแกลเลอรีและรับเกียรติบัตร ผลงานที่ส่งตอนนี้ไม่เข้ารอบตัดสิน</p>
        </Card>
      );
    }
    case "demo-day":
      return (
        <Card title={demoDayLine()} action={<DiscordAction data={data} label="ติดตามใน Discord" demo={demo} />}>
          <p>
            {ELEMENTAL.demoDay.time} น. · {ELEMENTAL.demoDay.whoTh}
          </p>
        </Card>
      );
  }
}

/** Where each tick jumps to. */
function checkHref(key: CheckKey, data: HomeData, demo?: boolean): string | null {
  switch (key) {
    case "account":
      return null;
    case "discord":
      return data.reg.discordJoined && data.links.discord ? data.links.discord : "#now";
    case "team":
      return "#team";
    case "name":
      return demo ? "#now" : `/hackathon/join/${data.token}/team`;
    case "consent":
      return "#consent";
    case "hand-in":
      return demo ? "/hackathon/join/demo/hand-in" : `/hackathon/join/${data.token}/hand-in`;
  }
}

/** Each step's own icon; a done step shows a tick instead. */
const CHECK_ICON: Record<CheckKey, LucideIcon> = {
  account: UserRound,
  discord: MessagesSquare,
  team: UsersRound,
  name: PenLine,
  consent: ClipboardCheck,
  "hand-in": Upload,
};

/** The progress chips: done ones quiet with a tick, the ones left in ink with their own icon, each a way to the step. */
function Checklist({ items, data, demo }: { items: ReturnType<typeof checklist>; data: HomeData; demo?: boolean }) {
  return (
    <ul aria-label="ความคืบหน้า" className="flex flex-wrap gap-2 text-sm">
      {items.map((item) => {
        const href = checkHref(item.key, data, demo);
        const Icon = item.done ? CircleCheck : CHECK_ICON[item.key];
        const chip = "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3";
        const look: CSSProperties = item.done
          ? { color: EL.inkSoft, backgroundColor: `${EL.ink}0a` }
          : { color: EL.ink, boxShadow: `inset 0 0 0 1px ${EL.ink}33`, fontWeight: 600 };
        const label = (
          <>
            <Icon aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={1.75} style={item.done ? { color: EL.flame } : undefined} />
            <span>{item.label}</span>
            <span className="sr-only">{item.done ? " เสร็จแล้ว" : " ยังไม่เสร็จ"}</span>
          </>
        );
        const external = href?.startsWith("http");
        return (
          <li key={item.key}>
            {href ? (
              <a
                href={href}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className={`${chip} transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2`}
                style={look}
              >
                {label}
              </a>
            ) : (
              <span className={chip} style={look}>
                {label}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

type StepCardProps = StepCardContent & { href: string };

/** A quiet card under the main one. The whole card is the link: one big target, its action said at the end. */
function StepCard({ href, ...content }: StepCardProps) {
  const frame = stepCardFrame(content.standout);
  return (
    <Link href={href} className={frame.className} style={frame.style}>
      <StepCardBody {...content} />
    </Link>
  );
}

/**
 * What comes after Discord: the team's seat on the island (the team's
 * whiteboard and the mentor booking card sit under the guidebook). Quiet cards
 * under the main one; the main card keeps the only bright button. Each shows
 * only once its page is live (its env flag).
 */
function NextSteps({ data, showIsland }: { data: HomeData; showIsland: boolean }) {
  const cards = [
    // [TH-REVIEW] the island card's body: the team's tree grows with the columns it has written on its board (2026-12-06).
    ...(showIsland && data.islandUrl
      ? [{ key: "island", icon: MapIcon, href: data.islandUrl, title: "แปลงของทีมบนเกาะ Elemental", body: "แปลงของทีมเราบนเกาะ ต้นไม้โตตามช่องบนบอร์ดที่ทีมเขียนแล้ว", link: "ไปที่เกาะ" }]
      : []),
  ];
  if (cards.length === 0) return null;
  return (
    <section aria-labelledby="next-title" className="space-y-3">
      <h2 id="next-title" className="text-sm font-semibold" style={{ color: EL.inkSoft }}>
        ขั้นต่อไป
      </h2>
      <ul className="space-y-3">
        {cards.map((c) => (
          <li key={c.key}>
            <StepCard icon={c.icon} href={c.href} title={c.title} body={c.body} link={c.link} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SmallLinks({ data, showIsland }: { data: HomeData; showIsland: boolean }) {
  const items: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/hackathon/elemental/lobby", label: "ห้องรอ", icon: DoorOpen },
    { href: "/hackathon/elemental/problems", label: "บอร์ดโจทย์", icon: Target },
    ...(data.shareHref ? [{ href: data.shareHref, label: "แชร์โปสเตอร์", icon: Share2 }] : []),
    ...(showIsland && data.islandUrl ? [{ href: data.islandUrl, label: "เกาะ Elemental", icon: MapIcon }] : []),
  ];
  return (
    <nav aria-label="ลิงก์ของงาน" className="flex flex-wrap gap-2 text-sm">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2"
          style={{ boxShadow: `inset 0 0 0 1px ${EL.ink}26` }}
        >
          <i.icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * The team's name is the headline (Big, 2026-12-02): drawn in its own style
 * on the lobby's dark ground, exactly as the room shows it. No board name
 * yet: the placeholder, dimmed, with the way to set one.
 */
function TeamHero({ data, teamName, named, editHref, demo }: { data: HomeData; teamName: string; named: boolean; editHref: string; demo?: boolean }) {
  const { token } = data;
  const size = { fontSize: "clamp(40px, 7vw, 80px)", lineHeight: 1.1 };
  return (
    <header className="space-y-4 rounded-2xl px-5 py-6 sm:px-8 sm:py-8" style={{ ...surfaceVars("ground"), backgroundColor: EL_GROUND.bg, color: EL_GROUND.text }}>
      <p className="text-sm" style={{ color: EL_GROUND.secondary }}>
        {ELEMENTAL.edition} Hackathon · ที่นั่ง #{ticketNumber(token)}
      </p>
      <h1 className="min-w-0">
        {named && data.nameStyle ? (
          <StyledTeamName name={teamName} style={data.nameStyle.style} className="block" sizeStyle={size} />
        ) : (
          <span className="block" style={{ ...size, fontFamily: EL_FONT.display, fontWeight: 300, color: named ? EL_GROUND.text : EL_GROUND.fine }}>
            {teamName}
          </span>
        )}
      </h1>
      {/* No name yet: say so, and the way to set one, right under the placeholder. */}
      {!named && data.nameStyle?.editable && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <p className="text-base" style={{ color: EL_GROUND.secondary }}>
            ยังไม่ได้ตั้งชื่อทีม ตั้งไว้ก่อนเปิดงาน ชื่อทีมจะขึ้นในห้องรอให้ทุกทีมเห็น
          </p>
          <Link
            href={editHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold"
            style={{ backgroundColor: EL.cream, color: EL.ink }}
          >
            ตั้งชื่อทีม
          </Link>
        </div>
      )}
      {(TEAM_ELEMENT_READY || demo) && <ElementChip token={token} initial={data.element} demo={demo} dark />}
    </header>
  );
}

export function HomeView({ data, now, discordOutcome, lobby, demo }: Props) {
  const { reg, token } = data;
  const phase = homePhase(now);
  const facts = homeFacts(data, now);
  const step = nextStep(phase, facts, now);
  const items = checklist(phase, facts);
  // Unnamed: the same placeholder the waiting room shows ("ทีมปริศนา" + a code), never a nickname.
  const named = Boolean(data.boardName);
  const teamName = data.boardName ?? (data.nameStyle ? placeholderName(data.nameStyle.key) : "ทีมปริศนา");
  const editHref = demo ? "/hackathon/join/demo/team?style=locked" : `/hackathon/join/${token}/team`;
  const lobbyHref = demo ? "/hackathon/elemental/lobby/demo?you=1" : "/hackathon/elemental/lobby";
  // The stored conflict, not the URL, decides (a revisit never shows an old success).
  const shown = shownDiscordOutcome(reg, discordOutcome);

  const { who, people } = whoAndPeople(reg);

  return (
    <HomeShell wide>
      <TeamHero data={data} teamName={teamName} named={named} editHref={editHref} demo={demo} />

      {/* Computer: the work on the left, the live waiting room on the right. Phone: one column, the room last. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
        <div className="min-w-0 space-y-8">
          <p className="text-3xl sm:text-4xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.15 }}>
            {phaseLineTh(phase, now)}
          </p>

          {/* Invited teams' Demo Day form (Angpao, 2026-12-09), above the next step: it has its own deadline. */}
          {data.demoDay && !demoDayOver(now) && <DemoDayCard state={data.demoDay.state} />}
          <NowCard step={step} data={data} now={now} demo={demo} />
          {shown && shown !== "joined" && (
            <div className="space-y-1">
              <DiscordOutcomeNote links={data.links} discordOutcome={shown} token={data.token} demo={demo} />
            </div>
          )}
          {reg.discordLinked && <LinkedDiscordLine token={token} username={reg.discordUsername ?? null} demo={demo} />}

          <Checklist items={items} data={data} demo={demo} />

          {/* The guidebook, made to stand out, then the orientation form (Angpao, 2026-12-04): for everyone, Discord or not. DRAFT copy. */}
          <div className="space-y-3">
            {/* The Demo Day form again, first in the list, where students look for forms (Angpao, 2026-12-09). */}
            {data.demoDay && !demoDayOver(now) && <StepCard icon={CalendarCheck} {...demoDayStepCard(data.demoDay.state, demo)} />}
            {/* The team's Discord room (Big, 2026-12-05): students asked why they can't see it. */}
            {data.reg.team && data.teamRoom && (
              <TeamRoomCard room={data.teamRoom} />
            )}
            {/* The team's element (Big, 2026-12-04): students asked how to pick one. DRAFT copy [TH-REVIEW]. */}
            {data.reg.team && (
              <StepCard
                standout
                icon={Shapes}
                href={demo ? "/hackathon/elemental/home/element/demo" : "/hackathon/elemental/home/element"}
                title={data.element ? `ธาตุของทีม: ธาตุ${elementTh(data.element)}` : "เลือกธาตุของทีม"}
                body={`ดูโจทย์ทั้ง 5 ธาตุ แล้วเลือกหรือเปลี่ยนธาตุของทีมได้ถึง ${teamElementLockTh()}`}
                link={data.element ? "ดูหรือเปลี่ยนธาตุ" : "เลือกธาตุ"}
              />
            )}
            {/* Staff notes on the team and their onsite estimate (Big, 2026-12-06; HAC-116). Read-only for the team. DRAFT copy [TH-REVIEW]. */}
            {!demo && data.reg.team && (
              <StepCard
                icon={MessageSquareText}
                href={teamNotesHref(data.reg.team.id)}
                title={TEAM_NOTES_COPY.homeCardTitle}
                body={TEAM_NOTES_COPY.homeCardBody}
                link={TEAM_NOTES_COPY.homeCardLink}
              />
            )}
            <StepCard
              standout
              icon={BookOpen}
              href={demo ? `${GUIDEBOOK_PATH}/demo` : GUIDEBOOK_PATH}
              title="คู่มือ Elemental Hackathon"
              body="โจทย์ 5 ธาตุ รางวัล ตารางงาน เกณฑ์ตัดสิน และจะขอความช่วยเหลือยังไง"
              link="เปิดคู่มือ"
            />
            <TeamBoardCard
              href={data.teamBoardUrl}
              discordConnected={facts.discordConnected}
              otherAccount={Boolean(data.teamBoardOtherAccount)}
              discordAction={<DiscordAction data={data} label={facts.discordConnected ? "เข้า Discord" : "ไปตั้งค่า Discord"} demo={demo} />}
            />
            {/* Booking a mentor, straight under the board (Angpao, 2026-12-05). Booking needs the Discord account, so it waits for that; shows once the mentors page is live (its env flag). */}
            {facts.discordConnected && data.mentorsUrl && (
              <StepCard icon={MessageCircle} href={data.mentorsUrl} title="คุยกับพี่เจ้าของโจทย์หรือพี่ mentor" body="จองเวลาให้ทั้งทีมเข้าคุยพร้อมกัน" link="จองเวลาคุย" />
            )}
            <StepCard
              icon={ClipboardList}
              href={demo ? `${ORIENTATION_PATH}/demo` : ORIENTATION_PATH}
              title="ฟอร์มหลัง orientation"
              body="11 ข้อ ไม่ถึง 2 นาที ตอบแล้วกลับมาแก้ได้"
              link="ตอบฟอร์ม"
            />
          </div>

          {/* The questionnaire and the parent's OK, right under the main card: the step most students still owe. */}
          {data.beforeStart && (
            <div id="consent" className="scroll-mt-6">
              <BeforeStart token={token} data={data.beforeStart} handIn={handInShown(phase)} quiet demo={demo} />
            </div>
          )}

          {facts.discordConnected && <NextSteps data={data} showIsland={step.kind !== "island"} />}

          {data.nameStyle && (
            <TeamNamePreview token={token} data={data.nameStyle} shareHref={data.shareHref} editHref={editHref} lobbyHref={lobbyHref} demo={demo} />
          )}

          <section id="team" aria-labelledby="team-title" className="scroll-mt-6 space-y-4 border-t pt-8" style={{ borderColor: "rgba(29,33,31,0.12)" }}>
            <h2 id="team-title" className="text-lg font-semibold">
              ทีม
            </h2>
            <Team token={token} reg={reg} qrSrc={null} links={data.links} demo={demo} teamChangeOpen={facts.teamChangeOpen} />
            <BuddySection reg={reg} />
          </section>
        </div>

        <aside className="min-w-0 space-y-8 lg:self-start">
          {lobby && <LobbyPanel initial={lobby} href={lobbyHref} simulate={demo} />}
          <div className="flex justify-center">
            <Ticket who={who} people={people} place={placeFor(token, reg.teamPosition)} number={ticketNumber(token)} />
          </div>
          {/* With Discord connected the island is a next-step card, so it isn't repeated here. */}
          <SmallLinks data={data} showIsland={step.kind !== "island" && !facts.discordConnected} />
        </aside>
      </div>

      <HomeFooter line={data.links.line} />
    </HomeShell>
  );
}

/** Which Discord the sign-up is linked to, and the way out when it isn't theirs (a friend's Discord left signed in). DRAFT copy. */
function LinkedDiscordLine({ token, username, demo }: { token: string; username: string | null; demo?: boolean }) {
  return (
    <p className="text-sm" style={{ color: EL.inkSoft }}>
      {username ? (
        <>
          Discord ที่เชื่อมไว้: <span className="font-semibold">{username}</span>
          {" · "}
        </>
      ) : null}
      <Link href={demo ? "#" : elementalNotMinePath(token)} className={textLink}>
        {NOT_MINE_LINK_TH}
      </Link>
    </p>
  );
}

export function HomeFooter({ line }: { line?: string | null }) {
  return (
    <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-6 text-sm" style={{ borderColor: "rgba(29,33,31,0.12)", color: EL.inkSoft }}>
      {line && (
        <a href={line} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 ${textLink}`}>
          <UsersRound aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
          กลุ่ม LINE
        </a>
      )}
      <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1.5 ${textLink}`}>
        <MessageCircle aria-hidden="true" className="h-4 w-4" strokeWidth={1.75} />
        ติดปัญหา ทักไลน์ {SHIFT_PAYMENT.lineId}
      </a>
    </footer>
  );
}

/** wide: the signed-in home, two columns on a computer. */
export function HomeShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className="min-h-[100dvh] px-4 py-10 sm:px-8 sm:py-14" style={{ backgroundColor: EL.cream, color: EL.ink }}>
      <div className={`mx-auto space-y-8 ${wide ? "max-w-6xl" : "max-w-xl"}`}>{children}</div>
    </main>
  );
}
