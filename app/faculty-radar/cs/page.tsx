import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import styles from "@/components/faculty/faculty.module.css";
import { UniversityLogo } from "@/components/faculty/UniversityLogo";
import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import reading from "@/components/site/reading.module.css";
import { getComputerScienceTcasPrograms } from "@/lib/tcas/faculty-gallery";

const studyBlocks = [
  {
    title: "Programming + Problem Solving",
    body: "เริ่มจากเขียนโปรแกรมพื้นฐาน แล้วค่อยๆ ไปสู่ data structures, algorithms และการคิดเป็นขั้นตอนให้คอมพิวเตอร์ทำตามได้จริง",
    chips: ["Python / C / Java", "Debugging", "Data Structures"],
  },
  {
    title: "Math + Logic",
    body: "เจอ discrete math, logic, probability, linear algebra และบางที่มี calculus เพราะ CS ต้องเข้าใจเหตุผลเบื้องหลัง algorithm ไม่ใช่แค่จำ code",
    chips: ["Discrete Math", "Proof", "Probability"],
  },
  {
    title: "Computer Systems",
    body: "เรียนว่าโปรแกรมทำงานบนเครื่องจริงอย่างไร ตั้งแต่ database, operating systems, networks, computer organization ไปถึง performance trade-off",
    chips: ["Database", "OS", "Network"],
  },
  {
    title: "AI / Data / Software Projects",
    body: "ปีหลังๆ จะเจอ project ที่ใหญ่ขึ้น เช่น web/app, backend, AI model, data pipeline หรือ software engineering project ที่ต้องทำงานเป็นทีม",
    chips: ["AI", "Backend", "Team Project"],
  },
];

const assessmentBlocks = [
  {
    title: "Coding Assignments",
    body: "งานเขียน code ที่วัดจาก test case, logic, edge cases และความอ่านง่าย บางงานใช้เวลาหลายวันเพราะ bug เล็กๆ จุดเดียว",
  },
  {
    title: "Written Exams",
    body: "สอบทฤษฎี algorithm, math, database, network หรือ OS ต้องอธิบายเหตุผล วิเคราะห์ complexity และแก้โจทย์บนกระดาษได้",
  },
  {
    title: "Lab + Practical Test",
    body: "บางวิชามี lab ที่ต้องทำในเวลาจำกัด เห็น error จริง แก้จริง และต้องรู้ว่า code ตัวเองทำอะไรอยู่",
  },
  {
    title: "Team Project + Demo",
    body: "ปีท้ายๆ มักมี project เป็นทีม ใช้ Git แบ่งงาน ทำเอกสาร นำเสนอ และรับ feedback เหมือนจำลองงาน software จริง",
  },
];

const studentProjects = [
  {
    title: "Mining Better Jupyter Notebooks",
    image: "/faculty-radar/cs-projects/jupyter-quality.jpg",
    imageAlt: "ICT Mahidol student project about measuring the quality of Jupyter notebooks",
    body: "นักศึกษาเก็บและวิเคราะห์ notebook จาก Kaggle เพื่อหาว่า code, คำอธิบาย และ visualization แบบไหนทำให้ notebook คุณภาพดีพอจะใช้เป็นตัวอย่างฝึก AI ได้",
    reality: "ของจริงไม่ได้มีแค่ train model แต่ต้องนิยามคำว่า ‘คุณภาพ’, เก็บข้อมูลจำนวนมาก และตรวจว่าข้อมูลไม่ได้สุ่มหรือคัดลอกมา",
    skills: ["Python", "Data analysis", "Code quality", "Research"],
    source: "ICT Mahidol · Senior Project",
    href: "https://news.ict.mahidol.ac.th/rom-mining-the-characteristics-of-jupyter-notebooks-in-data-science-projects/",
  },
  {
    title: "86 Senior Projects in One Room",
    image: "/faculty-radar/cs-projects/senior-showcase.jpg",
    imageAlt: "Fourth-year ICT Mahidol students presenting senior projects at the 2026 exhibition",
    body: "งาน ICT SP-APEC 2026 รวมโครงงานนักศึกษาปี 4 ถึง 86 โครงงาน ตั้งแต่งานวิจัย ซอฟต์แวร์ ไปจนถึงเทคโนโลยีที่แก้ปัญหาจริง พร้อมนำเสนอให้กรรมการและรุ่นน้องทดลองดู",
    reality: "ปลายทางของโปรเจกต์ไม่ใช่แค่ code ที่รันได้ แต่ต้องอธิบายปัญหา รับ feedback และปรับงานให้คนอื่นเชื่อถือได้",
    skills: ["Product demo", "Teamwork", "Testing", "Presentation"],
    source: "ICT Mahidol · SP-APEC 2026",
    href: "https://news.ict.mahidol.ac.th/ictdst-senior-project-poster-exhibition-2026/",
  },
];

