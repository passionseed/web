"use client";

import { useState } from "react";

import { RFW_PAGES } from "@/lib/shift/rfwFunnel";

import { RFW, maybeThaiDate, priceLine } from "./facts";
import { currentRfwSource, trackRfw } from "./rfwTrack";

/** The parent page link, tagged so the admin funnel can see parents arriving from a share. */
export function parentShareUrl(origin: string, source: string | undefined): string {
  const url = new URL(RFW_PAGES.parent, origin);
  url.searchParams.set("utm_source", source ?? "parent_share");
  url.searchParams.set("utm_medium", "parent_share");
  url.searchParams.set("utm_campaign", "rfw");
  return url.toString();
}

/** The message that goes with the link: facts only, from facts.ts. */
export function parentShareText(): string {
  const parts = [
    `${RFW.name} (SHIFT High) ของ PassionSeed`,
    `บ่มเพาะ ${RFW.weeks} สัปดาห์`,
    RFW.formatTh,
    RFW.startsOn && `เริ่ม ${maybeThaiDate(RFW.startsOn)}`,
    priceLine(RFW.priceBaht) && `ค่าเข้าร่วม ${priceLine(RFW.priceBaht)}${RFW.payTh ? ` ${RFW.payTh}` : ""}`,
  ].filter(Boolean);
  return `${parts.join(" · ")}\nรายละเอียดสำหรับผู้ปกครอง:`;
}

/**
 * Two ways to send the parent page on: LINE (where Thai parents are) and copy.
 * Parents usually pay, so this is on every thank-you screen.
 */
export function RfwParentShare({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  function link() {
    return parentShareUrl(window.location.origin, currentRfwSource());
  }

  function line() {
    trackRfw("parent_shared", "line", { once: false });
    const text = `${parentShareText()}\n${link()}`;
    window.open(`https://line.me/R/share?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  async function copy() {
    trackRfw("parent_shared", "copy", { once: false });
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-6 gap-y-3 ${className}`}>
      <button
        type="button"
        onClick={line}
        className="min-h-12 rounded-full bg-[#06c755] px-6 py-3 text-base font-semibold text-white"
      >
        ส่งรายละเอียดให้ผู้ปกครองทาง LINE
      </button>
      <button type="button" onClick={() => void copy()} className="min-h-12 text-base underline underline-offset-4">
        {copied ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์"}
      </button>
    </div>
  );
}
