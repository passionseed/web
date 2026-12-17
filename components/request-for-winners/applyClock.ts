"use client";

import { useEffect, useState } from "react";

import { RFW, maybeThaiDate } from "./facts";
import { daysLeftToApply } from "./journey";

/** "ปิดรับสมัคร ส. 19 ธ.ค. 2569 · เหลืออีก 5 วัน", or "วันนี้วันสุดท้าย" on the day. Nothing when there is no closing day. */
export function deadlineLine(now: Date, closesOn = RFW.closesOn): string | null {
  const closes = maybeThaiDate(closesOn);
  if (!closes) return null;
  const left = daysLeftToApply(now, closesOn);
  if (left === null) return `ปิดรับสมัครแล้ว ${closes}`;
  if (left === 1) return `ปิดรับสมัคร ${closes} · วันนี้วันสุดท้าย`;
  return `ปิดรับสมัคร ${closes} · เหลืออีก ${left} วัน`;
}

/**
 * Today on the reader's clock. The page is built ahead of time, so the first
 * paint can carry the build day's count; this corrects it once it loads.
 */
export function useApplyClock(): { deadline: string | null; closed: boolean } {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  const closes = maybeThaiDate(RFW.closesOn);
  if (!now) return { deadline: closes ? `ปิดรับสมัคร ${closes}` : null, closed: false };
  return { deadline: deadlineLine(now), closed: RFW.closesOn !== null && daysLeftToApply(now) === null };
}
