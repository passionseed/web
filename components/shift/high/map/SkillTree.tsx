"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { grantSkill, revokeSkill } from "@/app/shift-high/actions";
import { BRANCHES, SKILLS, skillById } from "@/lib/content/shift-high";
import type { Skill } from "@/lib/content/shift-high/types";
import { currentLevels, EVIDENCE_MAX, type SkillGrant } from "@/lib/shift-high/progress";

import s from "./map.module.css";

type Props = {
  grants: SkillGrant[];
  /** Set on the mentor page: shows grant and revoke controls for this student. */
  studentId?: string;
};

function Pips({ skill, level }: { skill: Skill; level: number }) {
  return (
    <span className={s.pips} aria-label={`เลเวล ${level} จาก ${skill.levels.length}`}>
      {skill.levels.map((l) => (
        <span key={l.level} className={s.pip} data-on={l.level <= level ? "true" : "false"} />
      ))}
      {level === skill.levels.length && <span className={s.max}>MAX</span>}
    </span>
  );
}

function GrantForm({ studentId, skill, level }: { studentId: string; skill: Skill; level: number }) {
  const [evidence, setEvidence] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const submit = () =>
    start(async () => {
      setError(null);
      const result = await grantSkill({ studentId, skillId: skill.id, level, evidence });
      if (result.ok) setEvidence("");
      else setError(result.error);
    });
  return (
    <div>
      <div className={s.grantRow}>
        <input
          className={s.input}
          value={evidence}
          maxLength={EVIDENCE_MAX}
          placeholder="เห็นหลักฐานอะไร เช่น ลิงก์ ตัวเลข คำพูด (ไม่ใส่ชื่อคน)"
          onChange={(e) => setEvidence(e.target.value)}
        />
        <button className={`${s.btn} ${s.small}`} disabled={pending || !evidence.trim()} onClick={submit}>
          {`ให้ Lv${level}`}
        </button>
      </div>
      {error && <p className={s.error}>{error}</p>}
    </div>
  );
}

function RevokeButton({ studentId, grantId }: { studentId: string; grantId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const revoke = () =>
    start(async () => {
      setError(null);
      const result = await revokeSkill({ studentId, grantId });
      if (!result.ok) setError(result.error);
    });
  return (
    <>
      <button className={`${s.btn} ${s.ghost} ${s.small}`} disabled={pending} onClick={revoke}>
        ถอนเลเวลนี้
      </button>
      {error && <p className={s.error}>{error}</p>}
    </>
  );
}

function SkillRow({ skill, level, grants, studentId }: { skill: Skill; level: number; grants: SkillGrant[]; studentId?: string }) {
  const byLevel = new Map(grants.filter((g) => g.skillId === skill.id).map((g) => [g.level, g]));
  return (
    <details className={s.skill} id={skill.id}>
      <summary>
        <span>
          <span className={s.skillName}>{skill.name}</span>
          <span className={s.skillEn}>{skill.nameEn}</span>
        </span>
        <Pips skill={skill} level={level} />
      </summary>
      <div className={s.skillBody}>
        <p className={s.p}>{skill.why}</p>

        <p className={s.label}>เมนเทอร์จะถามว่า</p>
        <p className={s.ask}>“{skill.mentorAsks}”</p>

        <ol className={s.levels}>
          {skill.levels.map((l) => {
            const grant = byLevel.get(l.level);
            return (
              <li key={l.level} className={s.level} data-on={l.level <= level ? "true" : "false"}>
                <span className={s.lv}>{l.level === skill.levels.length ? "MAX" : `Lv${l.level}`}</span>
                <div>
                  <p className={s.levelTitle}>{l.title}</p>
                  <p className={s.levelText}>{l.canDo}</p>
                  <p className={s.levelText}>{`เมนเทอร์ต้องเห็น: ${l.evidence}`}</p>
                  {studentId && grant && (
                    <>
                      <p className={s.note}>{`ได้แล้ว · ${grant.evidence}`}</p>
                      <RevokeButton studentId={studentId} grantId={grant.id} />
                    </>
                  )}
                  {studentId && !grant && <GrantForm studentId={studentId} skill={skill} level={l.level} />}
                </div>
              </li>
            );
          })}
        </ol>

        {skill.requires?.length ? (
          <>
            <p className={s.label}>ควรมีก่อน</p>
            <div className={s.chips}>
              {skill.requires.map((id) => (
                <a key={id} className={s.chip} href={`#${id}`}>
                  {skillById(id)?.name ?? id}
                </a>
              ))}
            </div>
          </>
        ) : null}

        {skill.learn?.length ? (
          <>
            <p className={s.label}>เรียนต่อ</p>
            <div className={s.chips}>
              {skill.learn.map((l) => (
                <Link key={l.href} className={s.chip} href={l.href}>
                  {l.label}
                </Link>
              ))}
            </div>
          </>
        ) : null}

        {skill.stations.length > 0 && (
          <p className={s.note}>{`ฝึกได้ที่สถานี ${skill.stations.join(" · ")} บนแผนที่`}</p>
        )}
      </div>
    </details>
  );
}

export function SkillTree({ grants, studentId }: Props) {
  const levels = currentLevels(grants);
  const total = [...levels.values()].reduce((a, b) => a + b, 0);
  return (
    <>
      <p className={s.note}>{`เลเวลรวม ${total} · ${levels.size} จาก ${SKILLS.length} สกิล`}</p>
      {BRANCHES.map((branch) => (
        <section key={branch.id} className={s.branch}>
          <div className={s.branchHead}>
            <h2 className={s.branchName}>{branch.name}</h2>
            <p className={s.branchBlurb}>{branch.blurb}</p>
          </div>
          {SKILLS.filter((sk) => sk.branch === branch.id).map((skill) => (
            <SkillRow
              key={skill.id}
              skill={skill}
              level={levels.get(skill.id) ?? 0}
              grants={grants}
              studentId={studentId}
            />
          ))}
        </section>
      ))}
    </>
  );
}
