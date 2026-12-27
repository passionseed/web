import s from "@/components/me/me.module.css";
import { Links, MainButton } from "@/components/me/parts";
import { CONSULT_PRICE_THB, CONSULT_URL } from "@/lib/my-path/consult";
import type { MissionPlan } from "@/lib/my-path/mission-plan";

export interface MyPathSummary {
  plan: MissionPlan;
  careerTitles: string[];
  goalLabel: string | null;
  updatedAt: string;
}

/**
 * แผนที่บันทึกไว้จาก /plan: ที่เดียวที่นักเรียนกลับมาดูได้หลังปิดหน้าไป (/me#my-path)
 * `leads`: the plan is the page's main thing, so its headline is the title.
 */
export function MyPathSummaryCard({ summary, leads = false }: { summary: MyPathSummary; leads?: boolean }) {
  const { plan, careerTitles, goalLabel, updatedAt } = summary;
  const about = [goalLabel, `${plan.timelineMonths} เดือน`, ...careerTitles].filter(Boolean).join(" · ");
  const updated = formatThaiDate(updatedAt);
  const edit = { href: "/plan?resume=1", label: "แก้แผนของฉัน" };
  const consult = { href: CONSULT_URL, label: `นัดคุยกับเรา · ${CONSULT_PRICE_THB} บาท` };

  return (
    <section aria-labelledby="my-path-summary-heading">
      {leads ? (
        <>
          <p className={s.label}>แผนที่คุณบันทึกไว้</p>
          <h1 id="my-path-summary-heading" className={s.task}>
            {plan.headline}
          </h1>
        </>
      ) : (
        <>
          <h2 id="my-path-summary-heading" className={s.heading}>
            แผนที่คุณบันทึกไว้
          </h2>
          <h3 className={s.rowName}>{plan.headline}</h3>
        </>
      )}
      <p className={s.text}>{about}</p>
      {updated && <p className={s.text}>แก้ล่าสุด {updated}</p>}
      <h3 className={s.sub}>สิ่งที่คุณจะมีในมือเมื่อครบ {plan.timelineMonths} เดือน</h3>
      <ul className={s.list}>
        {plan.outcomes.map((outcome) => (
          <li key={outcome.id}>{outcome.title}</li>
        ))}
      </ul>
      {leads ? (
        <div className={s.actions}>
          <MainButton link={edit} />
          <Links links={[consult]} />
        </div>
      ) : (
        <Links links={[edit, consult]} />
      )}
    </section>
  );
}

function formatThaiDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });
}
