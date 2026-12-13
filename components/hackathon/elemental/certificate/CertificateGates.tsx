import { HomeSignIn } from "@/components/hackathon/elemental/home/HomeSignIn";
import { EL, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

import { CertificateShell, PhotoHead, Tag, TopLink, display } from "./ui";

const PATH = "/hackathon/elemental/certificate";

// DRAFT copy
/** Signed out: the same sign-in as the home (Discord one tap, or a code to the email they paid with), coming back here. */
export function CertificateSignedOut({ demo }: { demo?: boolean }) {
  return (
    <CertificateShell>
      <PhotoHead element={null} tall>
        <TopLink />
        <div className="pt-[16dvh]">
          <Tag color={G.secondary}>[ CERTIFICATE ]</Tag>
          <h1 className="mt-3 leading-[1.02]" style={display}>
            <span className="block text-[64px]">เกียรติบัตร</span>
            <span className="block text-[44px] italic" style={{ fontWeight: 300 }}>
              Elemental
            </span>
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed" style={{ color: G.secondary }}>
            เข้าด้วยบัญชีเดียวกับที่ใช้ในงาน แล้วตอบแบบสอบถามสั้นๆ เพื่อรับเกียรติบัตร
          </p>
        </div>
      </PhotoHead>
      <div className="mx-auto w-full max-w-xl px-4 pb-16 sm:px-6">
        <div className="rounded-2xl p-5" style={{ backgroundColor: EL.cream, color: EL.ink }}>
          <HomeSignIn demo={demo} next={PATH} />
        </div>
        <HelpLine />
      </div>
    </CertificateShell>
  );
}

/** Something went wrong reading the sign-up: say so, and offer the way out. */
export function CertificateError() {
  return (
    <CertificateShell>
      <div className="mx-auto w-full max-w-xl space-y-4 px-4 py-16 sm:px-6" role="alert">
        <TopLink />
        <h1 className="text-[40px] leading-[1.1]" style={display}>
          ยังเปิดหน้านี้ไม่ได้
        </h1>
        <p className="text-[16px] leading-relaxed" style={{ color: G.secondary }}>
          ระบบขัดข้องชั่วคราว รีเฟรชหน้านี้อีกครั้ง ถ้ายังไม่ได้ ทักไลน์ทีมงาน
        </p>
        <HelpLine />
      </div>
    </CertificateShell>
  );
}

function HelpLine() {
  return (
    <p className="mt-6 text-center text-[14px]">
      <a href={SHIFT_PAYMENT.lineUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline underline-offset-4" style={{ color: G.secondary }}>
        ติดปัญหา ทักไลน์ {SHIFT_PAYMENT.lineId}
      </a>
    </p>
  );
}
