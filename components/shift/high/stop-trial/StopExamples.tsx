import type { ReactNode } from "react";

import s from "./trial.module.css";

/**
 * Three made-up answers to stop 3, in three forms and on three topics, so none reads as the shape to
 * copy. Shown only when a team asks (Big, 23 Dec). Every Thai line is a DRAFT for Big.
 */
type Example = { form: string; why: string; art: ReactNode };

/** A first screen on paper, with one button struck out after someone looked at it. */
function PaperSketch() {
  return (
    <svg viewBox="0 0 300 170" role="img" aria-label="ภาพร่างหน้าจอหาของหายในโรงเรียน มีปุ่มหนึ่งถูกขีดทิ้ง">
      <path className={s.pencil} d="M92 12c28-2 58-1 84 0 3 48 2 98 0 146-28 2-56 1-85 0-2-50-2-98 1-146z" />
      <text x="134" y="34" textAnchor="middle">ของหาย</text>
      <path className={s.pencil} d="M102 46h64v24h-65zM102 78h64v24h-65zM103 114l63-1v16l-64 1zM103 138h62v13h-62z" />
      <text x="134" y="63" textAnchor="middle">กระติกน้ำ</text>
      <text x="134" y="95" textAnchor="middle">ร่ม</text>
      <text x="134" y="127" textAnchor="middle">อันนี้ของเรา</text>
      <text x="134" y="149" textAnchor="middle">สมัคร</text>
      <path className={s.red} d="M99 150c24-6 46-8 72-10M101 140c22 4 46 8 68 11M174 144c12 0 16-6 22-12" />
      <text className={s.redText} x="200" y="118">ให้ดู 1 คน</text>
      <text className={s.redText} x="200" y="136">แล้วตัดทิ้ง</text>
    </svg>
  );
}

/** Before, during and after, with no screen at all. */
function ThreePictures() {
  return (
    <svg viewBox="0 0 300 130" role="img" aria-label="การ์ตูน 3 ช่อง ยายลืมกินยา มีเสียงเตือนจากหลาน แล้วยายกินยา">
      <path className={s.pencil} d="M8 8h86v86H8zM107 8h86v86h-86zM206 8h86v86h-86z" />
      {[36, 135, 234].map((x) => (
        <path key={x} className={s.pencil} d={`M${x} 40a11 11 0 1 0 22 0 11 11 0 1 0-22 0M${x + 11} 51v26M${x + 11} 58l-13 9M${x + 11} 58l13 9M${x + 11} 77l-9 13M${x + 11} 77l9 13`} />
      ))}
      <text x="72" y="36">?</text>
      <path className={s.pencil} d="M168 32q6 6 0 14M175 27q10 11 0 24M260 66l9-5M269 56v10h9V56z" />
      <text x="51" y="116" textAnchor="middle">ลืมกินยา</text>
      <text x="150" y="116" textAnchor="middle">เสียงหลานเตือน</text>
      <text x="249" y="116" textAnchor="middle">กินครบ</text>
    </svg>
  );
}

const EXAMPLES: Example[] = [
  { form: "ร่างบนกระดาษ", why: "เห็นแล้วรู้ว่าต้องกดตรงไหน และแก้หลังให้คนดูแล้ว 1 ครั้ง", art: <PaperSketch /> },
  {
    form: "ประโยคเดียว",
    why: "บอกครบว่าช่วยใคร ทำอะไร แล้วเขาได้อะไร",
    art: <p className={s.sentence}>ช่วยคนที่กลับบ้านดึก ดูว่ารถเมล์คันสุดท้ายออกกี่โมง จะได้ไม่ต้องรอเก้อ</p>,
  },
  { form: "การ์ตูน 3 ช่อง", why: "ไม่มีหน้าจอเลย แต่ดูแล้วเข้าใจว่าช่วยอะไร", art: <ThreePictures /> },
];

export function StopExamples() {
  return (
    <>
      <p>เรื่องสมมติทั้งหมด ของทีมหน้าตาไม่ต้องเหมือนอันไหนเลย</p>
      <ul className={s.examples}>
        {EXAMPLES.map(({ form, why, art }) => (
          <li key={form}>
            <div className={s.paper}>{art}</div>
            <b>{form}</b>
            <span>{why}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
