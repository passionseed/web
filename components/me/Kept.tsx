import type { MePast } from "@/lib/me/programs";
import type { Board, Certificate, Project, Things } from "@/lib/me/types";

import { Share } from "./actions";
import s from "./me.module.css";
import { Go, Links, MainButton, Section } from "./parts";

/** Everything someone keeps, each opening directly. Nothing at all when there is nothing. */
export function Kept({ things, past }: { things: Things; past: MePast[] }) {
  const { boards, projects, certificates } = things;
  if (boards.length + projects.length + certificates.length + past.length === 0) return null;
  return (
    <Section title="ของของคุณ">
      <ul className={s.kept}>
        {projects.map((project) => (
          <ProjectRow key={project.key} project={project} />
        ))}
        {certificates.map((certificate) => (
          <li key={certificate.name} className={s.row}>
            <h3 className={s.rowName}>{certificate.name}</h3>
            {certificate.todo && <p className={s.text}>{certificate.todo}</p>}
            <Links links={[{ href: certificate.href, label: "เปิดเกียรติบัตร" }]} />
          </li>
        ))}
        <Boards boards={boards} />
        <PastRows past={past} />
      </ul>
    </Section>
  );
}

/** For someone whose programs are over: what they made and earned is the page. */
export function Finished({ things, past }: { things: Things; past: MePast[] }) {
  const { boards, projects, certificates } = things;
  const [certificate, ...otherCertificates] = certificates;
  const made = projects.length + certificates.length > 0;
  return (
    <>
      <section className={s.main} aria-labelledby="me-heading">
        <h1 id="me-heading" className={s.title}>
          {made ? "ผลงานของคุณ" : `${past[0].name} จบแล้ว`}
        </h1>
        {certificate && <CertificateView certificate={certificate} />}
        {projects.map((project) => (
          <ProjectView key={project.key} project={project} />
        ))}
        {!made && <Links links={past[0].links} />}
      </section>
      <Kept things={{ boards, projects: [], certificates: otherCertificates }} past={made ? past : past.slice(1)} />
    </>
  );
}

function CertificateView({ certificate }: { certificate: Certificate }) {
  return (
    <div className={s.piece}>
      {certificate.image && (
        <Go link={{ href: certificate.href, label: certificate.name }} className={s.certificate}>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn per person by our own route, never cached */}
          <img src={certificate.image} width={1754} height={1240} alt={certificate.name} />
        </Go>
      )}
      <div>
        <h2 className={s.rowName}>{certificate.name}</h2>
        {certificate.todo && <p className={s.text}>{certificate.todo}</p>}
        <div className={s.actions}>
          <MainButton link={{ href: certificate.href, label: certificate.todo ? "ไปรับเกียรติบัตร" : "เปิดและดาวน์โหลด" }} />
        </div>
      </div>
    </div>
  );
}

function ProjectView({ project }: { project: Project }) {
  return (
    <div className={s.piece}>
      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded by the team to our storage, any size */}
      {project.cover && <img className={s.cover} src={project.cover} alt="" loading="lazy" />}
      <div>
        <h2 className={s.rowName}>{project.name}</h2>
        <p className={s.text}>{project.about}</p>
        <ProjectLinks project={project} />
      </div>
    </div>
  );
}

function ProjectRow({ project }: { project: Project }) {
  return (
    <li className={s.row}>
      <h3 className={s.rowName}>{project.name}</h3>
      <p className={s.text}>{project.about}</p>
      <ProjectLinks project={project} />
    </li>
  );
}

function ProjectLinks({ project: { name, gallery, prototype } }: { project: Project }) {
  return (
    <div className={s.pair}>
      {gallery && <Go link={{ href: gallery, label: "หน้าผลงาน" }} className={s.link} />}
      {prototype && <Go link={{ href: prototype, label: "เปิดตัวที่ใช้ได้จริง" }} className={s.link} />}
      {gallery && <Share path={gallery} title={name} />}
    </div>
  );
}

const BOARDS_MAX = 4;

function Boards({ boards }: { boards: Board[] }) {
  return (
    <>
      {boards.slice(0, BOARDS_MAX).map((board) => (
        <li key={`${board.href}-${board.title}`} className={s.row}>
          <Go link={{ href: board.href, label: board.title }} className={s.board}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a small data URL saved with the board */}
            {board.thumbnail && <img src={board.thumbnail} alt="" />}
            <span>
              <span className={s.rowName}>{board.title}</span>
              <span className={`${s.text} block`}>ไวท์บอร์ด · {board.when}</span>
            </span>
          </Go>
        </li>
      ))}
      {boards.length > BOARDS_MAX && (
        <li className={s.row}>
          <Go link={{ href: "/whiteboard", label: `ไวท์บอร์ดทั้งหมด ${boards.length} บอร์ด` }} className={s.link} />
        </li>
      )}
    </>
  );
}

function PastRows({ past }: { past: MePast[] }) {
  return (
    <>
      {past.map((program) => (
        <li key={program.key} className={s.row}>
          <h3 className={s.rowName}>{program.name}</h3>
          <p className={s.text}>{program.when}</p>
          <Links links={program.links} />
        </li>
      ))}
    </>
  );
}
