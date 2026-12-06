import Link from "next/link";
import type { ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL, teamChangeDeadlineTh, teamElementLockTh, thaiDateLine } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import type { ElementKey } from "@/lib/elemental/core/elements";
import { shownDiscordOutcome, type ElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { handInStarted } from "@/lib/hackathon/elemental/research";
import { teamChangeOpen } from "@/lib/hackathon/elemental/team-change";
import { teamLabel } from "@/lib/hackathon/elemental/team-name";
import type { PublicRegistration } from "@/lib/supabase/hackathon-event-registrations";

import { BuddyPass, IouSlip } from "./BuddyPass";
import { CONNECT_DISCORD_LABEL, ConnectDiscord } from "./ConnectDiscord";
import { DiscordNotMine } from "./DiscordNotMine";
import { AccountStep, DiscordOutcomeNote, GoHome } from "./PaidAccount";
import { PaidElsewhere } from "./PaidElsewhere";
import { ParentHandoff, TrackParentOpened } from "./ParentHandoff";
import { PayWithSlip } from "./PayWithSlip";
import { RememberMyPage } from "./RememberMyPage";
import { SAVE_THE_DATE_CONNECT, SaveTheDate } from "./SaveTheDate";
import { placeFor, ticketNumber } from "./places";
import { TeamElementPicker } from "./TeamElementPicker";
import { TeamInvite } from "./TeamInvite";
import { TeamJoin } from "./TeamJoin";
import { TeamOffer, type TeamOfferTarget } from "./TeamOffer";
import { Ticket } from "./Ticket";
import { TrackStep } from "./TrackStep";
import { ParentIntro, UnpaidLayout } from "./UnpaidPay";

/**
 * One person's own page after signing up: pay, wait for a check, or the
 * seat. Shared by /hackathon/join/[token] and the dev demo.
 */

export type PayViewProps = Props;

type Props = {
  token: string;
  reg: Pick<PublicRegistration, "status" | "teamName" | "memberCount" | "amountBaht" | "memberNicknames" | "team" | "isTeamStarter" | "teamPosition" | "hasAccount" | "discordLinked" | "discordJoined" | "contactEmailMasked"> &
    Partial<Pick<PublicRegistration, "buddyPass" | "buddyOf" | "onBuddyPass" | "discordConflict" | "teamMembers">>;
  qrSrc: string | null;
  /**
   * The event's group links. A paid page with an account gets the Discord
   * invite only when its signed-in owner is looking (community-links.ts,
   * payPageDiscordInvite); the page passes null otherwise.
   */
  links: { line: string | null; discord: string | null };
  /** The find-a-team OpenChat, set only on an unpaid page that still needs teammates. */
  teamUpUrl?: string | null;
  /** How the last Discord sign-in from this page went (?discord=…). */
  discordOutcome?: ElementalDiscordOutcome | null;
  /** The share page, set only on a paid page while sharing is open. */
  shareHref?: string | null;
  /** Whether team changes are still open. Left out, it follows the clock (ELEMENTAL.teamChangeClosesAt). */
  teamChangeOpen?: boolean;
  /** Came from a friend's team link (?join=<code>): the team it points at, shown at the top to join or move to. */
  joinOffer?: { code: string; target: TeamOfferTarget } | null;
  /** Opened from the link a student sends a parent (?for=parent): an unpaid page shows only whose it is and the payment. */
  forParent?: boolean;
  /** Unpaid, and the same email has paid on another sign-up: this page is a second copy, so the QR waits behind a question. */
  paidElsewhere?: boolean;
  /**
   * A paid page in a team: the team's element (null: none picked yet) and
   * whether the team can still change it. Left out, the picker is hidden
   * (e.g. the element can't be read before its migration). It shows once the
   * sign-up has an account, next to the way to the home, until the home's
   * own element chip is wired (lib/hackathon/elemental/team-element.ts).
   */
  teamElement?: { element: ElementKey | null; locked: boolean } | null;
  /**
   * Opened from "ไม่ใช่ Discord ของคุณ?" (?fix=discord) on a paid page with an
   * account: the panel that undoes the Discord replaces the way to the home.
   * canUnlink: signed in here with the sign-up's own email, holding a live
   * proof from the email code (discord-unlink-proof.ts).
   */
  discordFix?: { discordUsername: string | null; canUnlink: boolean } | null;
  /** Before the opening night: the paid page shows the save-the-date card. Left out, it follows the clock (facts.ts). */
  beforeKickoff?: boolean;
  demo?: boolean;
};

function Title({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-5xl sm:text-6xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.05 }}>
      {children}
    </h1>
  );
}

