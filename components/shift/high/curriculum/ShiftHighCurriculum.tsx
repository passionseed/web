import Link from "next/link";

import { highAnuphan, highTrirong } from "@/components/shift/high/fonts";
import { type Belt, isCoreSkill, type Skill, type Station } from "@/lib/content/shift-high";

import {
  beltAnchor,
  branchAnchor,
  curriculumBranches,
  curriculumZones,
  requiredSkills,
  skillAnchor,
  SKILLS_ANCHOR,
  stationAnchor,
  stationRange,
  stationSkills,
  zoneAnchor,
  type CurriculumBranch,
  type CurriculumZone,
} from "./outline";
import { BeltMark, PlanetMark, zoneColour } from "./PlanetMark";
import { SkillLevels } from "./SkillLevels";
import s from "./curriculum.module.css";

/**
 * The whole SHIFT High curriculum in one calm scroll. It opens with the journey at a glance (stages,
 * stations, checkpoints) and what a skill and a level are, then every station and skill in the same
 * short shape. A companion to the animated map at /shift-high/map.
 * `inSite`: inside SiteChrome, whose floating header carries the logo, so the top row starts below it
 * and Shift[High] becomes a small link back.
 */
export function ShiftHighCurriculum({ inSite = false }: { inSite?: boolean }) {
  const zones = curriculumZones();
  const branches = curriculumBranches();
  const skillCount = branches.reduce((sum, b) => sum + b.skills.length, 0);
  const stationCount = zones.reduce((sum, z) => sum + z.stations.length, 0);
  const beltCount = zones.filter((z) => z.belt).length;
  const levelCounts = branches.flatMap((b) => b.skills.map((sk) => sk.levels.length));
  const fewestLevels = Math.min(...levelCounts);
  const mostLevels = Math.max(...levelCounts);

  return (
    <main className={`${s.page} ${highAnuphan.variable} ${highTrirong.variable}`}>
      <div className={s.stars} aria-hidden="true" />
      <div className={s.light} aria-hidden="true" />
      <div className={s.wrap} style={inSite ? { paddingTop: "var(--site-nav-h)" } : undefined}>
        <header className={s.top}>
          {inSite ? (
            <Link className={s.back} href="/shift-high">
              ← Shift[High]
            </Link>
          ) : (
            <Link className={s.wordmark} href="/shift-high">
              Shift[High]
            </Link>
          )}
          <Link className={s.mapLink} href="/shift-high/map">
            ดูบนแผนที่
          </Link>
        </header>

        <section className={s.overview} aria-labelledby="overview-title">
          <h1 id="overview-title" className={s.title}>
            {zones.length} ช่วง {stationCount} สถานี {beltCount} ด่าน
          </h1>
          <p className={s.lead}>ทั้งเส้นทางของ SHIFT High ในหน้าเดียว ตอบคำถามทีละสถานี แล้วผ่านด่านก่อนไปช่วงถัดไป</p>

          <ol className={s.journey}>
            {zones.map((zone) => (
              <li key={zone.n} className={s.journeyItem}>
                <a className={s.stop} href={`#${zoneAnchor(zone.n)}`}>
                  <PlanetMark n={zone.n} size={30} className={s.stopPlanet} />
                  <span className={s.stopName}>
                    {zone.name}
                    {zone.gloss && <span className={s.stopGloss}> {zone.gloss}</span>}
                  </span>
                  <span className={s.stopMeta}>สถานี {stationRange(zone)}</span>
                </a>
                {zone.belt && (
                  <a className={s.gateStop} href={`#${beltAnchor(zone.belt.n)}`}>
                    <span className={s.gateNum}>ด่าน {zone.belt.n}</span>
                    <span>{zone.belt.question}</span>
                  </a>
                )}
              </li>
            ))}
          </ol>

          <dl className={s.terms}>
            <div className={s.term}>
              <dt>สกิล</dt>
              <dd>
                สิ่งที่ฝึกได้ระหว่างทาง มี {skillCount} สกิล แบ่งเป็น {branches.length} กลุ่ม
              </dd>
            </div>
            <div className={s.term}>
              <dt>เลเวล</dt>
              <dd>
                บอกว่าทำสกิลนั้นได้ถึงไหน มี {fewestLevels} ถึง {mostLevels} เลเวล เมนเทอร์ให้เมื่อเห็นงานที่ทำจริง
              </dd>
            </div>
          </dl>

          <nav className={s.toc} aria-label="กลุ่มสกิล">
            <a className={s.tocHead} href={`#${SKILLS_ANCHOR}`}>
              สกิลทั้ง {branches.length} กลุ่ม
            </a>
            <span className={s.links}>
              {branches.map((branch) => (
                <a key={branch.id} className={s.chip} href={`#${branchAnchor(branch.id)}`}>
                  {branch.name}
                </a>
              ))}
            </span>
          </nav>
        </section>
      </div>

      <JumpBar zones={zones} branches={branches} />

      <div className={`${s.wrap} ${s.end}`}>
        {zones.map((zone) => (
          <ZoneSection key={zone.n} zone={zone} />
        ))}

        <section id={SKILLS_ANCHOR} className={s.skills} aria-labelledby="skills-title">
          <h2 id="skills-title" className={s.sectionTitle}>
            สกิลทั้งหมด
          </h2>
          <p className={s.sectionLead}>
            {skillCount} สกิล ใน {branches.length} กลุ่ม แต่ละสกิลบอกว่าคืออะไร ทำไมต้องมี และแต่ละเลเวลทำอะไรได้
          </p>
          {branches.map((branch) => (
            <BranchSection key={branch.id} branch={branch} />
          ))}
        </section>
      </div>
    </main>
  );
}

