import { useEffect, useState } from "react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { teamLabel } from "@/lib/hackathon/elemental/team-name";

import { rememberedPageToken } from "../RememberMyPage";
import { EditorialLink, PrimaryButton, SecondaryButton, v } from "../share/ui";
import { LegalLine } from "./steps";

/**
 * The form's answer when the email or phone already has a sign-up
 * (lib/hackathon/elemental/duplicate-signup.ts): the page link went to the
 * email it was made with, so the way on is that page, not a second sign-up.
 * On the phone that opened the page before, one button goes there. Someone
 * else on the same email or phone (a sibling on a parent's) can still sign up.
 * Client-only through JoinFlow, which hands it callbacks. It stands in for
 * the form's action bar, so it carries the terms line that bar would show.
 */
export function AlreadyHaveSignup({
  team,
  busy,
  onNewPerson,
  onEditContact,
}: {
  team?: { name: string; inviteCode: string };
  busy: boolean;
  onNewPerson: () => void;
  onEditContact: () => void;
}) {
  const [token, setToken] = useState<string | null>(null);
  useEffect(() => setToken(rememberedPageToken()), []);

  const label = team ? teamLabel(team.name) : "";
  const pageHref = token ? `/hackathon/join/${token}${team ? `?join=${team.inviteCode}` : ""}` : null;

  return (
    <section role="alert" className="mt-8 space-y-5 border-l-2 py-1 pl-4" style={{ borderColor: v.text, fontFamily: EL_FONT.body }}>
      <div className="space-y-2">
        <p style={{ fontSize: 20, lineHeight: "30px" }}>สมัครไว้แล้ว ไม่ต้องสมัครใหม่</p>
        <p className="text-pretty" style={{ fontSize: 16, lineHeight: "26px" }}>
          อีเมลหรือเบอร์นี้มีการสมัครอยู่แล้ว เราส่งลิงก์หน้าของคุณไปที่อีเมลที่ใช้สมัครแล้ว (ดูในโฟลเดอร์สแปมด้วย)
        </p>
        <p className="text-pretty" style={{ color: v.secondary, fontSize: 15, lineHeight: "24px" }}>
          {team
            ? `เปิดลิงก์ในอีเมล แล้วกดเข้า${label}ได้เลย ค่าสมัครที่จ่ายแล้วไม่เปลี่ยน ไม่ต้องจ่ายซ้ำ`
            : "จ่ายเงิน ดูทีม หรือเข้าทีมได้จากหน้านั้น ไม่ต้องจ่ายซ้ำ"}
        </p>
      </div>

      {pageHref && (
        <PrimaryButton href={pageHref} full arrow>
          {team ? `ไปหน้าของฉัน แล้วเข้า${label}` : "ไปหน้าของฉัน"}
        </PrimaryButton>
      )}

      <div className="space-y-2">
        <LegalLine />
        <SecondaryButton type="button" onClick={onNewPerson} full disabled={busy}>
          {busy ? "กำลังสมัคร" : "คนละคนกัน สมัครต่อ"}
        </SecondaryButton>
        <p style={{ color: v.secondary, fontSize: 14, lineHeight: "22px" }}>เช่น พี่น้องที่ใช้อีเมลหรือเบอร์ของพ่อแม่</p>
      </div>

      <EditorialLink onClick={onEditContact} size="sm">
        พิมพ์อีเมลหรือเบอร์ผิด แก้ไข
      </EditorialLink>
    </section>
  );
}
