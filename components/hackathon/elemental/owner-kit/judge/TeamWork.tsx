"use client";

import { useState } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import type { JudgeTeam } from "@/lib/hackathon/elemental/final-score";

import { RULE, Tag } from "../kit-ui";
import { FOCUS, fine, soft } from "./ui";

const LONG = 220;

/**
 * Who is pitching and what they handed in. The team is heard live on Meet, so
 * the hand-in stays short here: title, the two links and the description
 * folded after a few lines.
 */
export function TeamWork({ team, n, of, accent, elementTh }: { team: JudgeTeam; n: number; of: number; accent: string; elementTh: string }) {
  const [more, setMore] = useState(false);
  const { work } = team;
  const handedIn = Boolean(work.title || work.clipUrl || work.description || work.prototypeUrl);
  const long = (work.description?.length ?? 0) > LONG;

  return (
    <header>
      <div className="flex items-baseline justify-between gap-4">
        <p style={{ fontFamily: EL_FONT.mono, fontSize: 14, ...fine }}>
          ลำดับ {n} จาก {of}
        </p>
        <Tag color={accent}>{elementTh}</Tag>
      </div>
      <h2 className="mt-1 break-words text-[30px] leading-[1.2] sm:text-[34px]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {team.label}
      </h2>
      {work.title && (
        <p className="mt-1 text-[18px]" style={{ fontWeight: 500 }}>
          {work.title}
        </p>
      )}

      {handedIn ? (
        <>
          {(work.clipUrl || work.prototypeUrl) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {work.clipUrl && (
                <a href={work.clipUrl} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center px-4 text-[16px] ${FOCUS}`} style={{ border: `1px solid ${accent}`, color: EL.cream }}>
                  ดูคลิป ↗
                </a>
              )}
              {work.prototypeUrl && (
                <a href={work.prototypeUrl} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center px-4 text-[16px] ${FOCUS}`} style={{ border: RULE, color: EL.cream }}>
                  ลองใช้ผลงาน ↗
                </a>
              )}
            </div>
          )}
          {work.description && (
            <div className="mt-3 max-w-[680px]">
              <p className={`whitespace-pre-line break-words text-[15px] leading-[1.6] ${long && !more ? "line-clamp-3" : ""}`} style={soft}>
                {work.description}
              </p>
              {long && (
                <button type="button" onClick={() => setMore((m) => !m)} className={`mt-1 min-h-9 text-[14px] underline underline-offset-4 ${FOCUS}`} style={{ color: EL.cream }} aria-expanded={more}>
                  {more ? "ย่อ" : "อ่านทั้งหมด"}
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="mt-3 text-[15px]" style={soft}>
          ทีมนี้ยังไม่ส่งงาน ให้คะแนนจากที่นำเสนอได้
        </p>
      )}
    </header>
  );
}
