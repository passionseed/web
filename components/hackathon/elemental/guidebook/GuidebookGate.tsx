import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { GUIDEBOOK_PATH } from "@/lib/hackathon/elemental/guidebook";

import { HomeFooter, HomeShell } from "../home/HomeView";
import { HomeSignIn } from "../home/HomeSignIn";

/** DRAFT copy: every Thai string in this file. */

function Header({ lead }: { lead: string }) {
  return (
    <div className="space-y-3">
      <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
        คู่มือ Elemental Hackathon
      </h1>
      <p className="text-pretty" style={{ color: EL.inkSoft }}>
        {lead}
      </p>
    </div>
  );
}

/** Signed out: the home's sign-in, coming back to the guidebook. */
export function GuidebookSignedOut({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <Header lead="สำหรับผู้เข้าแข่งขัน เข้าสู่ระบบด้วย Discord หรืออีเมลที่ใช้สมัคร แล้วจะกลับมาที่คู่มือนี้" />
      <HomeSignIn demo={demo} next={GUIDEBOOK_PATH} />
      <HomeFooter />
    </HomeShell>
  );
}

/** Signed in, but no paid sign-up on this account. */
export function GuidebookNotFound({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <Header lead="บัญชีนี้ยังไม่มีการสมัครที่จ่ายแล้ว ลองเข้าด้วยอีเมลที่ใช้สมัคร" />
      <HomeSignIn demo={demo} emailOnly next={GUIDEBOOK_PATH} />
      <p className="text-sm">
        <Link href="/hackathon/join/find" className="underline underline-offset-4">
          หาหน้าการสมัคร
        </Link>
      </p>
      <HomeFooter />
    </HomeShell>
  );
}
