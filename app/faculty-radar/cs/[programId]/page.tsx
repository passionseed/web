import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import styles from "@/components/faculty/faculty.module.css";
import { UniversityLogo } from "@/components/faculty/UniversityLogo";
import { BackLink } from "@/components/site/BackLink";
import { SiteChrome } from "@/components/site/SiteChrome";
import reading from "@/components/site/reading.module.css";
import { getComputerScienceTcasProgram } from "@/lib/tcas/faculty-gallery";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = await params;
  const program = await getComputerScienceTcasProgram(programId);
  return {
    title: program
      ? `${program.universityName} Computer Science | PassionSeed`
      : "TCAS program not found | PassionSeed",
  };
}

export default async function ComputerScienceTcasProgramPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = await params;
  const program = await getComputerScienceTcasProgram(programId);
  if (!program) notFound();

  return (
    <SiteChrome src="faculty-radar" stars>
      <div className={reading.page}>
        <BackLink href="/faculty-radar/cs">Computer Science</BackLink>
        <UniversityLogo logoUrl={program.logoUrl} name={program.universityName} big />
        <h1 className={`${reading.title} ${reading.titleLong}`}>{program.universityName}</h1>
        <p className={reading.lede}>{program.programName}</p>
        <p className={reading.meta}>
          {program.facultyName}
          {program.campusName ? ` · ${program.campusName}` : ""}
        </p>

        <dl className={styles.facts}>
          <Fact label="จำนวนรับ" value={program.totalSeats} suffix=" คน" />
          <Fact label="ผู้สมัคร" value={program.applicants} suffix=" คน" />
          <Fact label="ผู้ผ่าน" value={program.passed} suffix=" คน" />
          <Fact label="คะแนนต่ำสุด" value={program.minScore} />
          <Fact label="คะแนนสูงสุด" value={program.maxScore} />
        </dl>

        <section className={reading.section}>
          <h2 className={reading.h2}>รายละเอียดการรับสมัคร</h2>
          <div className={reading.rows}>
            {program.admissionRounds.map((round, index) => (
              <article key={`${round.projectName}-${index}`} className={styles.round}>
                <h3 className={reading.rowTitle}>{round.projectName || "Admission"}</h3>
                <p className={reading.rowMeta}>TCAS รอบ 3</p>
                <dl className={`${styles.facts} ${styles.factsSmall}`}>
                  <Fact label="รับ" value={round.receiveSeats} />
                  <Fact label="สมัคร" value={round.applicants} />
                  <Fact label="ผ่าน" value={round.passed} />
                  <Fact label="ต่ำสุด" value={round.minScore} />
                  <Fact label="สูงสุด" value={round.maxScore} />
                </dl>
                {round.sourceUrl && (
                  <a href={round.sourceUrl} target="_blank" rel="noreferrer" className="site-link mt-3">
                    Official TCAS source <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </article>
            ))}
          </div>
          <p className={`${reading.rowMeta} mt-5`}>
            TCAS ID {program.programId} · ข้อมูลจากสถิติ TCAS69 รอบ 3 ณ วันที่ 10 มิถุนายน 2569
          </p>
        </section>
      </div>
    </SiteChrome>
  );
}

function Fact({ label, value, suffix = "" }: { label: string; value: number | null; suffix?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value == null ? "-" : `${value.toLocaleString("th-TH")}${suffix}`}</dd>
    </div>
  );
}
