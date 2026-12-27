"use client";

import { useEffect, useRef, useState } from "react";

import { answerFileIds } from "@/lib/shift-high/teams";

import s from "./team.module.css";

/**
 * A team's answer drawn as it was sent: the lassoed elements exported to SVG on a light page,
 * with its pictures fetched from the answer's own route (mentors may not be on the team's board).
 */
export function AnswerPreview({ submissionId, elements, label }: { submissionId: string; elements: unknown[]; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const files: Record<string, { id: string; mimeType: string; dataURL: string; created: number }> = {};
        if (answerFileIds(elements).length > 0) {
          const res = await fetch(`/api/shift-high/submissions/${submissionId}/files`);
          if (res.ok) {
            const body = (await res.json()) as { files: { id: string; mimeType: string; dataURL: string }[] };
            for (const f of body.files) files[f.id] = { ...f, created: 0 };
          }
        }
        const { exportToSvg, restoreElements } = await import("@excalidraw/excalidraw");
        const svg = await exportToSvg({
          elements: restoreElements(elements as never, null),
          files: files as never,
          appState: { exportBackground: true, viewBackgroundColor: "#f5f5f3", exportPadding: 16 },
        });
        if (cancelled || !box.current) return;
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", label);
        box.current.replaceChildren(svg);
      } catch (error) {
        console.error("Answer preview failed:", error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [submissionId, elements, label]);

  return (
    <div className={s.preview} ref={box}>
      <span style={{ color: "#4c5078", fontSize: 14 }}>{failed ? "วาดคำตอบไม่ได้ เปิดดูบนบอร์ดแทน" : "กำลังวาดคำตอบ"}</span>
    </div>
  );
}
