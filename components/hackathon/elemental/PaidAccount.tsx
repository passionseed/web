import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { ElementalDiscordOutcome, ElementalDiscordReturn } from "@/lib/hackathon/elemental/discordLink";

import { CONNECT_DISCORD_LABEL, ConnectDiscord, OWNER_SESSION_COPY } from "./ConnectDiscord";
import { EmailCodeStep, HOME_PATH } from "./EmailCodeStep";

/**
 * The paid page's account step, and once linked the way to the hackathon
 * home (Big, 2026-11-30: an account is required after paying, Discord
 * one-tap first, a 6-digit email code as the backup, "no friction anywhere";
 * the home is its own signed-in page, /hackathon/elemental/home).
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

// DRAFT copy: every Thai string in this file.
export const USE_THIS_DISCORD_LABEL = "ใช้ Discord นี้กับการสมัครนี้";
const DISCORD_FAILED = "เชื่อม Discord ไม่สำเร็จ ลองอีกครั้ง หรือทักไลน์ทีมงาน";

export const DISCORD_OUTCOME_COPY: Partial<Record<ElementalDiscordOutcome, string>> = {
  not_member: "เชื่อมบัญชีแล้ว แต่พาเข้า Discord ของงานให้ไม่ได้ เข้าด้วยลิงก์เชิญด้านล่างแทนได้เลย",
  server_limit:
    "Discord ของคุณอยู่ครบ 100 เซิร์ฟเวอร์แล้ว จึงเข้าเซิร์ฟเวอร์ใหม่ไม่ได้ ออกจากเซิร์ฟเวอร์ที่ไม่ใช้แล้วสักอัน แล้วกดเชื่อม Discord อีกครั้ง",
  taken: "การสมัครนี้เชื่อมกับ Discord อีกบัญชีไปแล้ว ถ้าไม่ใช่บัญชีของเรา ทักไลน์ทีมงาน",
  owner_session: OWNER_SESSION_COPY,
  // One Discord account on two paid sign-ups: never shown as success; staff were pinged.
  conflict: "บัญชี Discord นี้เชื่อมกับใบสมัครอื่นไปแล้ว ทักทีมงานในห้องช่วยเหลือบน Discord ของงาน",
  not_paid: "ปุ่มนี้ใช้ได้หลังสลิปผ่านแล้ว",
  no_discord: DISCORD_FAILED,
  // Usually a shared device still signed in to someone else's Discord.
  identity_taken:
    "Discord นี้เคยใช้เข้า PassionSeed เป็นอีกบัญชี ถ้าเป็น Discord ของเราเอง กดปุ่มข้างล่างเพื่อใช้กับการสมัครนี้ ถ้าเป็นของคนอื่นที่ล็อกอินค้างในเครื่องนี้ ออกจากระบบที่ discord.com ก่อน แล้วกดอีกครั้ง",
  email:
    "บัญชี Discord นี้ยังไม่ได้ยืนยันอีเมล เปิด Discord > ตั้งค่าผู้ใช้ > บัญชีของฉัน เพิ่มอีเมลและยืนยันให้เรียบร้อย แล้วกลับมาเชื่อม Discord อีกครั้ง หรือรับรหัสทางอีเมลแทน",
  auth: DISCORD_FAILED,
  error: DISCORD_FAILED,
};

/** The outcome line and, only when Discord didn't add them, the plain invite link. */
export function DiscordOutcomeNote({
  links,
  discordOutcome,
  token,
  returnTo,
  demo,
}: Pick<Common, "links" | "discordOutcome" | "demo"> & { token?: string; returnTo?: ElementalDiscordReturn }) {
  const message = discordOutcome ? DISCORD_OUTCOME_COPY[discordOutcome] : undefined;
  if (!message) return null;
  return (
    <>
      <p className="text-sm" style={{ color: EL.flame }} role="status">
        {message}
      </p>
      {/* The Discord is on another PassionSeed account (often the student's own, made with
          Discord sign-in): sign in with it instead of linking, and the callback attaches it to
          this sign-up, which stays with its account (the owner's one-time state allows it).
          Right after the student's own press it does this once on its own (discord-signin-retry.ts). */}
      {discordOutcome === "identity_taken" && token && (
        <ConnectDiscord
          token={token}
          label={USE_THIS_DISCORD_LABEL}
          retryAfterLink
          returnTo={returnTo}
          className="inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-sm font-semibold"
          style={{ boxShadow: `inset 0 0 0 2px ${EL.flame}`, color: EL.flame }}
          demo={demo}
        />
      )}
      {/* No invite next to a conflict or someone else's Discord: the right account comes first.
          None for a full Discord either: the invite fails the same way until they leave a server. */}
      {links.discord && discordOutcome !== "owner_session" && discordOutcome !== "conflict" && discordOutcome !== "identity_taken" && discordOutcome !== "server_limit" && (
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
          กดปุ่มเดียว ได้บัญชี PassionSeed และเข้า Discord ของงานพร้อมกัน จากนั้นดูห้องรอ โจทย์ และทีมได้ที่หน้าหลักของงาน
        </p>
      </div>
      <div className="space-y-2">
        <ConnectDiscord token={token} className={`${button} w-full`} style={filled} label={CONNECT_DISCORD_LABEL} demo={demo} />
        <DiscordOutcomeNote links={links} discordOutcome={discordOutcome} token={token} demo={demo} />
      </div>
      {reg.contactEmailMasked && <EmailCodeStep token={token} maskedEmail={reg.contactEmailMasked} demo={demo} />}
    </section>
  );
}

/** Paid and linked: the token page keeps the seat; everything else is on the hackathon home. DRAFT copy. */
export function GoHome({ demo }: { demo?: boolean }) {
  return (
    <section aria-labelledby="go-home-title" className="space-y-3 rounded-2xl p-5 sm:p-6" style={{ boxShadow: `inset 0 0 0 2px ${EL.ink}` }}>
      <h2 id="go-home-title" className="text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
        บัญชีพร้อมแล้ว
      </h2>
      <p className="text-pretty" style={{ color: EL.inkSoft }}>
        ทีม โจทย์ Discord ของงาน และสิ่งที่ต้องทำต่อ อยู่ที่หน้าหลัก เข้าจากเครื่องไหนก็ได้ด้วยบัญชีนี้
      </p>
      <Link href={demo ? `${HOME_PATH}/demo` : HOME_PATH} className={`${button} w-full`} style={filled}>
        ไปหน้าหลักของงาน
      </Link>
    </section>
  );
}
