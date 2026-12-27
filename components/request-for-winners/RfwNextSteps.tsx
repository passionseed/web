import { RFW, maybeThaiDate, priceLine, startsLineTh } from "./facts";
import { RfwParentShare } from "./RfwParentShare";

/**
 * What happens after someone leaves their contact, in order, from facts.ts:
 * a call, the PromptPay QR on LINE, then Discord on the first day. Ends with
 * the parent share, because parents usually pay. Colours come from the
 * surrounding thank-you screen.
 */
export function rfwNextSteps(): string[] {
  const price = priceLine(RFW.priceBaht);
  const pay = price
    ? `ตกลงเข้าร่วมแล้ว ทีมส่ง QR PromptPay ให้ทาง LINE ค่าเข้าร่วม ${price} ตลอด ${RFW.weeks} สัปดาห์ จ่ายครั้งเดียว`
    : "ตกลงเข้าร่วมแล้ว ทีมส่ง QR PromptPay ให้ทาง LINE";
  const start = startsLineTh(true);
  const first = start
    ? `จ่ายแล้วได้ลิงก์เข้า Discord เจอกันครั้งแรก ${start}${RFW.sessionTime ? ` เวลา ${RFW.sessionTime} น.` : ""}`
    : "จ่ายแล้วได้ลิงก์เข้า Discord";
  return ["ทีม PassionSeed ติดต่อกลับทางโทรศัพท์หรือ LINE", pay, first];
}

export function RfwNextSteps({ className = "" }: { className?: string }) {
  const closes = maybeThaiDate(RFW.closesOn);
  return (
    <div className={`text-left ${className}`}>
      <p className="text-base font-semibold">ขั้นต่อไป</p>
      <ol className="mt-3 space-y-3">
        {rfwNextSteps().map((step, i) => (
          <li key={step} className="grid grid-cols-[1.75rem_1fr] gap-2 text-base leading-relaxed">
            <span className="tabular-nums opacity-60">{i + 1}.</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      {closes && <p className="mt-4 text-sm opacity-70">ปิดรับสมัคร {closes}</p>}
      <div className="mt-6 border-t border-[#f3efe6]/20 pt-5">
        <p className="text-base">ผู้ปกครองเป็นคนจ่าย? ส่งรายละเอียดให้ผู้ปกครองอ่านก่อนได้เลย</p>
        <RfwParentShare className="mt-3" />
      </div>
    </div>
  );
}