const primary = "inline-flex items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold";
const filled = { backgroundColor: EL.flame, color: EL.flameWhite };
const outline = { boxShadow: `inset 0 0 0 1px ${EL.ink}` };

function LineButton({ label, style }: { label: string; style: typeof filled | typeof outline }) {
  return (
    <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className={primary} style={style}>
      {label}
    </a>
  );
}

export function whoAndPeople(reg: Props["reg"]): { who: string; people: string } {
  const who = reg.team ? reg.memberNicknames.join(", ") : (reg.teamName ?? reg.memberNicknames.join(", "));
  if (reg.team) return { who, people: teamLabel(reg.team.name) };
  if (reg.buddyOf) return { who, people: `บัตรเพื่อนจาก ${reg.buddyOf.name}` };
  return { who, people: reg.memberCount > 1 ? `${reg.memberCount} คน` : "มาคนเดียว" };
}

/** The buddy pass (for a ฿199 solo payer) or joke receipt (for a friend on a pass). */
export function BuddySection({ reg }: { reg: Props["reg"] }) {
  return (
    <>
      {reg.buddyPass && <BuddyPass pass={reg.buddyPass} />}
      {reg.buddyOf && <IouSlip debt={`คุณติด ${reg.buddyOf.name}`} owe={reg.buddyOf.owe} />}
    </>
  );
}

/**
 * The team card. In a team: the roster, the invite link and team code, a way
 * to leave, and for the person who started it, a way to rename it. Without a
 * team: join one with its code, or start one. Joining, starting and leaving
 * close at ELEMENTAL.teamChangeClosesAt.
 *
 * The lines about money follow amountAfterTeamChange
 * (lib/hackathon/elemental/team-change.ts): only a sign-up that hasn't paid
 * changes price, and a buddy pass price never does. The slip checker wants
 * the exact amount, so a person who has already transferred is told to send
 * the slip before the price changes under it.
 */
const closedNoteFor = (until: string) => `ปิดการเปลี่ยนทีมแล้วเมื่อ ${until}`;
const priceFollowsTeam = (reg: Props["reg"]) => reg.status === "pending" && !reg.onBuddyPass && !reg.buddyOf;

/** What joining a team does to a sign-up that has none: its price, its slip, its buddy pass. */
export function joinNotes(reg: Props["reg"]): string[] {
  const priceFollows = priceFollowsTeam(reg);
  const notes = !priceFollows
    ? [reg.status === "pending" ? "ค่าสมัครของหน้านี้ไม่เปลี่ยน" : "ค่าสมัครที่จ่ายแล้วไม่เปลี่ยน ไม่มีคืนเงินและไม่ต้องจ่ายเพิ่ม"]
    : reg.memberCount === 1
      ? [
          `เข้าทีมแล้ว ค่าสมัครเป็น ฿${ELEMENTAL.groupPriceBaht} เท่ากับเพื่อนในทีม`,
          `ถ้าโอน ฿${ELEMENTAL.priceBaht} ไปแล้ว ส่งสลิปก่อน แล้วค่อยเข้าทีม`,
        ]
      : [`ค่าสมัครยังเป็นคนละ ฿${ELEMENTAL.groupPriceBaht}`];
  // The pass follows the ฿199 (lib/hackathon/elemental/buddy-pass.ts).
  if (reg.buddyPass && priceFollows) {
    notes.push(`บัตรเพื่อนมากับราคา ฿${ELEMENTAL.priceBaht} เข้าทีมก่อนจ่ายจะไม่มีบัตรเพื่อน`);
  } else if (reg.buddyPass?.state === "locked" || reg.buddyPass?.state === "available") {
    notes.push("บัตรเพื่อนยังใช้ได้หลังเข้าทีม เพื่อนที่ใช้บัตรจะได้เข้าทีมเดียวกัน ถ้าทีมยังมีที่ว่าง");
  }
  return notes;
}

