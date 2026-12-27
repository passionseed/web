"use client";

import { getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { ExternalLink, LayoutTemplate, X } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";

import { AskCoach } from "@/components/shift/high/AskCoach";
import { highAnuphan } from "@/components/shift/high/fonts";
import s from "@/components/shift/high/map/sky.module.css";
import { stationByN } from "@/lib/content/shift-high";
import { STATION_TOOLS, type ToolLink } from "@/lib/content/shift-high/station-tools";
import type { CoachTeam } from "@/lib/shift-high/coachPrompt";
import { findEmptySpot, frameSize, frameworkSkeleton } from "@/lib/shift-high/stationTools";

import { insertSkeletons, viewportCenter } from "../insert";

/**
 * เครื่องมือสถานีนี้ (Big, 21 Dec): a drawer on the team's board with the station's frame (one
 * tap drops it in empty space near the screen), a short guide (ดูวิดีโอ, อ่าน) and ถาม AI.
 * Stations without tools in lib/content/shift-high/station-tools.ts get only ถาม AI.
 */
export function StationToolsPanel({
  api,
  open,
  onClose,
  station: n,
  coach,
}: {
  api: ExcalidrawImperativeAPI;
  open: boolean;
  onClose: () => void;
  station: number;
  coach: CoachTeam | null;
}) {
  const station = stationByN(n);
  const tool = STATION_TOOLS[n];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const drop = () => {
    const taken = api
      .getSceneElements()
      .filter((el) => !el.isDeleted)
      .map((el) => {
        const [x1, y1, x2, y2] = getCommonBounds([el]);
        return { x: x1, y: y1, width: x2 - x1, height: y2 - y1 };
      });
    const at = findEmptySpot(taken, frameSize(n), viewportCenter(api));
    const placed = insertSkeletons(api, frameworkSkeleton(n), at);
    // Only the frame stays selected: one handle to move the whole answer.
    const frame = placed.find((el) => el.type === "frame");
    if (frame) api.updateScene({ appState: { selectedElementIds: { [frame.id]: true } } });
    api.scrollToContent(placed, { fitToViewport: true, viewportZoomFactor: 0.9, animate: true });
    onClose();
    toast.success("วางกรอบแล้ว", { description: "เขียนในกรอบนี้ แล้ววาดวงล้อมทั้งกรอบตอนส่งคำตอบ" });
  };

  return (
    <aside
      className={`${s.boardDrawer} ${highAnuphan.variable}`}
      data-open={open ? "true" : "false"}
      aria-hidden={!open}
      inert={!open}
      aria-label={`เครื่องมือสถานี ${n}`}
    >
      <div className={s.boardDrawerTop}>
        <p className={s.boardDrawerTitle}>
          เครื่องมือสถานี {n}
          {station && ` · ${station.name}`}
        </p>
        <button type="button" className={s.close} onClick={onClose} aria-label="ปิด">
          <X size={20} aria-hidden />
        </button>
      </div>

      <div className={s.boardDrawerBody}>
        {tool && (
          <>
            <section className={s.toolSection}>
              <p className={s.toolTitle}>กรอบงาน: {tool.framework.name}</p>
              <p className={s.toolSoft}>{tool.framework.idea}</p>
              <div>
                <button type="button" className={s.coachBtn} data-main="true" onClick={drop}>
                  <LayoutTemplate size={16} aria-hidden />
                  วางกรอบบนบอร์ด
                </button>
              </div>
            </section>
            {tool.video.length > 0 && (
              <section className={s.toolSection}>
                <p className={s.toolTitle}>ดูวิดีโอ</p>
                <Links links={tool.video} />
              </section>
            )}
            <section className={s.toolSection}>
              <p className={s.toolTitle}>อ่าน</p>
              <ol className={s.toolList}>
                {tool.how.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
              {tool.read.length > 0 && <Links links={tool.read} />}
            </section>
          </>
        )}
        <AskCoach station={n} team={coach} />
      </div>
    </aside>
  );
}

function Links({ links }: { links: ToolLink[] }) {
  return (
    <ul className="m-0 grid list-none gap-2 p-0">
      {links.map((link) => (
        <li key={link.href}>
          <a className={s.toolLink} href={link.href} target="_blank" rel="noopener noreferrer">
            {link.label}
            <ExternalLink size={14} aria-hidden />
          </a>
        </li>
      ))}
    </ul>
  );
}
