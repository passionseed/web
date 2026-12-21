"use client";

import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { Lasso, Send, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { stationByN } from "@/lib/content/shift-high";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { answerTarget, lassoPick, withCompanions, type LassoElement, type Point } from "@/lib/shift-high/teams";
import type { BoardTeam } from "@/lib/supabase/shift-high-teams";

import { useViewportTick } from "../useViewportTick";
import { StationDrawer } from "./StationDrawer";
import { boardApi } from "../useWhiteboardSync";

/**
 * SHIFT High lasso submit (PS-343), on a team's own board and only for its members.
 * The bar names the team's station and its question. ส่งคำตอบ opens the lasso: draw a loop
 * round the answer, the board selects what it caught (shift-click adds or removes pieces),
 * and ส่ง sends a copy of those elements for the station. A mentor approves it (the ship moves
 * on) or sends it back with a note, which shows here and on the team page.
 * Thai copy is a DRAFT for Big.
 */

type Mode = "idle" | "lasso" | "confirm";

/** Screen to scene: a scene point is drawn at ((x + scrollX) * zoom + offsetLeft). */
function toScene(api: ExcalidrawImperativeAPI, clientX: number, clientY: number): Point {
  const s = api.getAppState();
  return { x: (clientX - s.offsetLeft) / s.zoom.value - s.scrollX, y: (clientY - s.offsetTop) / s.zoom.value - s.scrollY };
}

const lassoElements = (api: ExcalidrawImperativeAPI) => api.getSceneElements() as unknown as readonly LassoElement[];

export function TeamAnswerBar({
  api,
  boardId,
  initial,
  saveNow,
}: {
  api: ExcalidrawImperativeAPI;
  boardId: string;
  initial: BoardTeam;
  saveNow: () => Promise<boolean>;
}) {
  const [team, setTeam] = useState(initial);
  const [mode, setMode] = useState<Mode>("idle");
  const [sending, setSending] = useState(false);
  const [showNote, setShowNote] = useState(false);
  // ดูเพิ่ม: the journey and this station's sheet, in a drawer over the board.
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(false), []);
  const [loop, setLoop] = useState<{ x: number; y: number }[]>([]);
  const drawing = useRef(false);
  // While choosing, the bar follows the board's selection.
  const tick = useViewportTick(api, { selection: mode === "confirm" });

  // The station the bar works on: the ship's, or one ahead while that one waits for a mentor.
  const { target, ahead } = answerTarget(team);
  const station = stationByN(target);
  const targetAnswer = ahead ? team.ahead : team.current;
  const waiting = targetAnswer?.status === "pending";
  // Sent back always shows first (answerTarget keeps the bar on that station).
  const returned = team.current?.status === "returned";
  const latest = team.current;

  // A mentor's review arrives while the board is open: look again when the tab comes back.
  useEffect(() => {
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const { team: fresh } = await boardApi<{ team: BoardTeam | null }>(`/api/whiteboards/${boardId}/submissions`);
        if (fresh) setTeam(fresh);
      } catch {}
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [boardId]);

  const picked = useMemo(() => {
    if (mode !== "confirm") return new Set<string>();
    const selected = Object.keys(api.getAppState().selectedElementIds);
    return withCompanions(lassoElements(api), selected);
    // `tick` changes with every selection change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, mode, tick]);

  const cancel = useCallback(() => {
    setMode("idle");
    setLoop([]);
  }, []);

  const start = () => {
    setShowNote(false);
    // Something already selected with the board's own tools counts as the answer.
    if (Object.keys(api.getAppState().selectedElementIds).length > 0) setMode("confirm");
    else setMode("lasso");
  };

  useEffect(() => {
    if (mode === "idle") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, cancel]);

  const finishLoop = () => {
    drawing.current = false;
    const scene = loop.map((p) => toScene(api, p.x, p.y));
    setLoop([]);
    const ids = lassoPick(lassoElements(api), scene);
    if (ids.size === 0) {
      toast.info("ในวงยังไม่มีอะไร ลองวาดวงให้ล้อมคำตอบทั้งหมด");
      return;
    }
    api.updateScene({ appState: { selectedElementIds: Object.fromEntries([...ids].map((id) => [id, true as const])) } });
    setMode("confirm");
  };

  const send = async () => {
    if (picked.size === 0 || sending) return;
    setSending(true);
    try {
      // Pictures in the answer must reach the board's files before a mentor opens it.
      if (!(await saveNow())) throw new Error("บอร์ดยังบันทึกไม่ได้ รอสักครู่แล้วกดส่งอีกครั้ง");
      const elements = api
        .getSceneElements()
        .filter((el) => picked.has(el.id))
        .map((el) => JSON.parse(JSON.stringify(el)) as unknown);
      const { team: fresh } = await boardApi<{ team: BoardTeam | null }>(`/api/whiteboards/${boardId}/submissions`, {
        method: "POST",
        body: JSON.stringify({ elements, station: target }),
      });
      if (fresh) setTeam(fresh);
      setMode("idle");
      api.updateScene({ appState: { selectedElementIds: {} } });
      toast.success("ส่งคำตอบแล้ว", { description: "พี่ๆ ตรวจแล้วจะบอกที่นี่และในหน้าทีม" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSending(false);
    }
  };

  const path = loop.length > 1 ? `M${loop.map((p) => `${p.x},${p.y}`).join("L")}Z` : "";

  return (
    <>
      {mode === "lasso" && (
        <div
          className="fixed inset-0 z-[6] cursor-crosshair touch-none"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            setLoop([{ x: e.clientX, y: e.clientY }]);
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            setLoop((points) => [...points, { x: e.clientX, y: e.clientY }]);
          }}
          onPointerUp={finishLoop}
          onPointerCancel={() => {
            drawing.current = false;
            setLoop([]);
          }}
        >
          <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
            {path && <path d={path} fill="rgba(5, 150, 105, 0.08)" stroke="#059669" strokeWidth={2} strokeDasharray="6 5" />}
          </svg>
        </div>
      )}

      <div className="wb-team-bar pointer-events-none fixed inset-x-0 top-16 z-[7] flex flex-col items-center gap-2 px-3 md:top-3">
        <div
          role="status"
          className="wb-quest-pill pointer-events-auto flex max-w-[min(680px,100%)] items-center gap-1.5 rounded-full py-1.5 pl-2 pr-1.5 text-[13px] sm:gap-2 sm:pl-3 sm:text-sm"
        >
          {mode === "idle" && (
            <>
              <PlanetIcon station={target} size={22} className="shrink-0" />
              <span className="min-w-0 truncate">
                <b>สถานี {target}</b>
                {station && <span className="wb-quest-soft"> · {station.question}</span>}
              </span>
              <button
                type="button"
                onClick={() => setDrawer(true)}
                aria-expanded={drawer}
                className="wb-quest-option shrink-0 rounded-full px-2 py-1 text-xs"
              >
                ดูเพิ่ม
              </button>
              {ahead && (
                <span className="wb-quest-soft shrink-0 text-xs">
                  <span className="min-[420px]:hidden">{team.station} รอตรวจ</span>
                  <span className="hidden min-[420px]:inline">สถานี {team.station} รอพี่ตรวจ</span>
                </span>
              )}
              {waiting && !ahead && (
                <span className="wb-quest-soft shrink-0 text-xs">
                  <span className="min-[420px]:hidden">รอตรวจ</span>
                  <span className="hidden min-[420px]:inline">รอพี่ตรวจ</span>
                </span>
              )}
              {returned && (
                <button type="button" onClick={() => setShowNote((v) => !v)} className="shrink-0 text-xs font-semibold text-amber-700 underline">
                  โน้ตพี่
                </button>
              )}
              <button
                type="button"
                onClick={start}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Lasso className="h-3.5 w-3.5" aria-hidden />
                {waiting ? "ส่งใหม่" : "ส่งคำตอบ"}
              </button>
            </>
          )}
          {mode === "lasso" && (
            <>
              <Lasso className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
              <span className="min-w-0 truncate">วาดวงล้อมคำตอบสถานี {target}</span>
              <CancelButton onClick={cancel} />
            </>
          )}
          {mode === "confirm" && (
            <>
              <span className="min-w-0 truncate">
                {picked.size > 0 ? (
                  <>
                    ส่ง <b>{picked.size} ชิ้น</b> เป็นคำตอบสถานี {target}
                    {waiting && <span className="wb-quest-soft"> แทนอันที่รอตรวจ</span>}
                  </>
                ) : (
                  "ยังไม่ได้เลือกอะไร"
                )}
              </span>
              <button type="button" onClick={() => setMode("lasso")} className="wb-quest-option shrink-0 rounded-full px-2 py-1 text-xs">
                วาดวงใหม่
              </button>
              <button
                type="button"
                onClick={() => void send()}
                disabled={picked.size === 0 || sending}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden />
                {sending ? "กำลังส่ง" : "ส่ง"}
              </button>
              <CancelButton onClick={cancel} />
            </>
          )}
        </div>
        {mode === "idle" && returned && showNote && latest?.note && (
          <div className="wb-quest-menu pointer-events-auto max-w-[min(520px,100%)] whitespace-pre-line rounded-xl p-3 text-sm">
            {latest.note}
          </div>
        )}
      </div>
      <StationDrawer open={drawer} onClose={closeDrawer} station={team.station} focus={target} shipSeed={team.shipSeed} />
    </>
  );
}

function CancelButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="ยกเลิก" className="wb-quest-option shrink-0 rounded-full p-1">
      <X className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
