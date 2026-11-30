import Link from "next/link";
import type { ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { ElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";

import { ConnectDiscord } from "./ConnectDiscord";
import { EmailCodeStep } from "./EmailCodeStep";

/**
 * The paid page's account step and, once linked, its hackathon home
 * (Big, 2026-11-30: an account is required after paying, Discord one-tap
 * first, a 6-digit email code as the backup, "no friction anywhere").
 *
 * "Has an account" is user_id (Discord or the email code). "Discord linked"
 * is discord_user_id, and "in the server" is discord_joined_at.
 */

type AccountReg = { hasAccount: boolean; discordLinked: boolean; discordJoined: boolean; contactEmailMasked: string | null };

type Common = {
  token: string;
  reg: AccountReg;
  links: { line: string | null; discord: string | null };
  discordOutcome?: ElementalDiscordOutcome | null;
  demo?: boolean;
};

const button = "inline-flex items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold";
const filled = { backgroundColor: EL.flame, color: EL.flameWhite };
const outline = { boxShadow: `inset 0 0 0 1px ${EL.ink}` };

const DISCORD_FAILED = "เชื่อม Discord ไม่สำเร็จ ลองอีกครั้ง หรือทักไลน์ทีมงาน";

export const DISCORD_OUTCOME_COPY: Partial<Record<ElementalDiscordOutcome, string>> = {
  not_member: "เชื่อมบัญชีแล้ว แต่ยังพาเข้ากลุ่มให้ไม่ได้ เข้าด้วยลิงก์เชิญด้านล่างแทนได้เลย",
  taken: "หน้านี้เชื่อมกับ Discord อีกบัญชีไปแล้ว ถ้าไม่ใช่เรา ทักไลน์ทีมงาน",
  not_paid: "ปุ่มนี้ใช้ได้หลังสลิปผ่านแล้ว",
  no_discord: DISCORD_FAILED,
  auth: DISCORD_FAILED,
  error: DISCORD_FAILED,
};

/** The outcome line and, only when Discord didn't add them, the plain invite link. */
function DiscordOutcomeNote({ links, discordOutcome }: Pick<Common, "links" | "discordOutcome">) {
  const message = discordOutcome ? DISCORD_OUTCOME_COPY[discordOutcome] : undefined;
  if (!message) return null;
  return (
    <>
      <p className="text-sm" style={{ color: EL.flame }} role="status">
        {message}
      </p>
      {links.discord && (
        <a href={links.discord} target="_blank" rel="noopener noreferrer" className="block text-center text-sm underline underline-offset-4" style={{ color: EL.inkSoft }}>
          หรือเข้าด้วยลิงก์เชิญ
        </a>
      )}
    </>
  );
}

/**
 * Paid, no account yet: the one thing to do. Connect Discord is the main
 * button (it makes the account and adds them to the server with the event
 * role); the email code is the quiet backup for students without Discord.
 */
export function AccountStep({ token, reg, links, discordOutcome, demo }: Common) {
  return (
    <section
      id="account-step"
      aria-labelledby="account-step-title"
      className="space-y-4 rounded-2xl p-5 sm:p-6"
      style={{ boxShadow: `inset 0 0 0 2px ${EL.flame}` }}
    >
      <div className="space-y-1">
        <p className="text-sm font-semibold" style={{ color: EL.flame }}>
          ขั้นสุดท้าย
        </p>
        <h2 id="account-step-title" className="text-3xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
          เปิดบัญชีเข้างาน
        </h2>
        <p className="text-pretty" style={{ color: EL.inkSoft }}>
          กดปุ่มเดียว ได้บัญชี PassionSeed และเข้ากลุ่ม Discord ของงานพร้อมกัน ห้องรอ โจทย์ และทีม อยู่ในบัญชีนี้
        </p>
      </div>
      <div className="space-y-2">
        <ConnectDiscord token={token} className={`${button} w-full`} style={filled} label="เข้าด้วย Discord" demo={demo} />
        <DiscordOutcomeNote links={links} discordOutcome={discordOutcome} />
      </div>
      {reg.contactEmailMasked && <EmailCodeStep token={token} maskedEmail={reg.contactEmailMasked} demo={demo} />}
    </section>
  );
}

function Row({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
      <div className="min-w-0">
        <p className="text-base font-semibold">{title}</p>
        {note && (
          <p className="text-sm" style={{ color: EL.inkSoft }}>
            {note}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </li>
  );
}

const small = "inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-semibold";

function Go({ href, external, label = "เปิด" }: { href: string; external?: boolean; label?: string }) {
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={small} style={outline}>
      {label}
    </a>
  ) : (
    <Link href={href} className={small} style={outline}>
      {label}
    </Link>
  );
}

/** Discord's row: open it, or connect it (an email-linked student, or one Discord didn't add yet). */
function DiscordRow({ token, reg, links, discordOutcome, demo }: Common) {
  if (reg.discordJoined) {
    return <Row title="Discord ของงาน" note="ประกาศ ทีม และงานทั้งหมด">{links.discord && <Go href={links.discord} external />}</Row>;
  }
  return (
    <li className="space-y-2 px-4 py-3.5 sm:px-5">
      <div>
        <p className="text-base font-semibold">Discord ของงาน</p>
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          ประกาศ ทีม และงานทั้งหมดอยู่ที่นี่ กดแล้วระบบพาเข้ากลุ่มให้เลย
        </p>
      </div>
      <ConnectDiscord
        token={token}
        className={`${small} w-full`}
        style={filled}
        label={reg.discordLinked ? "เข้ากลุ่ม Discord อีกครั้ง" : "เชื่อม Discord"}
        // Add Discord to the email account, unless that just failed (?discord=auth).
        link={!reg.discordLinked && discordOutcome !== "auth"}
        demo={demo}
      />
      <DiscordOutcomeNote links={links} discordOutcome={discordOutcome} />
    </li>
  );
}

/** Paid and linked: where everything for the hackathon is. */
export function HackathonHome(props: Common & { shareHref?: string | null }) {
  const { links, shareHref } = props;
  return (
    <section aria-labelledby="hackathon-home" className="space-y-3">
      <h2 id="hackathon-home" className="text-lg">
        หน้าหลักของงาน
      </h2>
      <ul className="divide-y overflow-hidden rounded-2xl" style={{ boxShadow: `inset 0 0 0 1px rgba(29,33,31,0.18)`, borderColor: "rgba(29,33,31,0.12)" }}>
        <Row title="ห้องรอ" note="ทีมที่สมัครแล้ว รอเปิดงานด้วยกัน">
          <Go href="/hackathon/elemental/lobby" />
        </Row>
        <DiscordRow {...props} />
        <Row title="บอร์ดโจทย์" note="โจทย์ทั้ง 5 ธาตุ และคลิปจากเจ้าของโจทย์">
          <Go href="/hackathon/elemental/problems" />
        </Row>
        {shareHref && (
          <Row title="แชร์โปสเตอร์" note="ปลดล็อกสีและฟอนต์ให้ชื่อทีม">
            <Go href={shareHref} />
          </Row>
        )}
        {links.line && (
          <Row title="กลุ่ม LINE">
            <Go href={links.line} external />
          </Row>
        )}
        <li className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5" aria-disabled="true" style={{ color: EL.inkSoft }}>
          <p className="text-base font-semibold">เกาะ Elemental (เร็วๆ นี้)</p>
          <span className={small} style={{ boxShadow: `inset 0 0 0 1px rgba(29,33,31,0.25)` }}>
            ยังไม่เปิด
          </span>
        </li>
      </ul>
    </section>
  );
}
