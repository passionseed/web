import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { BackLink } from "@/components/site/BackLink";
import reading from "@/components/site/reading.module.css";
import type { FacultyTcasSummaries } from "@/lib/tcas/faculty-gallery";
import styles from "./faculty.module.css";

const FACULTIES = [
  {
    slug: "cs",
    title: "Computer Science",
    titleTh: "วิทยาการคอมพิวเตอร์",
    summary: "เหมาะกับคนที่อยากเข้าใจระบบ ซอฟต์แวร์ ข้อมูล และ AI ตั้งแต่ฐานคิด ไม่ใช่แค่ใช้เครื่องมือ",
    open: true,
  },
  {
    slug: "engineering",
    title: "Engineering",
    titleTh: "วิศวกรรมศาสตร์",
    summary: "โลกของการแก้ปัญหาเชิงระบบ เครื่องมือ วัสดุ พลังงาน และการออกแบบให้ของจริงทำงานได้",
    open: false,
  },
  {
    slug: "medicine",
    title: "Medicine",
    titleTh: "แพทยศาสตร์",
    summary: "หนักทั้งเนื้อหา เวลา ความรับผิดชอบ และการทำงานกับคนจริงที่มีความเสี่ยงจริง",
    open: false,
  },
  {
    slug: "business",
    title: "Business",
    titleTh: "บริหารธุรกิจ",
    summary: "เรียนการตัดสินใจขององค์กร ลูกค้า เงิน กลยุทธ์ และการเล่าเรื่องให้คนเชื่อ",
    open: false,
  },
  {
    slug: "architecture",
    title: "Architecture",
    titleTh: "สถาปัตยกรรมศาสตร์",
    summary: "อยู่กับสตูดิโอ งานยาว การรับ critique และการเปลี่ยนไอเดียให้กลายเป็นพื้นที่จริง",
    open: false,
  },
];

type Faculty = (typeof FACULTIES)[number];

/** Every faculty in one list. Five fit on a screen or two, so there is nothing to search or filter. */
export function FacultyList({ tcasSummaries }: { tcasSummaries: FacultyTcasSummaries }) {
  return (
    <div className={reading.page}>
      <BackLink href="/radar">Career Radar</BackLink>
      <h1 className={reading.title}>Faculty Gallery</h1>
      <p className={reading.lede}>เลือกคณะจากสิ่งที่จะต้องเจอจริงข้างใน</p>
      <ul className={reading.rows}>
        {FACULTIES.map((faculty) => (
          <li key={faculty.slug}>
            <FacultyRow faculty={faculty} programs={tcasSummaries[faculty.slug]?.programCount ?? 0} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function FacultyRow({ faculty, programs }: { faculty: Faculty; programs: number }) {
  const body = (
    <span className={reading.rowBody}>
      <span className={reading.rowTitle}>{faculty.title}</span>
      <span className={reading.rowMeta}>
        {faculty.titleTh}
        {programs > 0 && ` · ${programs.toLocaleString("th-TH")} TCAS programs`}
      </span>
      <span className={reading.rowText}>{faculty.summary}</span>
      {!faculty.open && <span className={reading.rowMeta}>Coming next</span>}
    </span>
  );

  if (!faculty.open) return <div className={`${reading.row} ${styles.closed}`}>{body}</div>;
  return (
    <Link href={`/faculty-radar/${faculty.slug}`} className={reading.row}>
      {body}
      <ArrowRight className={reading.arrow} aria-hidden="true" />
    </Link>
  );
}
