import { EL } from "@/components/hackathon/poster/elemental/brand";

/**
 * Shown on the hand-in page when the team can hand in but some members under
 * 20 have no parent's yes yet: they get no certificate until the parent says
 * yes (Angpao, 2026-12-10). First names only, as on the rest of the page.
 */
export function NoCertificateNotice({ names }: { names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <section
      className="space-y-2 rounded-2xl p-4 text-[15px] leading-relaxed"
      style={{ border: `2px solid ${EL.ember}`, background: `${EL.ember}14` }}
      data-testid="no-certificate-notice"
    >
      <h2 className="text-lg font-semibold">ทีมส่งผลงานได้เลย แต่ยังมีคนที่จะไม่ได้เกียรติบัตร</h2>
      <p>
        <span className="font-semibold">{names.join(", ")}</span> ผู้ปกครองยังไม่ได้ยืนยัน จึงยังไม่ได้เกียรติบัตร
        จนกว่าผู้ปกครองจะยืนยัน
      </p>
      <p>ให้ผู้ปกครองยืนยันได้ที่หน้าของตัวเอง ในหัวข้อ ก่อนเริ่ม ยืนยันแล้วจะได้เกียรติบัตรตามปกติ</p>
    </section>
  );
}
