"use client";

import { useEffect, useRef, useState } from "react";

import { answerFileIds } from "@/lib/shift-high/teams";

import s from "./trial.module.css";

type BoardFile = { id: string; mimeType: string; dataURL: string };

/** What is in the stop's box on the team's board right now, drawn by the board's own exporter. */
export function BoxPicture({ boardId, elements }: { boardId: string; elements: unknown[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function draw(): Promise<void> {
      const ids = answerFileIds(elements);
      const files: Record<string, BoardFile & { created: number }> = {};
      if (ids.length > 0) {
        const res = await fetch(`/api/whiteboards/${boardId}/files?ids=${ids.join(",")}`);
        if (res.ok) for (const file of ((await res.json()) as { files: BoardFile[] }).files) files[file.id] = { ...file, created: 0 };
      }
      const { exportToSvg, restoreElements } = await import("@excalidraw/excalidraw");
      const svg = await exportToSvg({
        // Out of its frame here: the picture is cut to the work itself, not to the empty box round it.
        elements: restoreElements(elements.map((el) => ({ ...(el as object), frameId: null })) as never, null),
        files: files as never,
        appState: { exportBackground: true, viewBackgroundColor: "#f5f5f3", exportPadding: 24 },
      });
      if (!cancelled) box.current?.replaceChildren(svg);
    }
    draw().catch((error: unknown) => {
      console.error("Stop picture failed:", error);
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [boardId, elements]);

  return (
    <div ref={box} className={s.drawing}>
      <p>{failed ? "วาดภาพไม่ได้ เปิดดูบนบอร์ดแทน" : "กำลังวาดภาพจากบอร์ด"}</p>
    </div>
  );
}
