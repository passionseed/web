"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, ExternalLink } from "lucide-react";

import reading from "@/components/site/reading.module.css";
import { recordRadarStartOptionInterest } from "@/lib/supabase/radar";
import type { RadarStartOption } from "./RadarSkillExperience";
import styles from "./radarPages.module.css";

type Answer = "interested" | "not_interested";

/** What to try for one skill, as plain rows. The career decks keep their own swipe tiles. */
export function SkillStartOptions({ options }: { options: RadarStartOption[] }) {
  if (options.length === 0) return null;
  return (
    <section className={reading.section}>
      <h2 className={reading.h2}>ไม่ต้องรอจบมหาวิทยาลัย</h2>
      <div className={reading.rows}>
        {options.map((option, index) => (
          <StartOption key={option.id} option={option} lead={index === 0} />
        ))}
      </div>
    </section>
  );
}

function StartOption({ option, lead }: { option: RadarStartOption; lead: boolean }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const details = [option.provider, option.metadata.duration, option.metadata.cost].filter(
    (value): value is string => typeof value === "string" && value !== "",
  );
  const button = lead ? "site-button" : "site-button-ghost";
  const opened = () => void recordRadarStartOptionInterest(option.id, "opened", null);
  const say = async (next: Answer) => {
    await recordRadarStartOptionInterest(option.id, next, null);
    setAnswer(next);
  };

  return (
    <article className={styles.option}>
      <h3 className={reading.rowTitle}>{option.title_th}</h3>
      {details.length > 0 && <p className={reading.rowMeta}>{details.join(" · ")}</p>}
      {option.summary_th && <p className={reading.rowText}>{option.summary_th}</p>}
      <div className={styles.answers}>
        {option.destination_url ? (
          <a href={option.destination_url} target="_blank" rel="noopener noreferrer" onClick={opened} className={button}>
            เปิดดู <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        ) : option.destination_ref ? (
          <Link href={option.destination_ref} onClick={opened} className={button}>
            เริ่มลอง <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
        {answer ? (
          <p className={styles.recorded} role="status">
            <Check aria-hidden="true" />
            {answer === "interested" ? "สนใจแล้ว" : "บันทึกแล้ว"}
          </p>
        ) : (
          <>
            <button type="button" onClick={() => void say("interested")} className="site-button-ghost">
              บอกว่าสนใจ
            </button>
            <button type="button" onClick={() => void say("not_interested")} className="site-link">
              ไม่สนใจลอง
            </button>
          </>
        )}
      </div>
    </article>
  );
}
