"use client";

import { Briefcase, Check, Compass, GraduationCap, Trophy } from "lucide-react";

import { MISSION_GOAL_OPTIONS, type MissionGoal } from "@/lib/my-path/mission-plan";
import styles from "./wizard.module.css";

const GOAL_ICONS: Record<MissionGoal, typeof GraduationCap> = {
  university: GraduationCap,
  job: Briefcase,
  scholarship: Trophy,
  exploring: Compass,
};

const TIMELINE_OPTIONS = [2, 3, 4];

interface StepGoalProps {
  goal: MissionGoal | null;
  timelineMonths: number;
  onSelectGoal: (goal: MissionGoal) => void;
  onSelectTimeline: (months: number) => void;
}

export function StepGoal({
  goal,
  timelineMonths,
  onSelectGoal,
  onSelectTimeline,
}: StepGoalProps) {
  return (
    <section aria-labelledby="goal-heading">
      <h1 id="goal-heading" className={styles.title}>
        ล็อกเป้าหมายของคุณ
      </h1>
      <p className={styles.lede}>เปลี่ยนใจภายหลังได้เสมอ แต่ตอนนี้เลือกอันเดียวให้คม</p>

      <div className={styles.options} role="radiogroup" aria-label="เป้าหมาย">
        {MISSION_GOAL_OPTIONS.map((option) => {
          const Icon = GOAL_ICONS[option.id];
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={goal === option.id}
              onClick={() => onSelectGoal(option.id)}
              className={styles.option}
            >
              <Icon aria-hidden="true" />
              <span className={styles.optionBody}>
                <span className={styles.optionTitle}>{option.title}</span>
                <span className={styles.optionText}>{option.detail}</span>
              </span>
              <span className={styles.tick} aria-hidden="true">
                <Check />
              </span>
            </button>
          );
        })}
      </div>

      <h2 className={`${styles.h2} mt-10`}>อยากเห็นผลในกี่เดือน?</h2>
      <div className={`${styles.pills} !mt-4`} role="radiogroup" aria-label="ไทม์ไลน์">
        {TIMELINE_OPTIONS.map((months) => (
          <button
            key={months}
            type="button"
            role="radio"
            aria-checked={timelineMonths === months}
            onClick={() => onSelectTimeline(months)}
            className={styles.pill}
          >
            {months} เดือน
          </button>
        ))}
      </div>
    </section>
  );
}
