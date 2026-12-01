import { EL } from "@/components/hackathon/poster/elemental/brand";

export type OwnerEmailStatus = "changed" | "failed";

/**
 * Shown after the link that confirms a new login email. "failed" uses the
 * same words for an expired, used or replaced link and for an address that
 * can't be used, so the page never says whether an email belongs to an owner.
 */
export function OwnerEmailNotice({ status }: { status: OwnerEmailStatus }) {
  if (status === "changed") {
    return (
      <p className="mt-6 max-w-[560px] px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.toxicCyan}`, color: EL.toxicCyan, fontWeight: 400 }} role="status">
        ยืนยันอีเมลแล้ว ครั้งหน้าเข้าหน้านี้ด้วยอีเมลใหม่ได้เลย
      </p>
    );
  }
  return (
    <p className="mt-6 max-w-[560px] px-4 py-3 text-[17px]" style={{ border: `1px solid ${EL.flame}`, color: EL.cream, fontWeight: 300 }} role="alert">
      ยืนยันอีเมลไม่สำเร็จ ลิงก์อาจหมดอายุหรือใช้ไปแล้ว ลองบันทึกอีเมลอีกครั้งเพื่อรับลิงก์ใหม่ หรือทักทีมงาน
    </p>
  );
}