function JumpBar({ zones, branches }: { zones: CurriculumZone[]; branches: CurriculumBranch[] }) {
  return (
    <nav className={s.jump} aria-label="ไปที่">
      <div className={s.jumpRow}>
        {zones.map((zone) => (
          <a key={zone.n} href={`#${zoneAnchor(zone.n)}`} className={s.jumpLink}>
            <span className={s.dot} style={{ background: zoneColour(zone.n) }} aria-hidden="true" />
            {zone.name}
          </a>
        ))}
        <span className={s.jumpRule} aria-hidden="true" />
        <a href={`#${SKILLS_ANCHOR}`} className={`${s.jumpLink} ${s.jumpStrong}`}>
          สกิล
        </a>
        {branches.map((branch) => (
          <a key={branch.id} href={`#${branchAnchor(branch.id)}`} className={s.jumpLink}>
            {branch.name}
          </a>
        ))}
      </div>
    </nav>
  );
}

function ZoneSection({ zone }: { zone: CurriculumZone }) {
  const titleId = `${zoneAnchor(zone.n)}-title`;
  return (
    <>
      <section id={zoneAnchor(zone.n)} className={s.zone} aria-labelledby={titleId}>
        <div className={s.zoneHead}>
          <PlanetMark n={zone.n} size={40} className={s.planet} />
          <div>
            <p className={s.zoneSub}>
              ช่วงที่ {zone.n} · สถานี {stationRange(zone)}
            </p>
            <h2 id={titleId} className={s.zoneTitle}>
              {zone.name}
              {zone.gloss && <span className={s.zoneGloss}> {zone.gloss}</span>}
            </h2>
          </div>
        </div>
        {zone.stations.map((station) => (
          <StationBlock key={station.n} station={station} />
        ))}
      </section>
      {zone.belt && <BeltBlock belt={zone.belt} nextName={zone.nextName} />}
    </>
  );
}