const comparisonRows = [
  {
    name: "Computer Science",
    body: "เน้นหลักคิดของ software, algorithm, data, AI และระบบคอมพิวเตอร์ เหมาะกับคนที่อยากเข้าใจว่าเทคโนโลยีทำงานอย่างไรจากแกนข้างใน",
  },
  {
    name: "Computer Engineering",
    body: "ใกล้ hardware และวิศวกรรมมากกว่า เช่น circuit, embedded systems, electronics, low-level systems และอาจมี physics/engineering math หนักกว่า",
  },
  {
    name: "Information Technology",
    body: "เน้นการนำเทคโนโลยีไปใช้ในองค์กร ระบบสารสนเทศ infrastructure, cloud, security, support, business process และ implementation",
  },
  {
    name: "Data Science / AI",
    body: "โฟกัส data, statistics, machine learning และการวิเคราะห์ข้อมูลมากกว่า CS ทั่วไป แต่บางหลักสูตรจะเขียนระบบลึกน้อยกว่า",
  },
];

const careerDoors = [
  {
    title: "Software Engineer / Developer",
    percent: 38,
    body: "สร้าง web, mobile, backend, internal tools หรือระบบ product จริง เป็นประตูหลักของ CS",
  },
  {
    title: "Data / AI / Machine Learning",
    percent: 18,
    body: "ทำ data analysis, ML model, AI application, automation หรือ prototype ด้านข้อมูล",
  },
  {
    title: "Cybersecurity / Cloud / DevOps",
    percent: 12,
    body: "ดูแลระบบ, security, infrastructure, cloud deployment, monitoring และ reliability",
  },
  {
    title: "Product / UX / Tech Business",
    percent: 10,
    body: "ใช้พื้นฐาน tech ไปทำ product manager, UX engineer, business analyst หรือ startup role",
  },
  {
    title: "Research / Grad School",
    percent: 7,
    body: "ต่อยอดด้าน AI, systems, theory, HCI หรือ research-heavy track",
  },
  {
    title: "Other / Pivot",
    percent: 15,
    body: "บางคนไปสายสอน, consulting, digital marketing, game, creative tech หรือเปลี่ยนสายโดยใช้ logic จาก CS เป็นฐาน",
  },
];

export const metadata = {
  title: "Computer Science Faculty Radar | Passion Seed",
  description: "A student-facing preview of what Computer Science feels like inside university.",
};

export const dynamic = "force-dynamic";