/** What moving from one team to another does: in a team before and after, so the price stays. */
function switchNotes(reg: Props["reg"]): string[] {
  const notes = [
    priceFollowsTeam(reg)
      ? `ค่าสมัครยังเป็น ฿${ELEMENTAL.groupPriceBaht * reg.memberCount} เท่าเดิม`
      : reg.status === "pending"
        ? "ค่าสมัครของหน้านี้ไม่เปลี่ยน"
        : "ค่าสมัครที่จ่ายแล้วไม่เปลี่ยน ไม่มีคืนเงินและไม่ต้องจ่ายเพิ่ม",
  ];
  if (reg.isTeamStarter) notes.push("ทีมเดิมยังอยู่ เพื่อนในทีมเดิมได้สิทธิ์เปลี่ยนชื่อทีมต่อ");
  if (reg.buddyPass?.state === "locked" || reg.buddyPass?.state === "available") {
    notes.push("บัตรเพื่อนยังใช้ได้ เพื่อนที่ใช้บัตรจะได้เข้าทีมใหม่นี้ ถ้ายังมีที่ว่าง");
  }
  return notes;
}

/** Whether ?join= points at a team this sign-up can join or move to right now, so the card at the top is the way in. */
function offerActionable({ reg, joinOffer, teamChangeOpen: openProp }: Props): boolean {
  const target = joinOffer?.target;
  if (!target || !(openProp ?? teamChangeOpen())) return false;
  return reg.team?.id !== target.id && target.spotsLeft >= reg.memberCount;
}

/** linkAbove: the paid page's invite already has the link buttons, so the team card leaves them out. */
export function Team(props: Props & { linkAbove?: boolean }) {
  const { token, reg, demo, teamChangeOpen: openProp } = props;
  const open = openProp ?? teamChangeOpen();
  const until = teamChangeDeadlineTh();
  const closedNote = closedNoteFor(until);
  const priceFollows = priceFollowsTeam(reg);
  const alone = reg.memberCount === 1;
  if (!reg.team) {
    if (!open) {
      return (
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {closedNote}
        </p>
      );
    }
    // The card at the top already offers the friend's team.
    if (offerActionable(props)) return null;
    return <TeamJoin token={token} notes={joinNotes(reg)} until={until} demo={demo} />;
  }
  const leaveNotes = leaveNotesFor(reg, priceFollows && alone);
  return (
    <TeamInvite
      team={reg.team}
      renameToken={reg.isTeamStarter ? token : undefined}
      leave={open ? { token, notes: leaveNotes, until } : undefined}
      remove={open && reg.isTeamStarter && reg.teamMembers ? { token, members: reg.teamMembers } : undefined}
      report={reg.status !== "cancelled" ? { token } : undefined}
      closedNote={closedNote}
      linkAbove={props.linkAbove}
      demo={demo}
    />
  );
}

/** What leaving the team does to this sign-up, asked before it happens. */
function leaveNotesFor(reg: Props["reg"], priceGoesSolo: boolean): string[] {
  if (priceGoesSolo) {
    return [
      `ออกแล้ว ค่าสมัครกลับเป็น ฿${ELEMENTAL.priceBaht} ราคามาคนเดียว`,
      `ถ้าโอน ฿${ELEMENTAL.groupPriceBaht} ไปแล้ว ส่งสลิปก่อน แล้วค่อยออกจากทีม`,
    ];
  }
  // 2026-11-29: a student saw their name twice in the team and left from the paid copy.
  if (reg.status === "paid") return ["หน้านี้จ่ายแล้ว ถ้าเห็นชื่อตัวเองซ้ำในทีม ให้ออกจากอีกหน้าที่ยังไม่จ่ายแทน"];
  return [];
}

/**
 * The find-a-team LINE OpenChat, for someone who signed up without enough
 * teammates (Big, 2026-11-26). It sits under the payment, so paying stays the
 * main step.
 */
function TeamUp({ url }: { url: string }) {
  return (
    <section className="space-y-3 rounded-2xl border p-5 sm:p-6" style={{ borderColor: "rgba(29,33,31,0.18)" }}>
      <p className="text-lg">หาเพื่อนร่วมทีม</p>
      <p className="text-sm" style={{ color: EL.inkSoft }}>
        เข้าโอเพนแชท {ELEMENTAL.edition} Hackathon หาเพื่อนร่วมทีม จากโรงเรียนเดียวกันหรือต่างโรงเรียนก็ได้ ทีมละ{" "}
        {ELEMENTAL.teamMin}–{ELEMENTAL.maxGroupSize} คน
      </p>
      <a href={url} target="_blank" rel="noopener noreferrer" className={`${primary} w-full`} style={outline}>
        เข้าโอเพนแชทหาทีม
      </a>
    </section>
  );
}

