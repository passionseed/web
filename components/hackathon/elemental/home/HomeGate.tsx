import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { HomeFooter, HomeShell } from "./HomeView";
import { HomeSignIn } from "./HomeSignIn";

/** DRAFT copy: every Thai string in this file. */

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
      {children}
    </h1>
  );
}

/** Signed out: Discord one-tap, or the email they paid with. */
export function HomeSignedOut({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <div className="space-y-3">
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          {ELEMENTAL.edition} Hackathon
        </p>
        <Heading>เข้าหน้าหลักของงาน</Heading>
        <p style={{ color: EL.inkSoft }}>ทีม Discord โจทย์ และสิ่งที่ต้องทำต่อ อยู่ที่นี่</p>
      </div>
      <HomeSignIn demo={demo} />
      <HomeFooter />
    </HomeShell>
  );
}

/** Signed in, but no paid sign-up on this account. */
export function HomeNotFound({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <div className="space-y-3">
        <Heading>ไม่พบการสมัคร</Heading>
        <p style={{ color: EL.inkSoft }}>
          บัญชีนี้ยังไม่มีการสมัครที่จ่ายแล้ว ถ้าจ่ายแล้ว ลองเข้าด้วยอีเมลที่ใช้จ่ายค่าสมัคร หรือเปิดหน้าของเราจากลิงก์ในอีเมล
        </p>
      </div>
      <HomeSignIn demo={demo} emailOnly />
      <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link href="/hackathon/join/find" className="underline underline-offset-4">
          หาหน้าของเรา
        </Link>
        <Link href="/hackathon/join" className="underline underline-offset-4">
          สมัคร {ELEMENTAL.edition} Hackathon
        </Link>
      </p>
      <HomeFooter />
    </HomeShell>
  );
}