export default async function ComputerScienceFacultyPage() {
  const tcasPrograms = await getComputerScienceTcasPrograms();

  return (
    <SiteChrome src="faculty-radar" stars>
      <div className={`${reading.page} ${reading.wide}`}>
        <BackLink href="/faculty-radar">Faculty Gallery</BackLink>
        <h1 className={reading.title}>Computer Science</h1>
        <p className={reading.meta}>วิทยาการคอมพิวเตอร์</p>
        <p className={reading.lede}>
          ถ้าจะเลือก CS อย่าดูแค่ว่า “จบไปเป็นโปรแกรมเมอร์ไหม”
          ให้ดูว่าชอบสภาพแวดล้อมแบบนี้หรือเปล่า: งานที่ต้องคิดเป็นขั้นตอน
          เรียนรู้จาก error เยอะ ทำ project จริง และค่อยๆ สร้างความเข้าใจจากความงง
        </p>

        <section className={reading.section}>
          <h2 className={reading.h2}>หลักสูตร CS เด่นจากมหาวิทยาลัยใหญ่</h2>
          <p className={reading.text}>
            คัดหนึ่งหลักสูตรต่อมหาวิทยาลัย พร้อมจำนวนรับที่ประกาศใน TCAS69 รอบ 3
          </p>
          {tcasPrograms.length > 0 ? (
            <ul className={`${reading.rows} ${reading.two}`}>
              {tcasPrograms.map((program) => (
                <li key={program.programId}>
                  <Link href={`/faculty-radar/cs/${program.programId}`} className={reading.row}>
                    <UniversityLogo logoUrl={program.logoUrl} name={program.universityName} />
                    <span className={reading.rowBody}>
                      <span className={reading.rowTitle}>
                        {program.universityName ?? `มหาวิทยาลัย ${program.universityId}`}
                      </span>
                      <span className={reading.rowMeta}>
                        {[
                          program.facultyName,
                          program.totalSeats != null && `รับ ${program.totalSeats.toLocaleString("th-TH")} คน`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <ArrowRight className={reading.arrow} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className={reading.text}>ยังไม่พบข้อมูล TCAS ในฐานข้อมูลที่เชื่อมต่ออยู่</p>
          )}
        </section>

        <section className={reading.section}>
          <h2 className={reading.h2}>เรียนแล้วสร้างอะไรได้จริง</h2>
          <div className={styles.projects}>
            {studentProjects.map((project) => (
              <article key={project.title}>
                <div className={styles.photo}>
                  <Image src={project.image} alt={project.imageAlt} fill sizes="(max-width: 1023px) 100vw, 520px" />
                </div>
                <h3 className={styles.projectTitle}>{project.title}</h3>
                <p className={reading.rowText}>{project.body}</p>
                <p className={reading.rowText}>
                  <strong className="font-semibold text-[var(--site-paper)]">งานยากที่อยู่ข้างหลัง</strong>{" "}
                  {project.reality}
                </p>
                <p className={`${reading.rowMeta} mt-2`}>{project.skills.join(" · ")}</p>
                <a href={project.href} target="_blank" rel="noreferrer" className="site-link">
                  {project.source} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
          <p className={styles.ask}>
            ลองถามตัวเอง งานไหนทำให้คุณอยากเปิดคอมแล้วลองสร้างเวอร์ชันเล็กๆ ของตัวเอง?
          </p>
        </section>

        <section className={reading.section}>
          <h2 className={reading.h2}>เรียนอะไรจริงในคณะนี้</h2>
          <TextRows rows={studyBlocks.map((item) => ({ ...item, meta: item.chips.join(" · ") }))} />
        </section>

        <section className={reading.section}>
          <h2 className={reading.h2}>เขาวัดผลยังไง</h2>
          <TextRows rows={assessmentBlocks} />
        </section>

        <section className={reading.section}>
          <h2 className={reading.h2}>ต่างจากคณะใกล้เคียงยังไง</h2>
          <TextRows rows={comparisonRows.map((item) => ({ title: item.name, body: item.body }))} />
        </section>

        <section className={reading.section}>
          <h2 className={reading.h2}>จบแล้วประตูอาชีพเปิดไปทางไหนบ้าง</h2>
          <p className={reading.text}>
            สัดส่วนนี้เป็นภาพประมาณเพื่อช่วยตัดสินใจ ไม่ใช่สถิติของมหาวิทยาลัยใดมหาวิทยาลัยหนึ่ง
            เพราะผลจริงขึ้นกับ portfolio, internship, ภาษา, เมืองที่สมัคร และเศรษฐกิจปีนั้น
          </p>
          <ul className={`${reading.rows} ${reading.two}`}>
            {careerDoors.map((career) => (
              <li key={career.title} className={styles.career}>
                <div className={styles.careerHead}>
                  <h3 className={reading.rowTitle}>{career.title}</h3>
                  <span className={styles.percent}>{career.percent}%</span>
                </div>
                <p className={reading.rowText}>{career.body}</p>
                <div className={styles.meter} aria-hidden="true">
                  <span style={{ width: `${career.percent}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </SiteChrome>
  );
}

function TextRows({ rows }: { rows: { title: string; body: string; meta?: string }[] }) {
  return (
    <ul className={`${reading.rows} ${reading.two}`}>
      {rows.map((row) => (
        <li key={row.title} className="py-[18px]">
          <h3 className={reading.rowTitle}>{row.title}</h3>
          <p className={reading.rowText}>{row.body}</p>
          {row.meta && <p className={`${reading.rowMeta} mt-1`}>{row.meta}</p>}
        </li>
      ))}
    </ul>
  );
}
