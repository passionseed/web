"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { unlinkElementalDiscordAction } from "@/app/hackathon/join/[token]/discord-actions";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import type { DiscordUnlinkOutcome } from "@/lib/hackathon/elemental/discord-unlink";
import { NOT_MINE_LINK_TH, elementalNotMinePath } from "@/lib/hackathon/elemental/discordLink";

import { CONNECT_DISCORD_LABEL, ConnectDiscord } from "./ConnectDiscord";
import { EmailCode, HOME_PATH } from "./EmailCodeStep";

/**
 * The paid page's "ไม่ใช่ Discord ของคุณ?" panel (?fix=discord). Three states:
 * - a Discord is linked and this browser is signed in with the sign-up's own
 *   email: show which Discord, and a button that undoes it;
 * - a Discord is linked and the viewer isn't that account: prove it with the
 *   code to the sign-up's email first (it signs in and comes back here);
 * - no Discord (just undone): the normal connect button, after a line about
 *   signing the other Discord out first.
 * The server checks all of it again (lib/hackathon/elemental/discord-unlink.ts).
 */

/** DRAFT copy: every Thai string in this file. */
const RELINK_FIRST =
  "ก่อนกดเชื่อม ออกจากระบบ Discord บัญชีที่ไม่ใช่ของคุณก่อน ทั้งในเบราว์เซอร์นี้ (discord.com) และในแอป Discord แล้วค่อยกดปุ่ม";
const ASK_LINE = `ทักไลน์ ${SHIFT_PAYMENT.lineId}`;
const ERROR_COPY: Partial<Record<DiscordUnlinkOutcome, string>> = {
  signed_out: "ต้องเข้าสู่ระบบด้วยอีเมลที่ใช้สมัครก่อน",
  not_owner: "ต้องเข้าสู่ระบบด้วยอีเมลที่ใช้สมัครก่อน",
  no_proof: "รหัสยืนยันหมดเวลาแล้ว รับรหัสทางอีเมลใหม่อีกครั้ง",
  changed: "การสมัครนี้เพิ่งเปลี่ยน โหลดหน้านี้ใหม่แล้วลองอีกครั้ง",
  rate_limited: "ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่",
};
const FALLBACK_ERROR = `ยกเลิกไม่สำเร็จ ลองอีกครั้ง หรือ${ASK_LINE}`;

const button = "inline-flex w-full items-center justify-center rounded-full px-6 py-3.5 text-base font-semibold";
const filled = { backgroundColor: EL.flame, color: EL.flameWhite };

export function DiscordNotMine({
  token,
  discordLinked,
  discordUsername,
  canUnlink,
  maskedEmail,
  demo,
}: {
  token: string;
  discordLinked: boolean;
  discordUsername: string | null;
  /** Signed in as the sign-up's email and holding a live proof from the email code (checked again on the server). */
  canUnlink: boolean;
  maskedEmail: string | null;
  demo?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function unlink() {
    if (demo) return;
    setPending(true);
    setError(null);
    const outcome = await unlinkElementalDiscordAction(token).catch(() => "error" as const);
    if (outcome === "unlinked" || outcome === "no_discord") {
      router.refresh();
      return;
    }
    setError(ERROR_COPY[outcome] ?? FALLBACK_ERROR);
    setPending(false);
    // No live proof any more: the page goes back to the email code.
    if (outcome === "no_proof") router.refresh();
  }

  return (
    <section
      aria-labelledby="discord-not-mine-title"
      className="space-y-4 rounded-2xl p-5 sm:p-6"
      style={{ boxShadow: `inset 0 0 0 2px ${EL.flame}` }}
    >
      <h2 id="discord-not-mine-title" className="text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
        {discordLinked ? "Discord ที่เชื่อมไว้" : "เชื่อม Discord ของคุณ"}
      </h2>

      {!discordLinked ? (
        <>
          <p className="text-pretty" style={{ color: EL.inkSoft }}>
            ตอนนี้การสมัครนี้ยังไม่มี Discord {RELINK_FIRST}
          </p>
          <ConnectDiscord token={token} className={button} style={filled} label={CONNECT_DISCORD_LABEL} link demo={demo} />
        </>
      ) : (
        <>
          <p className="text-pretty" style={{ color: EL.inkSoft }}>
            การสมัครนี้เชื่อมกับ Discord{" "}
            {discordUsername ? <span className="font-semibold" style={{ color: EL.ink }}>{discordUsername}</span> : "อีกบัญชี"}{" "}
            อยู่ ถ้าไม่ใช่ของคุณ ยกเลิกแล้วเชื่อม Discord ของคุณเองใหม่ได้ ทีมและธาตุที่เลือกไว้จะกลับมาเมื่อเชื่อมใหม่
          </p>
          {canUnlink ? (
            <div className="space-y-2">
              <button type="button" onClick={unlink} disabled={pending} aria-busy={pending} className={button} style={filled}>
                {pending ? "กำลังยกเลิก…" : "ยกเลิกการเชื่อม Discord นี้"}
              </button>
              {error && (
                <p className="text-sm" style={{ color: EL.flame }} role="alert">
                  {error}
                </p>
              )}
            </div>
          ) : maskedEmail ? (
            <div className="space-y-2">
              <p className="text-sm text-pretty" style={{ color: EL.inkSoft }}>
                ยืนยันก่อนว่าเป็นเจ้าของการสมัคร ด้วยรหัสที่ส่งไปที่อีเมลที่ใช้สมัคร ({maskedEmail})
              </p>
              <EmailCode
                sendUrl={`/api/hackathon/elemental/${token}/account/code`}
                verifyUrl={`/api/hackathon/elemental/${token}/account/verify`}
                body={{ purpose: "unlink" }}
                startLabel="รับรหัสทางอีเมล"
                sentLine={
                  <>
                    ส่งรหัส 6 หลักไปที่ <span className="font-semibold">{maskedEmail}</span> แล้ว เปิดอีเมลแล้วใส่รหัสตรงนี้
                  </>
                }
                doneHref={elementalNotMinePath(token)}
                demo={demo}
              />
            </div>
          ) : (
            <p className="text-sm" style={{ color: EL.flame }}>
              ไม่พบอีเมลของการสมัครนี้ {ASK_LINE}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The home's "ไม่ใช่ Discord ของคุณ?" when this email's seat sits on another
 * account: the code goes to the signed-in email, and only once it checks out
 * does the server send the browser to that sign-up's fix panel, holding the
 * proof (app/api/hackathon/elemental/account/verify, purpose "unlink").
 */
export function HomeNotMine({ email, demo }: { email: string; demo?: boolean }) {
  return (
    <EmailCode
      sendUrl="/api/hackathon/elemental/account/code"
      verifyUrl="/api/hackathon/elemental/account/verify"
      body={{ email, purpose: "unlink" }}
      startLabel={NOT_MINE_LINK_TH}
      sentLine={
        <>
          ส่งรหัส 6 หลักไปที่ <span className="font-semibold">{email}</span> แล้ว ใส่รหัสเพื่อยืนยันว่าเป็นเจ้าของการสมัคร
        </>
      }
      doneHref={HOME_PATH}
      demo={demo}
    />
  );
}
