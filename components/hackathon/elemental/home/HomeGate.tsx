import Link from "next/link";

import { SwitchToDiscordButton } from "@/components/auth/SwitchToDiscordButton";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { HomeFooter, HomeShell } from "./HomeView";
import { HOME_PATH } from "../EmailCodeStep";
import { HomeSignIn } from "./HomeSignIn";
import { ELEMENTAL_DISCORD_SCOPES, NOT_MINE_LINK_TH } from "@/lib/hackathon/elemental/discordLink";

/** DRAFT copy: every Thai string in this file. */

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
      {children}
    </h1>
  );
}

/** Signed out: Discord one-tap, or a code to the email they paid with. */
export function HomeSignedOut({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <div className="space-y-3">
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {ELEMENTAL.edition} Hackathon
        </p>
        <Heading>เข้าหน้าหลักของงาน</Heading>
        <p style={{ color: EL.inkSoft }}>Discord ของงาน ทีม โจทย์ และสิ่งที่ต้องทำต่อ อยู่ที่นี่</p>
      </div>
      <HomeSignIn demo={demo} />
      <HomeFooter />
    </HomeShell>
  );
}

/** What the home knows when this account has no seat but its email's paid sign-up is on another account. */
export type SeatElsewhere = { email: string; discordUsername: string | null; notMineHref?: string | null };

/**
 * Signed in, but no paid sign-up on this account. When the account's email
 * paid on another account (signed in with Google, seat on the Discord
 * account), say so and switch to Discord in one tap.
 */
export function HomeNotFound({ demo, elsewhere, next = HOME_PATH }: { demo?: boolean; elsewhere?: SeatElsewhere | null; next?: string }) {
  if (elsewhere) {
    return (
      <HomeShell>
        <div className="space-y-3">
          <Heading>การสมัครอยู่อีกบัญชี</Heading>
          <p style={{ color: EL.inkSoft }}>
            ตอนนี้เข้าอยู่ด้วย {elsewhere.email} แต่การสมัครที่จ่ายแล้วผูกกับบัญชีที่เข้าด้วย Discord
            {elsewhere.discordUsername ? ` (${elsewhere.discordUsername})` : ""} ทีม ห้อง Discord และ whiteboard อยู่ที่บัญชีนั้น
          </p>
        </div>
        {demo ? (
          <button type="button" className="inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold" style={{ backgroundColor: EL.flame, color: EL.flameWhite }}>
            ออกจากบัญชีนี้ แล้วเข้าด้วย Discord
          </button>
        ) : (
          <SwitchToDiscordButton
            next={next}
            scopes={ELEMENTAL_DISCORD_SCOPES}
            className="inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold"
            style={{ backgroundColor: EL.flame, color: EL.flameWhite }}
          />
        )}
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          ถ้า Discord ในเครื่องนี้เป็นของคนอื่น ออกจากระบบที่ discord.com ก่อน แล้วค่อยกดปุ่ม
        </p>
        {/* The seat's Discord may be the one that isn't theirs (a friend's, left signed in): undo it there. */}
        {elsewhere.notMineHref && (
          <p className="text-sm">
            <Link href={elsewhere.notMineHref} className="underline underline-offset-4">
              {NOT_MINE_LINK_TH}
            </Link>
          </p>
        )}
        <HomeFooter />
      </HomeShell>
    );
  }
  return (
    <HomeShell>
      <div className="space-y-3">
        <Heading>ไม่พบการสมัคร</Heading>
        <p style={{ color: EL.inkSoft }}>
          บัญชีนี้ยังไม่มีการสมัครที่จ่ายแล้ว ถ้าจ่ายแล้ว ลองเข้าด้วยอีเมลที่ใช้สมัคร หรือเปิดหน้าการสมัครจากลิงก์ในอีเมล
        </p>
      </div>
      <HomeSignIn demo={demo} emailOnly />
      <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link href="/hackathon/join/find" className="underline underline-offset-4">
          หาหน้าการสมัคร
        </Link>
        <Link href="/hackathon/join" className="underline underline-offset-4">
          สมัคร {ELEMENTAL.edition} Hackathon
        </Link>
      </p>
      <HomeFooter />
    </HomeShell>
  );
}
