import Link from "next/link";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { filled, outline, primaryClass } from "@/components/hackathon/elemental/research/ui";
import type { RsvpState } from "@/lib/hackathon/elemental/demo-day-rsvp";

const HREF = "/hackathon/elemental/demo-day";

/** DRAFT copy. */
const TEXT: Record<RsvpState, { line: string; button: string; strong: boolean }> = {
  none: { line: "ทีมของคุณได้รับเชิญไป Demo Day วันเสาร์ที่ 12 ธ.ค. ตอบแบบฟอร์มภายในวันพฤหัสบดีที่ 10 ธ.ค. 21:00 น. นะคะ", button: "ตอบแบบฟอร์ม Demo Day", strong: true },
  waiting_parent: { line: "บันทึกแล้วว่ามา Demo Day รอผู้ปกครองเซ็นยินยอมก่อนวันพฤหัสบดีที่ 10 ธ.ค. 21:00 น. นะคะ", button: "ไปที่แบบฟอร์ม", strong: true },
  done: { line: "Demo Day: ตอบแล้ว ผู้ปกครองเซ็นแล้ว เจอกันวันเสาร์ที่ 12 ธ.ค. ค่ะ", button: "แก้คำตอบ", strong: false },
  not_coming: { line: "Demo Day: บันทึกแล้วว่าไม่มา เปลี่ยนใจได้ก่อนหมดเวลานะคะ", button: "แก้คำตอบ", strong: false },
};

/** The Demo Day card on an invited student's home (Angpao, 2026-12-09). Separate from the next step: the hand-in stays the next step until Thu 23:00. */
/** The same answer as a card in the home's card list, where students look for forms (Angpao, 2026-12-09). DRAFT copy. */
export function demoDayStepCard(state: RsvpState, demo = false) {
  const t = TEXT[state];
  return {
    href: demo ? `${HREF}/demo` : HREF,
    title: t.strong ? "แบบฟอร์ม Demo Day" : "Demo Day",
    body: t.line,
    link: t.button,
    standout: t.strong,
  };
}

export function DemoDayCard({ state }: { state: RsvpState }) {
  const t = TEXT[state];
  return (
    <section
      className="space-y-3 rounded-2xl p-5"
      style={{ backgroundColor: t.strong ? `${EL.flameCore}55` : "transparent", boxShadow: `inset 0 0 0 1px ${EL.ink}33` }}
    >
      <p className="text-xs uppercase tracking-[0.2em]" style={{ fontFamily: EL_FONT.mono, color: EL.inkSoft }}>
        Demo Day
      </p>
      <p className="text-[17px] leading-relaxed">{t.line}</p>
      <Link href={HREF} className={primaryClass} style={t.strong ? filled : outline}>
        {t.button}
      </Link>
    </section>
  );
}
