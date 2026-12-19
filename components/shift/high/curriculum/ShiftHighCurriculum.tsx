import Link from "next/link";

import { highAnuphan, highTrirong } from "@/components/shift/high/fonts";
import type { Belt, Skill, Station } from "@/lib/content/shift-high";

import {
  beltAnchor,
  branchAnchor,
  curriculumBranches,
  curriculumZones,
  requiredSkills,
  skillAnchor,
  SKILLS_ANCHOR,
  stationAnchor,
  stationSkills,
  zoneAnchor,
  type CurriculumBranch,
  type CurriculumZone,
} from "./outline";
import { BeltMark, PlanetMark, zoneColour } from "./PlanetMark";
import s from "./curriculum.module.css";

/**
 * The whole SHIFT High curriculum in one calm scroll: every zone, station, belt and skill level open,
 * nothing behind a tap. A companion to the animated map at /shift-high/map.
 * `inSite`: inside SiteChrome, whose floating header carries the logo, so the top row starts below it
 * and Shift[High] becomes a small link back.
 */
export function ShiftHighCurriculum({ inSite = false }: { inSite?: boolean }) {
  const zones = curriculumZones();
  const branches = curriculumBranches();
  const skillCount = branches.reduce((sum, b) => sum + b.skills.length, 0);
  const stationCount = zones.reduce((sum, z) => sum + z.stations.length, 0);

  return (
    <main className={`${s.page} ${highAnuphan.variable} ${highTrirong.variable}`}>
      <div className={s.stars} aria-hidden="true" />
      <div className={s.light} aria-hidden="true" />
      <div className={s.wrap} style={inSite ? { paddingTop: "calc(var(--site-nav-h) + 12px)" } : undefined}>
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
        <h1 className={s.title}>หลักสูตรทั้งหมด</h1>
        <p className={s.lead}>
          {zones.length} ดาว {stationCount} สถานี {skillCount} สกิล เปิดไว้ครบทุกข้อ อ่านไล่ลงมาได้เลย
        </p>
      </div>

      <JumpBar zones={zones} branches={branches} />

      <div className={`${s.wrap} ${s.end}`}>
        {zones.map((zone) => (
          <ZoneSection key={zone.n} zone={zone} />
        ))}

        <section id={SKILLS_ANCHOR} className={s.skills} aria-labelledby="skills-title">
          <h2 id="skills-title" className={s.skillsTitle}>
            สกิลทั้งหมด
          </h2>
          <p className={s.lead}>
            {skillCount} สกิล ใน {branches.length} สาย ทุกเลเวลบอกว่าทำอะไรได้ และเมนเทอร์ต้องเห็นอะไร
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
  const first = zone.stations[0]?.n;
  const last = zone.stations[zone.stations.length - 1]?.n;
  return (
    <>
      <section id={zoneAnchor(zone.n)} className={s.zone} aria-labelledby={`${zoneAnchor(zone.n)}-title`}>
        <div className={s.zoneHead}>
          <PlanetMark n={zone.n} size={44} className={s.planet} />
          <div>
            <h2 id={`${zoneAnchor(zone.n)}-title`} className={s.zoneTitle}>
              {zone.name}
            </h2>
            {first !== undefined && (
              <p className={s.zoneSub}>
                ดาว {zone.n} · สถานี {first === last ? first : `${first} ถึง ${last}`}
              </p>
            )}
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
        <span>{station.question}</span>
      </h3>
      <p className={s.soWhat}>{station.soWhat}</p>
      <dl className={s.facts}>
        <dt>เมนเทอร์จะถาม</dt>
        <dd className={s.ask}>{station.mentorAsks}</dd>
        <dt>ผ่านเมื่อ</dt>
        <dd>
          <ul className={s.checks}>
            {station.cleared.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </dd>
        {skills.length > 0 && (
          <>
            <dt>ฝึกสกิล</dt>
            <dd>
              <SkillLinks skills={skills} />
            </dd>
          </>
        )}
      </dl>
    </article>
  );
}

function BeltBlock({ belt, nextName }: { belt: Belt; nextName?: string }) {
  return (
    <aside id={beltAnchor(belt.n)} className={s.belt} aria-labelledby={`${beltAnchor(belt.n)}-title`}>
      <p className={s.beltPlace}>
        <BeltMark className={s.beltMark} />
        <span>
          {belt.place} <span className={s.en}>{belt.placeEn}</span>
        </span>
      </p>
      <h3 id={`${beltAnchor(belt.n)}-title`} className={s.beltQuestion}>
        {belt.question}
      </h3>
      <dl className={s.facts}>
        <dt>{nextName ? `ผ่านไป${nextName}ได้เมื่อ` : "ผ่านได้เมื่อ"}</dt>
        <dd className={s.gate}>{belt.gate}</dd>
      </dl>
    </aside>
  );
}

function BranchSection({ branch }: { branch: CurriculumBranch }) {
  return (
    <section id={branchAnchor(branch.id)} className={s.branch} aria-labelledby={`${branchAnchor(branch.id)}-title`}>
      <h3 id={`${branchAnchor(branch.id)}-title`} className={s.branchTitle}>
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
  const maxLevel = skill.levels[skill.levels.length - 1]?.level;
  return (
    <article id={skillAnchor(skill.id)} className={s.skill}>
      <h4 className={s.skillTitle}>
        {skill.name} <span className={s.en}>{skill.nameEn}</span>
      </h4>
      <p className={s.soWhat}>{skill.why}</p>
      <dl className={s.facts}>
        <dt>เมนเทอร์จะถาม</dt>
        <dd className={s.ask}>{skill.mentorAsks}</dd>
        {skill.stations.length > 0 && (
          <>
            <dt>ฝึกที่สถานี</dt>
            <dd className={s.links}>
              {skill.stations.map((n) => (
                <a key={n} className={s.chip} href={`#${stationAnchor(n)}`}>
                  {n}
                </a>
              ))}
            </dd>
          </>
        )}
        {before.length > 0 && (
          <>
            <dt>ควรมีก่อน</dt>
            <dd>
              <SkillLinks skills={before} />
            </dd>
          </>
        )}
        {skill.learn && skill.learn.length > 0 && (
          <>
            <dt>อ่านเพิ่ม</dt>
            <dd className={s.learn}>
              {skill.learn.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </dd>
          </>
        )}
      </dl>
      <ol className={s.levels}>
        {skill.levels.map((lv) => (
          <li key={lv.level} className={s.level}>
            <p className={s.levelHead}>
              <span className={s.lv}>Lv{lv.level}</span>
              <span className={s.levelTitle}>{lv.title}</span>
              {lv.level === maxLevel && skill.levels.length > 1 && <span className={s.max}>Max</span>}
            </p>
            <p className={s.canDo}>{lv.canDo}</p>
            <p className={s.evidence}>
              <span className={s.evidenceLabel}>เมนเทอร์ต้องเห็น</span> {lv.evidence}
            </p>
          </li>
        ))}
      </ol>
    </article>
  );
}

function SkillLinks({ skills }: { skills: Skill[] }) {
  return (
    <span className={s.links}>
      {skills.map((skill) => (
        <a key={skill.id} className={s.chip} href={`#${skillAnchor(skill.id)}`}>
          {skill.name}
        </a>
      ))}
    </span>
  );
}
