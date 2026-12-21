"use client";

import type { ApplyWay } from "./applyDraft";
import { DeadlineLine } from "./DeadlineLine";
import { RFW, priceLine, startsLineTh } from "./facts";
import { RfwQuickForm } from "./RfwQuickForm";
import s from "./sheet.module.css";

/** Two ways in (Big, 2026-12-16): ready to start, or not sure yet and wants to talk first. */
const WAYS: { way: ApplyWay; title: string; note: string }[] = [
  { way: "pay", title: "พร้อมเริ่มแล้ว", note: "กรอกฟอร์มแล้วจ่าย" },
  { way: "talk", title: "ยังไม่แน่ใจ", note: "คุยกับทีมก่อน" },
];

/** The whole way to paid, before anyone starts typing. */
const STEPS = ["กรอกชื่อกับเบอร์", "สแกน QR จ่าย", "อัปโหลดสลิป"];

/** "4 สัปดาห์ · เริ่ม จ. 4 ม.ค. · จ่ายครั้งเดียวผ่าน PromptPay" */
function offerLine(): string {
  return [`${RFW.weeks} สัปดาห์`, RFW.startsOn && `เริ่ม ${startsLineTh()}`, RFW.payTh].filter(Boolean).join(" · ");
}

/** The price, what it covers and the three steps. */
function Offer() {
  const price = priceLine(RFW.priceBaht);
  return (
    <div>
      {price && <p className={s.price}>{price}</p>}
      <p className={s.offerLine}>{offerLine()}</p>
      <ol className={s.steps}>
        {STEPS.map((step, i) => (
          <li key={step}>
            <b>{i + 1}</b>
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
    <div className={s.scope}>
      <h2 className={s.title}>{RFW.paidName}</h2>
      <div className={s.ways}>
        {WAYS.map((w) => (
          <button
            key={w.way}
            type="button"
            aria-pressed={way === w.way}
            data-rfw-cta={`way_${w.way}`}
            onClick={() => onWay(w.way)}
            className={s.way}
          >
            <strong>{w.title}</strong>
            <span>{w.note}</span>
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
      <DeadlineLine className={s.deadline} />
    </div>
  );
}
