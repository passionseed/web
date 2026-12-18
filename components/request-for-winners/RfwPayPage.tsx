import Link from "next/link";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { ROUND_DISCORD_INVITE } from "@/lib/shift/discordInvite";
import type { RfwPayRow } from "@/lib/shift/highInterestStore";

import { RFW, priceLine } from "./facts";
import { BODY_FONT, ButtonFace, MAIN_BUTTON, TEXT_LINK } from "./parts";
import { RfwDiscordJoin } from "./RfwDiscordJoin";
import { RfwPayForm } from "./RfwPayForm";
import { RfwPayStage, RfwPayTitle } from "./RfwPayStage";
import { RfwTracker } from "./RfwTracker";
import { firstSessionLine } from "./RfwWelcomePage";

/** Where the sign-up stands, when it no longer needs a slip. */
function Settled({ status }: { status: RfwPayRow["status"] }) {
  if (status === "declined") {
    return (
      <p className="text-lg text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
        ลิงก์นี้ปิดแล้ว ถ้ามีคำถาม{" "}
        <a href={RFW.lineUrl} className={TEXT_LINK} target="_blank" rel="noopener noreferrer">
          ทักทีมทาง LINE @passionseed
        </a>
      </p>
    );
  }
  return (
    <div>
      <p className="text-3xl text-[#faf8f4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {status === "free" ? "ที่นั่งนี้ฟรี ไม่ต้องจ่าย" : "จ่ายแล้ว ยินดีต้อนรับ"}
      </p>
      {firstSessionLine() && (
        <p className="mt-3 text-base text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
          เจอกันครั้งแรก {firstSessionLine()}
        </p>
      )}
      {/* Paid or free: this private link is theirs, so it carries the round's Discord invite (Big, 2026-12-18). */}
      <RfwDiscordJoin url={ROUND_DISCORD_INVITE} className="mt-6" />
      <Link href="/request-for-winners/welcome" className={`mt-8 ${MAIN_BUTTON}`} style={{ fontFamily: BODY_FONT }}>
        <ButtonFace>ดูสิ่งที่ต้องเตรียม</ButtonFace>
      </Link>
    </div>
  );
}

/** What the money buys, for the parent who opens this link cold. */
function Summary() {
  const rows = [
    ["เริ่ม", firstSessionLine()],
    ["เจอกัน", RFW.scheduleTh],
    ["ที่ไหน", RFW.formatTh],
    ["Demo Day", RFW.demoDayOn && formatThaiDate(RFW.demoDayOn)],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  return (
    <div style={{ fontFamily: BODY_FONT }}>
      <dl className="space-y-3 text-base">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-3">
            <dt className="text-[#e8e3d9]/75">{label}</dt>
            <dd className="text-[#faf8f4]">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 text-sm text-[#e8e3d9]">
        <Link href="/request-for-winners/parent" data-rfw-cta="pay_parent" className="underline underline-offset-4 hover:text-white">
          รายละเอียดสำหรับผู้ปกครอง
        </Link>
      </p>
    </div>
  );
}

/**
 * /request-for-winners/pay/<token>: where a sign-up pays, straight after the
 * form. A student or the parent they send it to scans the PromptPay QR, pays,
 * and uploads the slip; staff check the slip by hand and mark the row paid.
 * The rocket from the main page waits on the podium here too, and leaves when
 * the slip is in.
 */
export function RfwPayPage({ token, row, qrSrc }: { token: string; row: RfwPayRow; qrSrc: string | null }) {
  const price = priceLine(RFW.priceBaht);
  const open = row.status !== "paid" && row.status !== "free" && row.status !== "declined";
  const sent = row.status === "slip_sent" || row.status === "paid" || row.status === "free";
  return (
    <main className={`${trirong.variable} min-h-screen overflow-x-clip bg-[#17131a] text-[#faf8f4]`}>
      <RfwTracker page="pay" />
      <div className="relative h-[19rem] sm:h-[24rem]">
        <RfwPayStage gone={sent} />
        <div className="relative mx-auto max-w-6xl px-5 pt-4 sm:px-10 sm:pt-8">
          <p className="text-lg italic sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, color: EL.flameCore }}>
            {RFW.paidName}
          </p>
          <h1 className="mt-1 text-3xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.2 }}>
            {open ? <RfwPayTitle sent={sent}>จ่ายค่าเข้าร่วม</RfwPayTitle> : "สถานะการสมัคร"}
          </h1>
          {row.firstName && (
            <p className="mt-2 text-base text-[#f3efe6]" style={{ fontFamily: BODY_FONT }}>
              สำหรับ {row.firstName}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-8 sm:px-10 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-20 lg:pt-12">
        <div>
          {open ? (
            <RfwPayForm token={token} qrSrc={qrSrc} amountLabel={price} alreadySent={row.status === "slip_sent"}
              discordUrl={row.status === "slip_sent" ? ROUND_DISCORD_INVITE : null}
            />
          ) : (
            <Settled status={row.status} />
          )}
        </div>
        <aside className="border-t border-[#f3efe6]/15 pt-8 lg:border-0 lg:pt-0">
          <Summary />
        </aside>
      </div>
    </main>
  );
}
