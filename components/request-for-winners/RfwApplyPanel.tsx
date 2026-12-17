"use client";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { formatThaiDate } from "@/lib/content/shift-cohort";

import type { ApplyWay } from "./applyDraft";
import { DeadlineLine } from "./DeadlineLine";
import { RFW, priceLine } from "./facts";
import { BODY_FONT } from "./parts";
import { RfwQuickForm } from "./RfwQuickForm";

/** Two ways in (Big, 2026-12-16): ready to start, or not sure yet and wants to talk first. */
const WAYS: { way: ApplyWay; title: string; note: string }[] = [
  { way: "pay", title: "พร้อมเริ่มแล้ว", note: "กรอกฟอร์มแล้วจ่าย" },
  { way: "talk", title: "ยังไม่แน่ใจ", note: "คุยกับทีมก่อน" },
];

/** The whole way to paid, before anyone starts typing. */
const STEPS = ["กรอกชื่อกับเบอร์", "สแกน QR จ่าย", "อัปโหลดสลิป"];

/** "4 สัปดาห์ · เริ่ม จ. 4 ม.ค. · จ่ายครั้งเดียวผ่าน PromptPay" */
function offerLine(): string {
  return [`${RFW.weeks} สัปดาห์`, RFW.startsOn && `เริ่ม ${formatThaiDate(RFW.startsOn)}`, RFW.payTh].filter(Boolean).join(" · ");
}

/** The price, what it covers and the three steps. */
function Offer() {
  const price = priceLine(RFW.priceBaht);
  return (
    <div>
      {price && (
        <p className="tabular-nums" style={{ fontFamily: EL_FONT.display, fontWeight: 300, fontSize: "3.25rem", lineHeight: 1.1, color: EL.flameCore }}>
          {price}
        </p>
      )}
      <p className="mt-1 text-sm text-[#e8e3d9]">{offerLine()}</p>
      <ol className="mt-4 flex justify-between gap-2 border-y border-[#f3efe6]/15 py-2.5 text-[0.8rem] text-[#e8e3d9]">
        {STEPS.map((step, i) => (
          <li key={step} className="whitespace-nowrap">
            <span className="mr-1 font-semibold text-[#ffd57a]">{i + 1}</span>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Both ways in, and the form for the chosen one. Used by the sheet and by the end of the page. */
export function RfwApplyPanel({ way, onWay }: { way: ApplyWay; onWay: (way: ApplyWay) => void }) {
  return (
    <div style={{ fontFamily: BODY_FONT }}>
      <h2 className="pr-10 text-xl text-[#faf8f4] sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {RFW.paidName}
      </h2>
      <div className="mt-4 grid grid-cols-2 border-b border-[#f3efe6]/15">
        {WAYS.map((w) => (
          <button
            key={w.way}
            type="button"
            aria-pressed={way === w.way}
            data-rfw-cta={`way_${w.way}`}
            onClick={() => onWay(w.way)}
            className={`-mb-px min-h-14 border-b-2 pb-2.5 pt-1 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#faf8f4] ${
              way === w.way ? "border-[#ffd57a] text-[#faf8f4]" : "border-transparent text-[#e8e3d9]/75 hover:text-[#faf8f4]"
            }`}
          >
            <span className="block text-base font-semibold">{w.title}</span>
            <span className="block text-sm">{w.note}</span>
          </button>
        ))}
      </div>
      {way === "pay" && (
        <div className="mt-5">
          <Offer />
        </div>
      )}
      <div className="mt-5">
        {/* Keyed, so errors and the thank-you stay with their own way. What was typed is shared. */}
        <RfwQuickForm key={way} way={way} />
      </div>
      <DeadlineLine className="mt-4 text-center text-sm text-[#ffd57a]" />
    </div>
  );
}
