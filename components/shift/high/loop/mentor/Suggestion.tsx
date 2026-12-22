import s from "@/components/shift/high/loop/loop.module.css";
import { blockById, FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { type LoopTeam, weakPoint } from "@/lib/shift-high/loop";

/**
 * After the evidence: the block the page would check, and why it says so. It reads only the levels the
 * team chose, so it can be wrong, and says that. DRAFT Thai, all of it, until Big rewrites it.
 */
export function Suggestion({ team }: { team: LoopTeam }) {
  const { block } = weakPoint(team);
  const { verdict } = team.foundation[block.id];
  const picked = team.focus?.by === "note" && team.focus.block === block.id;
  return (
    <section className={s.step}>
      <h2>{`อาจลองเช็ก: ${blockById(block.id).name}`}</h2>
      <p>
        {picked ? "พี่คนก่อนเลือกข้อนี้ไว้" : "หน้านี้เลือกจากระดับที่ทีมให้ตัวเอง ไม่ได้อ่านเนื้อหาข้างบน จึงผิดได้"} ถ้าหลักฐานบอกอย่างอื่น เชื่อหลักฐาน
      </p>
      {verdict?.kind === "questioned" && <p>{`${FOUNDATION_COPY.questioned}: ${verdict.why} (${verdict.mentor})`}</p>}
      <p className={s.soft}>{`ถ้าจะเช็กข้อนี้ ลองถามว่า ${block.ask}`}</p>
    </section>
  );
}
