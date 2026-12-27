import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { ORIENTATION_PATH, type OrientationPrefill } from "@/lib/hackathon/elemental/orientation-form";

import { HomeFooter, HomeShell } from "../home/HomeView";
import { HomeSignIn } from "../home/HomeSignIn";
import { OrientationForm } from "./OrientationForm";

/** DRAFT copy: every Thai string in this file. */

function Header({ lead }: { lead: string }) {
  return (
    <div className="space-y-3">
      <p className="text-sm" style={{ color: EL.inkSoft }}>
        {ELEMENTAL.edition} Hackathon · หลัง orientation
      </p>
      <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: EL_FONT.display, fontWeight: 200, lineHeight: 1.1 }}>
        ขอรู้จักทีมเราอีกนิด
      </h1>
      <p className="text-pretty" style={{ color: EL.inkSoft }}>
        {lead}
      </p>
    </div>
  );
}

/** Signed in with a paid sign-up: the form. */
export function OrientationPage({ initial, saved, demo }: { initial: OrientationPrefill; saved: boolean; demo?: boolean }) {
  return (
    <HomeShell>
      <Header
        lead={
          saved
            ? "ตอบไว้แล้ว แก้แล้วกดบันทึกได้เลย คำตอบเห็นแค่เรากับทีมงาน"
            : "11 ข้อ ไม่ถึง 2 นาที ชื่อทีมกับชื่อจริงเติมไว้ให้แล้ว แก้ได้ คำตอบเห็นแค่เรากับทีมงาน"
        }
      />
      <OrientationForm initial={initial} saved={saved} demo={demo} />
      <HomeFooter />
    </HomeShell>
  );
}

/** Signed out: the home's sign-in, coming back here. */
export function OrientationSignedOut({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <Header lead="เข้าสู่ระบบก่อน ด้วย Discord หรืออีเมลที่ใช้สมัคร แล้วจะกลับมาที่ฟอร์มนี้" />
      <HomeSignIn demo={demo} next={ORIENTATION_PATH} />
      <HomeFooter />
    </HomeShell>
  );
}

/** Signed in, but no paid sign-up on this account. */
export function OrientationNotFound({ demo }: { demo?: boolean }) {
  return (
    <HomeShell>
      <Header lead="บัญชีนี้ยังไม่มีการสมัครที่จ่ายแล้ว ลองเข้าด้วยอีเมลที่ใช้สมัคร" />
      <HomeSignIn demo={demo} emailOnly next={ORIENTATION_PATH} />
      <p className="text-sm">
        <Link href="/hackathon/join/find" className="underline underline-offset-4">
          หาหน้าการสมัคร
        </Link>
      </p>
      <HomeFooter />
    </HomeShell>
  );
}
