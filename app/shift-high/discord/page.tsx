import type { Metadata } from "next";
import Link from "next/link";

import { LinkDiscordButton } from "@/components/shift/high/map/LinkDiscordButton";
import s from "@/components/shift/high/map/map.module.css";
import { ShiftHighShell } from "@/components/shift/high/map/ShiftHighShell";
import { isMentorRole } from "@/lib/shift-high/progress";
import { SHIFT_HIGH_DISCORD_PAGE, discordOnAccount, parseShiftHighDiscordOutcome } from "@/lib/shift-high/discordLink";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "เชื่อม Discord | SHIFT High",
  description: "เชื่อม Discord กับบัญชี PassionSeed เพื่อดูสกิลและรับเลเวลจากพี่เลี้ยงใน Discord",
  alternates: { canonical: SHIFT_HIGH_DISCORD_PAGE },
  robots: { index: false },
};

export const dynamic = "force-dynamic";

const OUTCOME_TEXT = {
  identity_taken: "Discord นี้เชื่อมกับบัญชี PassionSeed อื่นอยู่แล้ว ออกจากระบบแล้วเข้าด้วยบัญชีนั้น หรือบอกพี่ทีมงานให้ช่วยย้าย",
  email: "Discord นี้ยังไม่ได้ยืนยันอีเมล ยืนยันอีเมลใน Discord ก่อน แล้วกดเชื่อมอีกครั้ง",
  auth: "เชื่อม Discord ไม่สำเร็จ ลองอีกครั้ง",
} as const;

/**
 * Where the Discord bot's "เชื่อมบัญชี PassionSeed" button lands. Signed out:
 * sign in first, with the account used on the website. Signed in: add Discord
 * to that account, or see which Discord is already on it.
 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const outcome = parseShiftHighDiscordOutcome((await searchParams).discord);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const discord = discordOnAccount(user?.identities);
  const { data: roles } = user ? await supabase.from("user_roles").select("role").eq("user_id", user.id) : { data: null };
  const isMentor = (roles ?? []).some((r: { role: string }) => isMentorRole(r.role));

  return (
    <ShiftHighShell
      tab="discord"
      title="เชื่อม Discord"
      lead="เชื่อมครั้งเดียว แล้วกดปุ่มในการ์ดสกิลบน Discord เพื่อดูสกิลของตัวเองได้เลย"
      showMentor={isMentor}
    >
      {!user ? (
        <>
          <p className={s.p}>เข้าสู่ระบบด้วยบัญชีที่ใช้บนเว็บ PassionSeed ก่อน แล้วค่อยกดเชื่อม Discord</p>
          <p className={s.note}>
            <Link className={s.chip} href={`/login?next=${encodeURIComponent(SHIFT_HIGH_DISCORD_PAGE)}`}>
              เข้าสู่ระบบ
            </Link>
          </p>
        </>
      ) : discord.linked ? (
        <>
          <p className={s.p}>
            เชื่อมแล้ว{discord.name ? <> กับ Discord <strong>{discord.name}</strong></> : null} กลับไปที่ Discord แล้วกด
            {" "}&quot;ดูสกิลของฉัน&quot; ได้เลย
          </p>
          <p className={s.note}>ไม่ใช่ Discord ของเรา? บอกพี่ทีมงานในห้อง Discord ให้ช่วยแก้</p>
        </>
      ) : (
        <>
          <p className={s.p}>บัญชีนี้ยังไม่ได้เชื่อม Discord กดปุ่มแล้วเลือกบัญชี Discord ที่ใช้ในเซิร์ฟเวอร์ SHIFT High</p>
          <div style={{ marginTop: 16 }}>
            <LinkDiscordButton label="เชื่อม Discord" />
          </div>
        </>
      )}
      {outcome && !(outcome === "identity_taken" && discord.linked) && (
        <p className={s.error} role="alert">
          {OUTCOME_TEXT[outcome]}
        </p>
      )}
    </ShiftHighShell>
  );
}
