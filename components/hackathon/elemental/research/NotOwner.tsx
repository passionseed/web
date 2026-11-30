import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import type { OwnerView } from "@/lib/hackathon/elemental/research-owner";

import { BackLink, Page } from "./ui";

/** What a page shows to anyone but the linked account. */
export function NotOwner({ view, backHref, eyebrow }: { view: Exclude<OwnerView, { kind: "owner" }>; backHref: string; eyebrow: string }) {
  const copy: Record<typeof view.kind, { title: string; body: string }> = {
    missing: { title: "ไม่พบหน้านี้", body: `ลิงก์อาจผิด ทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลย` },
    unpaid: { title: "ยังไม่ได้ยืนยันที่นั่ง", body: "ขั้นนี้เปิดหลังสลิปผ่าน" },
    not_linked: {
      title: "เข้า Discord ก่อน",
      body: "กลับไปหน้าของเรา แล้วกดเข้า Discord ด้วยบัญชีของเรา ระบบจะสร้างบัญชี PassionSeed ให้ แล้วค่อยกลับมาที่นี่",
    },
    signed_out: {
      title: "เข้าสู่ระบบก่อน",
      body: "กลับไปหน้าของเรา แล้วกดเข้า Discord ด้วยบัญชีเดิมที่ใช้เข้างาน แล้วค่อยกลับมาที่นี่",
    },
    other_account: {
      title: "หน้านี้เป็นของอีกบัญชี",
      body: "บัญชีที่เข้าอยู่ตอนนี้ไม่ใช่บัญชีที่เชื่อมกับการสมัครนี้ ออกจากระบบแล้วเข้าด้วย Discord บัญชีที่ใช้เข้างาน",
    },
  };
  const { title, body } = copy[view.kind];
  return (
    <Page eyebrow={eyebrow} title={title}>
      <p className="text-[15px] leading-relaxed">{body}</p>
      {view.kind !== "missing" && <BackLink href={backHref}>กลับไปหน้าของเรา</BackLink>}
    </Page>
  );
}