/**
 * Before kickoff, under the account step: when the event opens (Big,
 * 2026-12-01), and connecting Discord when the account has none yet. With no
 * account at all, the account step above already is the Discord button.
 */
function PaidSaveTheDate({ token, reg, demo, discordFix }: Props) {
  // The "not my Discord" panel has its own connect button.
  const connect = reg.hasAccount && !reg.discordLinked && !discordFix;
  return (
    <SaveTheDate
      action={
        connect ? <ConnectDiscord token={token} className={`${primary} w-full`} style={outline} label={CONNECT_DISCORD_LABEL} demo={demo} /> : undefined
      }
    >
      {connect && <p>{SAVE_THE_DATE_CONNECT}</p>}
    </SaveTheDate>
  );
}

/**
 * The seat. Until the sign-up has an account (Big, 2026-11-30: required
 * after paying), the account step is the one thing on the page. Once linked,
 * the page keeps only the seat and the way to the hackathon home
 * (/hackathon/elemental/home), where the team, Discord, the invite, sharing
 * and #451's questionnaire live. On a wide screen the ticket holds the left
 * column.
 */
function PaidSection(props: Props) {
  const { reg, demo } = props;
  const { who, people } = whoAndPeople(reg);
  const beforeKickoff = props.beforeKickoff ?? !handInStarted();
  return (
    <section className="mt-6 grid gap-6 lg:mt-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-16 lg:gap-y-8">
      {!demo && <TrackStep step="paid" />}
      <div className="lg:col-span-2">
        <Title>ได้ที่นั่งแล้ว</Title>
      </div>
      <div className="lg:col-start-2 lg:row-start-2">
        {reg.hasAccount && props.discordFix ? (
          <DiscordNotMine
            token={props.token}
            discordLinked={reg.discordLinked}
            discordUsername={props.discordFix.discordUsername}
            canUnlink={props.discordFix.canUnlink}
            maskedEmail={reg.contactEmailMasked}
            demo={demo}
          />
        ) : reg.hasAccount ? (
          <div className="space-y-2">
            <GoHome demo={demo} />
            {/* "joined" and "not_member" went straight to the home; any other answer from Discord shows here. */}
            {/* A stored island conflict shows on every visit, whatever the URL says. */}
            <DiscordOutcomeNote links={props.links} discordOutcome={shownDiscordOutcome(reg, props.discordOutcome)} token={props.token} demo={demo} />
          </div>
        ) : (
          <AccountStep {...props} />
        )}
        {beforeKickoff && (
          <div className="mt-6">
            <PaidSaveTheDate {...props} />
          </div>
        )}
      </div>
      <div className="lg:sticky lg:top-8 lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:self-start">
        <Ticket
          who={who}
          people={people}
          place={placeFor(props.token, reg.teamPosition)}
          number={ticketNumber(props.token)}
        />
      </div>
      <div className="space-y-6 lg:col-start-2 lg:row-start-3">
        {reg.hasAccount && props.teamElement && reg.team && (
          <TeamElementPicker
            token={props.token}
            element={props.teamElement.element}
            locked={props.teamElement.locked}
            until={teamElementLockTh()}
            demo={demo}
          />
        )}
        {!reg.hasAccount && (
          // DRAFT copy
          <p className="text-sm" style={{ color: EL.inkSoft }}>
            ทีม โจทย์ และ Discord ของงาน อยู่ที่หน้าหลักหลังเปิดบัญชีเสร็จ
          </p>
        )}
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          มีคำถามทักไลน์ {SHIFT_PAYMENT.lineId} ·{" "}
          <Link href="/hackathon/elemental" className="underline underline-offset-4">
            กลับหน้า {ELEMENTAL.edition} Hackathon
          </Link>
        </p>
      </div>
    </section>
  );
}

function ReviewSection(props: Props) {
  return (
    <section className="mt-6 space-y-4">
      <Title>ได้รับสลิปแล้ว</Title>
      <p className="text-lg">
        ระบบตรวจสลิปอัตโนมัติไม่ได้ในตอนนี้ ทีมงานจะตรวจให้เองภายใน 24 ชั่วโมง แล้วหน้านี้จะเปลี่ยนเป็นยืนยันที่นั่ง
      </p>
      <p style={{ color: EL.inkSoft }}>ลิงก์กลุ่ม LINE และ Discord ของงานขึ้นที่หน้านี้เมื่อสลิปผ่าน</p>
      <LineButton label={`มีคำถาม ทักไลน์ ${SHIFT_PAYMENT.lineId}`} style={outline} />
      <Team {...props} />
      <BuddySection reg={props.reg} />
    </section>
  );
}

