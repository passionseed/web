import Link from "next/link";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { RfwPayRow } from "@/lib/shift/highInterestStore";

import { RFW, priceLine } from "./facts";
import { BODY_FONT, Headline, Kicker, LINE, PRIMARY_BUTTON, TEXT_LINK } from "./parts";
import { RfwPayForm } from "./RfwPayForm";
import { RfwTopBar } from "./RfwTopBar";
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
      <Link href="/request-for-winners/welcome" className={`mt-8 ${PRIMARY_BUTTON}`} style={{ fontFamily: BODY_FONT, fontWeight: 600 }}>
        ดูสิ่งที่ต้องเตรียม
      </Link>
    </div>
  );
}

/**
 * /request-for-winners/pay/<token>: where a sign-up pays, straight after the
 * form. A student or the parent they send it to scans the PromptPay QR, pays,
 * and uploads the slip; staff check the slip by hand and mark the row paid.
 */
export function RfwPayPage({ token, row, qrSrc }: { token: string; row: RfwPayRow; qrSrc: string | null }) {
  const price = priceLine(RFW.priceBaht);
  const open = row.status !== "paid" && row.status !== "free" && row.status !== "declined";
  return (
    <main className={`${trirong.variable} min-h-screen bg-[#0c0d0c]`}>
      <RfwTracker page="pay" />
      <RfwTopBar applyHref="/request-for-winners#apply" />
      <div className="mx-auto max-w-xl px-5 pb-24 pt-8 sm:px-10 sm:pt-14">
        <Kicker>{RFW.name}</Kicker>
        <Headline>{open ? "จ่ายค่าเข้าร่วม" : "สถานะการสมัคร"}</Headline>
        {row.firstName && (
          <p className="mt-4 text-base text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
            สำหรับ {row.firstName}
          </p>
        )}

        <div className={`mt-10 border-t ${LINE} pt-10`}>
          {open ? (
            <>
              {price && (
                <p className="flex items-baseline gap-3 text-[#faf8f4]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
                  <span style={{ fontSize: "clamp(3rem, 12vw, 4.5rem)", lineHeight: 1, color: EL.flameCore }}>{price}</span>
                  <span className="text-base text-[#e8e3d9]" style={{ fontFamily: BODY_FONT }}>
                    ตลอด {RFW.weeks} สัปดาห์ จ่ายครั้งเดียว
                  </span>
                </p>
              )}
              <RfwPayForm token={token} qrSrc={qrSrc} amountLabel={price} alreadySent={row.status === "slip_sent"} />
            </>
          ) : (
            <Settled status={row.status} />
          )}
        </div>
      </div>
    </main>
  );
}
