"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Plus, X } from "lucide-react";

import reading from "@/components/site/reading.module.css";
import type { CareerPreview } from "@/lib/my-path/radar-content";
import styles from "./wizard.module.css";

interface StepInterestsProps {
  careers: CareerPreview[];
  savedSlugs: string[];
  maxSelections: number;
  onToggle: (slug: string) => void;
  customInterest: string;
  onCustomInterestChange: (value: string) => void;
  onCustomInterestCommit?: (value?: string) => void;
}

export function StepInterests({
  careers,
  savedSlugs,
  maxSelections,
  onToggle,
  customInterest,
  onCustomInterestChange,
  onCustomInterestCommit,
}: StepInterestsProps) {
  const isFull = savedSlugs.length >= maxSelections;
  const [isWritingCustom, setIsWritingCustom] = useState(false);
  const hasCustomInterest = customInterest.trim().length > 0;

  function finishWriting() {
    onCustomInterestCommit?.();
    setIsWritingCustom(false);
  }

  return (
    <section aria-labelledby="interests-heading">
      <h1 id="interests-heading" className={styles.title}>
        อะไรจุดไฟในตัวคุณ
      </h1>
      <p className={styles.lede}>เลือกได้หลายอัน (สูงสุด {maxSelections}) หรือเขียนเองก็ได้</p>

      <div className={styles.pills} role="group" aria-label="เลือกสิ่งที่สนใจ">
        {careers.map((career) => {
          const selected = savedSlugs.includes(career.slug);
          return (
            <button
              key={career.slug}
              type="button"
              onClick={() => onToggle(career.slug)}
              disabled={!selected && isFull}
              aria-pressed={selected}
              className={styles.pill}
            >
              {selected && <Check aria-hidden="true" />}
              {career.titleTh}
            </button>
          );
        })}

        {/* Write-in chip: "+ เขียนเอง" expands into an inline input; once
            written it sits in the row as a selected chip. */}
        {isWritingCustom ? (
          <input
            autoFocus
            value={customInterest}
            onChange={(event) => onCustomInterestChange(event.target.value)}
            onBlur={finishWriting}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                finishWriting();
              }
            }}
            maxLength={80}
            placeholder="พิมพ์สิ่งที่จุดไฟคุณ…"
            aria-label="เขียนสิ่งที่จุดไฟในตัวคุณเอง"
            className={styles.pill}
          />
        ) : hasCustomInterest ? (
          <span className={`${styles.pill} ${styles.pillWritten}`}>
            <button type="button" onClick={() => setIsWritingCustom(true)} aria-pressed="true" title="แก้ไข">
              <Check aria-hidden="true" />
              {customInterest}
            </button>
            <button
              type="button"
              onClick={() => {
                onCustomInterestChange("");
                onCustomInterestCommit?.("");
              }}
              aria-label="ลบสิ่งที่เขียนเอง"
            >
              <X aria-hidden="true" />
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setIsWritingCustom(true)} className={styles.pill}>
            <Plus aria-hidden="true" />
            เขียนเอง
          </button>
        )}
      </div>

      <div className={`${reading.rows} !mt-10 border-t border-[var(--site-hair)]`}>
        <Link href="/radar?from=plan" className={reading.row}>
          <span className={reading.rowBody}>
            <span className={reading.rowTitle}>เปิด Radar สำรวจทุกเส้นทาง</span>
            <span className={reading.rowText}>
              อ่านให้ลึกทีละสาย แล้วกด &quot;สนใจ&quot; กลับมาที่แผนได้ทุกเมื่อ
            </span>
          </span>
          <ArrowRight className={reading.arrow} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
