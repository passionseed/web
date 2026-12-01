import Link from "next/link";
import { Circle, CircleCheck } from "lucide-react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { HAND_IN_TH, parentStateDone, type ParentState } from "@/lib/hackathon/elemental/research";

import { ParentEmailForm } from "./ParentEmailForm";
import { filled, outline, primaryClass } from "./ui";

export type BeforeStartMember = {
  id: string;
  position: number;
  name: string;
  parent: ParentState;
  /** "a•••@gmail.com" once a link was sent. */
  parentEmailMasked: string | null;
  /** The link sent to the parent no longer works: send a new one. */
  parentLinkExpired: boolean;
  answered: boolean;
  researchCounts: boolean;
};

export type BeforeStartData = {
  members: BeforeStartMember[];
  handedIn: boolean;
};

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
  const Icon = done ? CircleCheck : Circle;
  return (
    <li className="flex gap-3">
      <Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: done ? EL.flame : EL.inkSoft }} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-2 text-[15px] leading-relaxed">{children}</div>
    </li>
  );
}

function ParentStep({ token, m, quiet, demo }: { token: string; m: BeforeStartMember; quiet?: boolean; demo?: boolean }) {
  switch (m.parent) {
    case "not_needed":
      return null;
    case "agreed":
      return <Step done>ผู้ปกครองยินยอมแล้ว</Step>;
    case "agreed_offline":
      return <Step done>ผู้ปกครองยินยอมให้เข้าร่วมงานแล้ว (แจ้งทีมงานทางไลน์หรือเอกสาร)</Step>;
    case "waiting":
      if (m.parentLinkExpired) {
        return (
          <Step done={false}>
            <p>ลิงก์ที่ส่งไปที่ {m.parentEmailMasked} หมดอายุแล้ว ส่งลิงก์ใหม่ได้เลย</p>
            <ParentEmailForm token={token} memberId={m.id} demo={demo} />
          </Step>
        );
      }
      return (
        <Step done={false}>
          <p>ส่งลิงก์ไปที่ {m.parentEmailMasked} แล้ว รอผู้ปกครองตอบในอีเมล</p>
          <ParentEmailForm token={token} memberId={m.id} resend quiet={quiet} demo={demo} />
        </Step>
      );
    case "declined":
      return (
        <Step done={false}>
          <p>ผู้ปกครองไม่ยินยอมให้เข้าร่วมงาน ทีมเลยยังส่งผลงานไม่ได้ ถ้าผู้ปกครองเปลี่ยนใจ ใช้ลิงก์เดิมได้ถ้ายังไม่หมดอายุ หรือส่งลิงก์ใหม่ไปให้</p>
          <ParentEmailForm token={token} memberId={m.id} resend demo={demo} />
        </Step>
      );
    case "withdrawn":
      return (
        <Step done={false}>
          <p>ผู้ปกครองถอนความยินยอมให้เข้าร่วมงานแล้ว ทีมส่งหรือแก้ผลงานไม่ได้ มีคำถามทักไลน์ {SHIFT_PAYMENT.lineId}</p>
        </Step>
      );
    case "not_sent":
      return (
        <Step done={false}>
          <p>อายุยังไม่ถึง 20 ปี ให้ผู้ปกครองยืนยันทางอีเมล</p>
          <ParentEmailForm token={token} memberId={m.id} quiet={quiet} demo={demo} />
        </Step>
      );
  }
}

/**
 * The paid page's "before you start" card: each member's questionnaire and
 * parent sign-off, then the hand-in. Neither step blocks Discord or the
 * workshops; the whole team needs both before handing in.
 */
/** quiet: outline buttons only, on the hackathon home, where the big card holds the one bright button. */
export function BeforeStart({ token, data, quiet, demo }: { token: string; data: BeforeStartData; quiet?: boolean; demo?: boolean }) {
  const many = data.members.length > 1;
  const allDone = data.members.every((m) => m.answered && parentStateDone(m.parent));
  return (
    <section className="space-y-5 rounded-2xl p-5 sm:p-6" style={outline} aria-labelledby="before-start">
      <div className="space-y-1">
        <h2 id="before-start" className="text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          ก่อนเริ่ม
        </h2>
        <p className="text-sm" style={{ color: EL.inkSoft }}>
          ต้องครบทุกคนในทีมก่อนส่งผลงาน ({HAND_IN_TH}) ระหว่างนี้เข้า Discord และเวิร์กช็อปได้ตามปกติ
        </p>
      </div>
      {data.members.map((m) => (
        <div key={m.id} className="space-y-3">
          {many && <p className="font-semibold">{m.name}</p>}
          <ul className="space-y-3">
            <Step done={m.answered}>
              {m.answered ? (
                <p>
                  ตอบคำถามก่อนเริ่มแล้ว{m.researchCounts ? " · ให้ใช้ในงานวิจัย" : ""}{" "}
                  <Link
                    href={demo ? "/hackathon/join/demo/questions?done=1" : `/hackathon/join/${token}/questions?m=${m.position}`}
                    className="text-sm font-semibold underline underline-offset-4"
                  >
                    เปลี่ยนคำตอบเรื่องงานวิจัย
                  </Link>
                </p>
              ) : (
                <Link href={demo ? "/hackathon/join/demo/questions" : `/hackathon/join/${token}/questions?m=${m.position}`} className={primaryClass} style={quiet ? outline : filled}>
                  ตอบคำถามก่อนเริ่ม
                </Link>
              )}
            </Step>
            <ParentStep token={token} m={m} quiet={quiet} demo={demo} />
          </ul>
        </div>
      ))}
      <Link href={demo ? "/hackathon/join/demo/hand-in" : `/hackathon/join/${token}/hand-in`} className={`${primaryClass} w-full`} style={allDone && !quiet ? filled : outline}>
        {data.handedIn ? "ดูหรือแก้ผลงานที่ส่ง" : "ส่งผลงาน"}
      </Link>
    </section>
  );
}