function StationBlock({ station }: { station: Station }) {
  const skills = stationSkills(station);
  return (
    <article id={stationAnchor(station.n)} className={s.station}>
      <h3 className={s.stationTitle}>
        <span className={s.stationNum}>{station.n}</span>
        <span>{station.name}</span>
      </h3>
      <p className={s.soWhat}>
        <strong>{station.question}</strong> {station.soWhat}
      </p>
      <p className={s.label}>ผ่านเมื่อ</p>
      <ul className={s.checks}>
        {station.cleared.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className={s.label}>เราช่วยอะไร</p>
      <ul className={s.help}>
        <li>{station.seed.now}</li>
        <li>{station.seed.next}</li>
      </ul>
      {skills.length > 0 && (
        <p className={s.links}>
          <span className={s.inlineLabel}>ฝึกสกิล</span>
          {skills.map((skill) => (
            <a key={skill.id} className={s.chip} href={`#${skillAnchor(skill.id)}`}>
              {skill.name}
            </a>
          ))}
        </p>
      )}
    </article>
  );
}

function BeltBlock({ belt, nextName }: { belt: Belt; nextName?: string }) {
  const titleId = `${beltAnchor(belt.n)}-title`;
  return (
    <aside id={beltAnchor(belt.n)} className={s.belt} aria-labelledby={titleId}>
      <p className={s.beltPlace}>
        <BeltMark className={s.beltMark} />
        <span>
          ด่าน {belt.n} · {belt.place}
        </span>
      </p>
      <h3 id={titleId} className={s.beltQuestion}>
        {belt.question}
      </h3>
      <p className={s.gate}>
        <span className={s.inlineLabel}>{nextName ? `ไป${nextName}ได้เมื่อ` : "ผ่านได้เมื่อ"}</span> {belt.gate}
      </p>
    </aside>
  );
}

function BranchSection({ branch }: { branch: CurriculumBranch }) {
  const titleId = `${branchAnchor(branch.id)}-title`;
  return (
    <section id={branchAnchor(branch.id)} className={s.branch} aria-labelledby={titleId}>
      <h3 id={titleId} className={s.branchTitle}>
        {branch.name} <span className={s.en}>{branch.nameEn}</span>
      </h3>
      <p className={s.branchBlurb}>{branch.blurb}</p>
      {branch.skills.map((skill) => (
        <SkillBlock key={skill.id} skill={skill} />
      ))}
    </section>
  );
}

function SkillBlock({ skill }: { skill: Skill }) {
  const before = requiredSkills(skill);
  return (
    <article id={skillAnchor(skill.id)} className={s.skill}>
      <h4 className={s.skillTitle}>
        {skill.name} <span className={s.en}>{skill.nameEn}</span>
        {isCoreSkill(skill.id) && <span className={s.round}>รอบ 1</span>}
      </h4>
      {skill.what && <p className={s.what}>{skill.what}</p>}
      <p className={s.why}>{skill.why}</p>
      <SkillLevels levels={skill.levels}>
        {skill.stations.length > 0 && (
          <span>
            ฝึกที่สถานี{" "}
            {skill.stations.map((n, i) => (
              <span key={n}>
                {i > 0 && ", "}
                <a href={`#${stationAnchor(n)}`}>{n}</a>
              </span>
            ))}
          </span>
        )}
      </SkillLevels>
      {before.length > 0 && (
        <p className={s.meta}>
          ควรมีก่อน{" "}
          {before.map((sk, i) => (
            <span key={sk.id}>
              {i > 0 && ", "}
              <a href={`#${skillAnchor(sk.id)}`}>{sk.name}</a>
            </span>
          ))}
        </p>
      )}
      {skill.learn && skill.learn.length > 0 && (
        <p className={s.meta}>
          อ่านเพิ่ม{" "}
          {skill.learn.map((item, i) => (
            <span key={item.href}>
              {i > 0 && ", "}
              <Link href={item.href}>{item.label}</Link>
            </span>
          ))}
        </p>
      )}
    </article>
  );
}
