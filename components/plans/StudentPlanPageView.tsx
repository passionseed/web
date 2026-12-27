import { ArrowRight, ExternalLink } from "lucide-react";

import reading from "@/components/site/reading.module.css";
import type { StudentPlan } from "@/types/student-plan";
import styles from "./studentPlan.module.css";

const TOTAL_SLOTS = 8;

export function StudentPlanPageView({ plan }: { plan: StudentPlan }) {
  const activeSlots = Math.min(Math.max(plan.readiness_score ?? 3, 1), TOTAL_SLOTS);
  const step = plan.step_one_action;
  const updated = new Date(plan.created_at).toLocaleDateString("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className={reading.page}>
      <h1 className={`${reading.title} ${reading.titleLong}`}>แผนเตรียมพอร์ตสาย{plan.target_field}</h1>
      <p className={reading.lede}>
        {plan.student_name} · {plan.grade_level}
      </p>
      <p className={reading.meta}>อัปเดต {updated}</p>

      <section className={reading.section}>
        <div className={styles.head}>
          <h2 className={reading.h2}>ระดับความพร้อมของ Portfolio ปัจจุบัน</h2>
          <span className={styles.score}>
            {activeSlots}/{TOTAL_SLOTS}
          </span>
        </div>
        <div className={styles.meter} aria-hidden="true">
          {Array.from({ length: TOTAL_SLOTS }, (_, i) => (
            <span key={i} data-on={i < activeSlots} />
          ))}
        </div>
        <p className={`${reading.rowMeta} mt-3`}>พี่ประเมินให้จากสิ่งที่น้องเล่าไว้ในแชท</p>
        <p className={reading.text}>
          <strong className="font-semibold text-[var(--site-paper)]">คำแนะนำหลัก:</strong>{" "}
          {plan.custom_advice ||
            "เน้นสร้างโปรเจกต์เชิงลึก 1 ชิ้นที่มีผลลัพธ์จับต้องได้ เพื่อใช้เป็นจุดเด่นหลักในพอร์ตและตอบคำถามสัมภาษณ์"}
        </p>
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>3 สิ่งที่ต้องโฟกัส</h2>
        <p className={reading.rowMeta}>เรียงตามน้ำหนักคะแนนกรรมการ</p>
        <ol className={reading.rows}>
          {plan.ranked_priorities.map((priority) => (
            <li key={priority.rank} className={`${reading.row} ${reading.rowTop}`}>
              <span className={`${reading.rowTitle} ${styles.rank}`}>{priority.rank}</span>
              <div className={reading.rowBody}>
                <h3 className={reading.rowTitle}>{priority.title}</h3>
                <p className={reading.rowMeta}>
                  <span role="img" aria-label={`น้ำหนัก ${priority.stars} จาก 5`} className={styles.stars}>
                    {"★".repeat(priority.stars)}
                    <span>{"☆".repeat(Math.max(0, 5 - priority.stars))}</span>
                  </span>
                  {priority.tag && ` · ${priority.tag}`}
                </p>
                <p className={reading.rowText}>{priority.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>ปฏิทิน 6 เดือน & รายการแข่งขัน</h2>
        <ul className={reading.rows}>
          {plan.timeline.map((item, i) => (
            <li key={i} className={styles.event}>
              <span className={reading.rowTitle}>{item.month}</span>
              <div>
                <h3 className={reading.rowTitle}>{item.title}</h3>
                <p className={reading.rowMeta}>{item.deadline}</p>
                {item.notes && <p className={reading.rowText}>{item.notes}</p>}
                {item.url && (
                  <a href={item.url} target="_blank" rel="noreferrer" className="site-link">
                    ลิงก์ <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={reading.section}>
        <p className={reading.rowMeta}>ขั้นแรกของน้อง</p>
        <h2 className={reading.h2}>{step.title}</h2>
        <p className={reading.text}>
          {step.subtitle || "ทำโปรเจกต์จริง 5 วัน เพื่อค้นหาว่าสายนี้ใช่สำหรับน้องไหม"}
        </p>
        <p className={styles.price}>{step.price}฿</p>
        <p className={reading.rowMeta}>ค่าเข้าร่วมโครงการ (รวมเกียรติบัตร + เมนเทอร์ตรวจงาน)</p>
        <h3 className={`${reading.rowTitle} mt-6`}>สิ่งที่จะได้รับจากโปรเจกต์นี้</h3>
        <ul className={styles.gets}>
          {step.keyDeliverables.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <div className={reading.actions}>
          <a
            href="https://instagram.com/passion_seed.th"
            target="_blank"
            rel="noreferrer"
            className="site-button"
          >
            ทัก DM เพื่อรับสิทธิ์รอบแรก ({step.price}฿)
            <ArrowRight className="h-4 w-4 flex-none" aria-hidden="true" />
          </a>
        </div>
      </section>

      <section className={reading.section}>
        <h2 className={reading.h2}>ข้อมูลสำหรับผู้ปกครอง</h2>
        <p className={reading.text}>
          {plan.parent_notes ||
            "โครงการนี้มุ่งเน้นการพัฒนาทักษะเฉพาะทางที่สอดคล้องกับเกณฑ์การรับเข้ามหาวิทยาลัยในระบบ TCAS รอบที่ 1 โดยเด็กๆ จะได้สร้างผลงานจริงที่มีชิ้นงานเป็นรูปธรรม พร้อมหน้าเว็บยืนยันผลงานและเกียรติบัตรรับรอง เพื่อให้มั่นใจว่าทุกชั่วโมงที่ลงทุนไปจะเกิดประโยชน์สูงสุดในการยื่นสมัคร"}
        </p>
      </section>
    </div>
  );
}
