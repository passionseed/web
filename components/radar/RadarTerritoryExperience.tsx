"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";

import { BackLink } from "@/components/site/BackLink";
import reading from "@/components/site/reading.module.css";
import { recordRadarPathIntent } from "@/lib/supabase/radar";
import type {
  Territory,
  TerritoryProfession,
  TerritorySkillRef,
  TerritoryStartOption,
} from "@/lib/radar/territory";
import styles from "./radarPages.module.css";

type Reaction = "interested" | "not-for-me";

const REACTION_LABEL: Record<Reaction, string> = {
  interested: "อยากรู้เพิ่ม",
  "not-for-me": "ไม่ใช่แนวเรา",
};

function SkillLinks({ label, skills }: { label: string; skills: TerritorySkillRef[] }) {
  if (skills.length === 0) return null;

  return (
    <div className={styles.skills}>
      <p>{label}</p>
      <div>
        {skills.map((skill) => (
          <Link key={skill.id} href={`/radar/skills/${skill.slug}`} className="site-link">
            {skill.name_th}
          </Link>
        ))}
      </div>
    </div>
  );
}

function FantasyReality({ fantasy, reality }: { fantasy: string | null; reality: string | null }) {
  if (!fantasy && !reality) return null;

  return (
    <dl className={styles.contrast}>
      {fantasy && (
        <div>
          <dt>ภาพที่คิดไว้</dt>
          <dd>{fantasy}</dd>
        </div>
      )}
      {reality && (
        <div>
          <dt>งานจริง</dt>
          <dd>{reality}</dd>
        </div>
      )}
    </dl>
  );
}

function ReactionRow({
  profession,
  territoryKey,
  lead = false,
}: {
  profession: TerritoryProfession;
  territoryKey: string;
  /** The white button: only in the job the student has open. */
  lead?: boolean;
}) {
  const [recorded, setRecorded] = useState<Reaction | null>(null);

  const react = useCallback(
    async (reaction: Reaction) => {
      setRecorded(reaction);
      try {
        const result = await recordRadarPathIntent({
          fieldSlug: profession.slug,
          fieldId: profession.id,
          pathSlug: `territory:${territoryKey}:${reaction}`,
          buttonLabel: REACTION_LABEL[reaction],
        });
        if (result === "failed") setRecorded(null);
      } catch (error) {
        console.error("Error recording radar territory reaction:", error);
        setRecorded(null);
      }
    },
    [profession.id, profession.slug, territoryKey]
  );

  if (recorded) {
    return (
      <div className={styles.answers}>
        <p className={styles.recorded} role="status">
          <Check aria-hidden="true" />
          {recorded === "interested" ? "บันทึกว่าสนใจแล้ว" : "บันทึกแล้ว จะไม่ดันงานแนวนี้ให้อีก"}
        </p>
      </div>
    );
  }

  return (
    <div className={styles.answers}>
      <button
        type="button"
        onClick={() => void react("interested")}
        className={lead ? "site-button" : "site-button-ghost"}
      >
        {REACTION_LABEL.interested}
      </button>
      <button type="button" onClick={() => void react("not-for-me")} className="site-link">
        {REACTION_LABEL["not-for-me"]}
      </button>
    </div>
  );
}

/**
 * One profession, collapsed to a scannable row and expanded on demand.
 *
 * Density is the message here: the payload of this territory is "look how many
 * jobs exist that you have never heard of", which only lands if many are
 * visible at once. So the collapsed row carries just enough to spark — emoji,
 * name, and the one-line hook from `tagline_th` — and everything else waits
 * behind a tap.
 */
