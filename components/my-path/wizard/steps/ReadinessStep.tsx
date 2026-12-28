"use client";

import { Briefcase, Check, Compass, Rocket } from "lucide-react";

import styles from "../wizard.module.css";

export type ReadinessLevel = "exploration" | "hands_on" | "talent";

export interface ReadinessStepProps {
  value?: ReadinessLevel | null;
  onChange?: (value: ReadinessLevel) => void;
  onSelect?: (value: ReadinessLevel) => void;
}

interface ReadinessOption {
  id: ReadinessLevel;
  title: string;
  description: string;
  icon: typeof Compass;
  badge?: string;
}

const READINESS_OPTIONS: ReadinessOption[] = [
  {
    id: "exploration",
    title: "ค้นหาทิศทางก่อน",
    description: "ยังไม่แน่ใจ อยากลองค้นหาสำรวจสายอาชีพก่อน",
    icon: Compass,
  },
  {
    id: "hands_on",
    title: "เริ่มทำโปรเจคลงลึก",
    description:
      "มีเป้าหมายชัดเจน อยากทำโปรเจกต์จริงลงลึก พร้อมส่งพอร์ต TCAS",
    icon: Rocket,
    badge: "ปรึกษาฟรี",
  },
  {
    id: "talent",
    title: "รับงานจริงจากพาร์ตเนอร์",
    description:
      "สมัครเป็น Talent สร้างโปรไฟล์ รับงานฟรีแลนซ์/งานจริงจากพาร์ตเนอร์ในอุตสาหกรรม",
    icon: Briefcase,
    badge: "Talent",
  },
];

export function ReadinessStep({
  value,
  onChange,
  onSelect,
}: ReadinessStepProps) {
  const handleSelect = (selectedId: ReadinessLevel) => {
    onChange?.(selectedId);
    if (onSelect && onSelect !== onChange) {
      onSelect(selectedId);
    }
  };

  return (
    <section aria-labelledby="readiness-heading">
      <h1 id="readiness-heading" className={styles.title}>
        ตอนนี้คุณอยู่ในช่วงไหนของการเรียนรู้?
      </h1>

      <div
        className={styles.options}
        role="radiogroup"
        aria-label="ตอนนี้คุณอยู่ในช่วงไหนของการเรียนรู้?"
      >
        {READINESS_OPTIONS.map((option) => {
          const Icon = option.icon;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={value === option.id}
              onClick={() => handleSelect(option.id)}
              className={styles.option}
            >
              <Icon aria-hidden="true" />
              <span className={styles.optionBody}>
                <span className={styles.optionTitle}>{option.title}</span>
                <span className={styles.optionText}>{option.description}</span>
                {option.badge && <span className={styles.note}>{option.badge}</span>}
              </span>
              <span className={styles.tick} aria-hidden="true">
                <Check />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
