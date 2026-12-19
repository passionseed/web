"use client";

import { useState, useTransition } from "react";

import { setMyTreeVisibility } from "@/app/shift-high/actions";
import type { TreeVisibility } from "@/lib/supabase/shift-high-skills";

import s from "./map.module.css";

const OPTIONS: { value: TreeVisibility; label: string }[] = [
  { value: "mentors", label: "เฉพาะฉันกับเมนเทอร์" },
  { value: "link", label: "ใครมีลิงก์ก็ดูได้" },
];

/** The student picks who may see their skill tree; with "link" they can copy their share link. */
export function PrivacyPicker({ userId, initial }: { userId: string; initial: TreeVisibility }) {
  const [value, setValue] = useState<TreeVisibility>(initial);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function pick(next: TreeVisibility) {
    if (next === value) return;
    const previous = value;
    setValue(next);
    start(async () => {
      setError(null);
      const result = await setMyTreeVisibility(next);
      if (!result.ok) {
        setValue(previous);
        setError(result.error);
      }
    });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/shift-high/u/${userId}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError("คัดลอกไม่ได้ ลองกดค้างที่ลิงก์ในแถบที่อยู่แทนนะ");
    }
  }

  return (
    <div className={s.privacy}>
      <span className={s.privacyLabel}>ใครดูสกิลของฉันได้</span>
      <div className={s.segmented} role="radiogroup" aria-label="ใครดูสกิลของฉันได้">
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            role="radio"
            aria-checked={value === o.value}
            className={s.segment}
            data-on={value === o.value ? "true" : "false"}
            disabled={pending}
            onClick={() => pick(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
      {value === "link" && (
        <button className={`${s.btn} ${s.ghost} ${s.small}`} onClick={copy}>
          {copied ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
        </button>
      )}
      {error && <p className={s.error}>{error}</p>}
    </div>
  );
}
