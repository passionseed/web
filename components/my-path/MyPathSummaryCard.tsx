import Link from "next/link";

import s from "@/components/me/me.module.css";
import { CONSULT_PRICE_THB, CONSULT_URL } from "@/lib/my-path/consult";
import type { MissionPlan } from "@/lib/my-path/mission-plan";

export interface MyPathSummary {
  plan: MissionPlan;
  careerTitles: string[];
  goalLabel: string | null;
  updatedAt: string;
}

/** แผนที่บันทึกไว้จาก /plan: ที่เดียวที่นักเรียนกลับมาดูได้หลังปิดหน้าไป (/me#my-path) */
export function MyPathSummaryCard({ summary }: { summary: MyPathSummary }) {
  const { plan, careerTitles, goalLabel, updatedAt } = summary;
  const about = [goalLabel, `${plan.timelineMonths} เดือน`, ...careerTitles].filter(Boolean).join(" · ");
  const updated = formatThaiDate(updatedAt);

  return (
    <section aria-labelledby="my-path-summary-heading">
      <h2 id="my-path-summary-heading" className={s.heading}>
        แผนที่คุณบันทึกไว้
      </h2>
      <div className={s.rows}>
        <div className={s.row}>
          <h3 className={s.rowName}>{plan.headline}</h3>
          <p className={s.rowText}>{about}</p>
          {updated && <p className={s.rowText}>แก้ล่าสุด {updated}</p>}
          <p className={`${s.rowText} ${s.strong} mt-3`}>สิ่งที่คุณจะมีในมือเมื่อครบ {plan.timelineMonths} เดือน</p>
          <ul className="list-disc pl-5">
            {plan.outcomes.map((outcome) => (
              <li key={outcome.id} className={s.rowText}>
                {outcome.title}
              </li>
            ))}
          </ul>
          <ul className={s.links}>
            <li>
              <Link href="/plan?resume=1" className={s.link}>
                แก้แผนของฉัน
              </Link>
            </li>
            <li>
              <a href={CONSULT_URL} target="_blank" rel="noopener noreferrer" className={s.link}>
                นัดคุยกับเรา · {CONSULT_PRICE_THB} บาท
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function formatThaiDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });
}