function ProfessionRow({
  profession,
  territoryKey,
  isOpen,
  onToggle,
}: {
  profession: TerritoryProfession;
  territoryKey: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const panelId = `profession-panel-${profession.slug}`;

  return (
    <article>
      <h2>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          aria-controls={panelId}
          className={`${reading.row} ${styles.job}`}
        >
          <span className={styles.emoji} aria-hidden>
            {profession.emoji}
          </span>
          <span className={reading.rowBody}>
            <span className={reading.rowTitle} data-name>
              {profession.name_th}
            </span>
            {profession.tagline_th && <span className={reading.rowMeta}>{profession.tagline_th}</span>}
          </span>
          <ChevronDown className={styles.chevron} aria-hidden />
        </button>
      </h2>

      <div id={panelId} className={styles.panel} data-open={isOpen} inert={!isOpen}>
        <div>
          <div className={styles.panelBody}>
            <p className={styles.reveal}>{profession.copy.reveal_th}</p>
            <FantasyReality fantasy={profession.copy.fantasy_th} reality={profession.copy.reality_th} />
            {profession.copy.sits_th && <p className={styles.note}>{profession.copy.sits_th}</p>}
            <SkillLinks label="เก่งจากทักษะอะไร" skills={profession.skills} />
            <ReactionRow profession={profession} territoryKey={territoryKey} lead />
          </div>
        </div>
      </div>
    </article>
  );
}

function CompositeSection({
  profession,
  territoryKey,
  partCount,
}: {
  profession: TerritoryProfession;
  territoryKey: string;
  partCount: number;
}) {
  return (
    <section className={reading.section}>
      <h2 className={reading.h2}>แล้ว &ldquo;{profession.name_th}&rdquo; อยู่ตรงไหน</h2>
      <p className={`${reading.text} ${styles.reveal}`}>{profession.copy.reveal_th}</p>
      <FantasyReality fantasy={profession.copy.fantasy_th} reality={profession.copy.reality_th} />
      <p className={styles.note}>
        ไม่ใช่ตำแหน่งที่สมัครได้ มันคือการที่ {partCount} งานข้างบนไม่มีใครทำแทน
        เลยต้องเรียนรู้ทั้งหมดจากการลงมือ ไม่ใช่จากการอ่าน
      </p>
      <SkillLinks label="ทักษะที่ต้องมีครบ" skills={profession.skills} />
      <ReactionRow profession={profession} territoryKey={territoryKey} />
    </section>
  );
}

function StartHere({ options }: { options: TerritoryStartOption[] }) {
  if (options.length === 0) return null;

  return (
    <section className={reading.section}>
      <h2 className={reading.h2}>อยากลองของจริง</h2>
      <ul className={reading.rows}>
        {options.map((option) => {
          const href = option.destination_url ?? option.destination_ref;
          if (!href) return null;

          const body = (
            <>
              <span className={reading.rowBody}>
                <span className={reading.rowTitle}>{option.title_th}</span>
                <span className={reading.rowMeta}>{option.provider ?? option.kind}</span>
                {option.summary_th && <span className={reading.rowText}>{option.summary_th}</span>}
              </span>
              <ArrowRight className={reading.arrow} aria-hidden="true" />
            </>
          );

          return (
            <li key={option.id}>
              {option.destination_url ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className={reading.row}>
                  {body}
                </a>
              ) : (
                <Link href={href} className={reading.row}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RadarTerritoryExperience({ territory }: { territory: Territory }) {
  const { professions, composite, skills, startOptions } = territory;
  // Single-open accordion: two expanded rows push the rest off-screen and the
  // list stops being scannable, which is the only reason this layout exists.
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  return (
    <div className={reading.page}>
      <BackLink href="/radar">Career Radar</BackLink>
      <h1 className={reading.title}>{territory.label_th}</h1>
      <p className={reading.lede}>
        {professions.length} งานที่ทำให้ธุรกิจมีเงินเข้า แตะอันที่สะดุดตาเพื่อดูว่างานจริงเป็นยังไง
      </p>

      <div className={reading.rows}>
        {professions.map((profession) => (
          <ProfessionRow
            key={profession.id}
            profession={profession}
            territoryKey={territory.key}
            isOpen={openSlug === profession.slug}
            onToggle={() => setOpenSlug((current) => (current === profession.slug ? null : profession.slug))}
          />
        ))}
      </div>

      {composite && (
        <CompositeSection profession={composite} territoryKey={territory.key} partCount={professions.length} />
      )}

      <StartHere options={startOptions} />

      {skills.length > 0 && (
        <section className={reading.section}>
          <h2 className={reading.h2}>ทักษะที่วิ่งข้ามทุกงานข้างบน</h2>
          <ul className={reading.rows}>
            {skills.map((skill) => (
              <li key={skill.id}>
                <Link href={`/radar/skills/${skill.slug}`} className={reading.row}>
                  <span className={reading.rowBody}>
                    <span className={reading.rowTitle}>{skill.name_th}</span>
                    {skill.description_th && <span className={reading.rowText}>{skill.description_th}</span>}
                  </span>
                  <ArrowRight className={reading.arrow} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