function CancelledSection() {
  return (
    <section className="mt-6 space-y-4">
      <Title>การสมัครนี้ถูกยกเลิก</Title>
      <p className="text-lg">ถ้าคิดว่าผิดพลาด ทักทีมงานได้เลย</p>
      <LineButton label={`ทักไลน์ ${SHIFT_PAYMENT.lineId}`} style={filled} />
    </section>
  );
}

/** Unpaid: the payment, a way to hand it to a parent, and the team. Laid out by UnpaidLayout (UnpaidPay.tsx). */
function PendingSection(props: Props) {
  const { token, reg, qrSrc, demo, teamUpUrl, forParent, paidElsewhere } = props;
  const slip = <PayWithSlip token={token} amountBaht={reg.amountBaht} qrSrc={qrSrc} demo={demo} forParent={forParent} />;
  const pay = paidElsewhere ? <PaidElsewhere>{slip}</PaidElsewhere> : slip;
  if (forParent) {
    return (
      <>
        {!demo && <TrackStep step="pay" />}
        {!demo && <TrackParentOpened />}
        <UnpaidLayout intro={<ParentIntro who={reg.memberNicknames.join(", ")} />} pay={pay} />
      </>
    );
  }
  return (
    <>
      {!demo && <TrackStep step="pay" />}
      <UnpaidLayout
        intro={
          <>
            <Title>อีกขั้นเดียว</Title>
            <p className="mt-3 text-pretty text-lg" style={{ color: EL.inkSoft }}>
              โอนแล้วส่งสลิป ที่นั่งยืนยันทันทีที่สลิปผ่าน
            </p>
          </>
        }
        // A second copy of a paid sign-up: no "send it to a parent to pay" either.
        handoff={paidElsewhere ? undefined : <ParentHandoff token={token} amountBaht={reg.amountBaht} demo={demo} />}
        pay={
          <>
            {reg.buddyOf && (
              <div className="mb-4">
                <IouSlip debt={`คุณติด ${reg.buddyOf.name}`} owe={reg.buddyOf.owe} />
              </div>
            )}
            {pay}
          </>
        }
        rest={
          <div className="space-y-10">
            {reg.buddyPass && <BuddyPass pass={reg.buddyPass} />}
            <div className="space-y-4">
              <Team {...props} />
              {teamUpUrl && <TeamUp url={teamUpUrl} />}
            </div>
          </div>
        }
      />
    </>
  );
}

function StatusSection(props: Props) {
  switch (props.reg.status) {
    case "paid":
      return <PaidSection {...props} />;
    case "review":
      return <ReviewSection {...props} />;
    case "cancelled":
      return <CancelledSection />;
    default:
      return <PendingSection {...props} />;
  }
}

export function PayView(props: Props) {
  return (
    <main className="min-h-[100dvh] px-5 py-10 sm:px-8 sm:py-16" style={{ backgroundColor: EL.cream, color: EL.ink }}>
      {/* Two columns on a wide screen: the paid page (PaidSection) and the unpaid page (UnpaidPay.tsx), where a friend's team card is as wide as the left column. Review and cancelled keep one. */}
      <div className={`mx-auto max-w-xl ${props.reg.status === "paid" ? "lg:max-w-6xl" : props.reg.status === "pending" ? "lg:max-w-[68rem] lg:[&>#team-offer]:max-w-[calc(100%-38rem)]" : ""}`}>
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {ELEMENTAL.edition} Hackathon · {thaiDateLine()} · {ELEMENTAL.venueTh}
        </p>
        {props.joinOffer && (
          <TeamOffer
            token={props.token}
            code={props.joinOffer.code}
            target={props.joinOffer.target}
            current={props.reg.team ? { id: props.reg.team.id, name: props.reg.team.name } : null}
            memberCount={props.reg.memberCount}
            notes={props.reg.team ? switchNotes(props.reg) : joinNotes(props.reg)}
            open={props.teamChangeOpen ?? teamChangeOpen()}
            closedNote={closedNoteFor(teamChangeDeadlineTh())}
            demo={props.demo}
          />
        )}
        <StatusSection {...props} />
        {!props.demo && <RememberMyPage token={props.token} />}
      </div>
    </main>
  );
}
