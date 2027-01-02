"use client";

import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { Lasso, RefreshCw, Send, Wrench, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { stationByN } from "@/lib/content/shift-high";
import { PlanetIcon } from "@/components/shift/high/map/PlanetIcon";
import { isBlankCanvas } from "@/lib/shift-high/stopCanvas";
import { answerTarget, lassoPick, withCompanions, type LassoElement, type Point } from "@/lib/shift-high/teams";
import type { BoardTeam } from "@/lib/supabase/shift-high-teams";

import { useViewportTick } from "../useViewportTick";
import { StationDrawer } from "./StationDrawer";
import { StationToolsPanel } from "./StationToolsPanel";
import { boardApi } from "../useWhiteboardSync";

/**
 * SHIFT High lasso submit (PS-343), on a team's own board and only for its members.
 * The bar names the team's station and its question. ส่งคำตอบ opens the lasso: draw a loop
 * round the answer, the board selects what it caught (shift-click adds or removes pieces),
 * and ส่ง sends a copy of those elements for the station. A mentor approves it (the ship moves
 * on) or sends it back with a note, which shows here and on the team page.
 * Thai copy is a DRAFT for Big.
 */

/** Which stop of the 7-stop map this board is trying out, and the page to go back to. */
export type TrialStop = { n: number; question: string; back: string };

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
  stop,
}: {
  api: ExcalidrawImperativeAPI;
  boardId: string;
  initial: BoardTeam;
  saveNow: () => Promise<boolean>;
  /** The stop trial only (lib/shift-high/stopTrial.ts): the bar speaks of this stop instead of the station it saves under. */
  stop?: TrialStop | null;
}) {
  const [team, setTeam] = useState(initial);
  const [mode, setMode] = useState<Mode>("idle");
  /** The station whose sent answer is being updated, or null for a new answer. */
  const [editing, setEditing] = useState<number | null>(null);
  const updating = editing !== null;
  /** The next lasso adds to what is selected instead of replacing it. */
  const adding = useRef(false);
  const [sending, setSending] = useState(false);
  const [showNote, setShowNote] = useState(false);
  // ดูเพิ่ม: the journey and this station's sheet, in a drawer over the board.
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(false), []);
  const [tools, setTools] = useState(false);
  const closeTools = useCallback(() => setTools(false), []);
  const [loop, setLoop] = useState<{ x: number; y: number }[]>([]);
  const drawing = useRef(false);
  // While choosing, the bar follows the board's selection.
  const tick = useViewportTick(api, { selection: mode === "confirm" });

  // The station the bar works on: the ship's, or one ahead while that one waits for a mentor.
  const { target, ahead } = stop ? { target: team.station, ahead: false } : answerTarget(team);
  const question = stop ? stop.question : stationByN(target)?.question;
  const label = (n: number) => stop?.n ?? n;
  const targetAnswer = ahead ? team.ahead : team.current;
  const waiting = targetAnswer?.status === "pending";
  // Sent back always shows first (answerTarget keeps the bar on that station).
  const returned = team.current?.status === "returned";
  const latest = team.current;
  // An answer that is waiting or was sent back can be updated in place: the same elements as they
  // are now on the board (Big, 21 Dec: "when submitted, make it can update submissions too").
  // Once approved the team has moved on, so an approved answer is never the bar's answer.
  const updatable = Boolean(targetAnswer && (targetAnswer.status === "pending" || targetAnswer.status === "returned") && targetAnswer.elementIds.length);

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

  // A stop's blank canvas goes along with the answer, but is not an answer by itself.
  const count = stop ? lassoElements(api).filter((el) => picked.has(el.id) && !isBlankCanvas(el)).length : picked.size;

  const cancel = useCallback(() => {
    setMode("idle");
    setEditing(null);
    adding.current = false;
    setLoop([]);
  }, []);

  /**
   * อัปเดตคำตอบ: select what a sent answer held (whatever is still on the board) and confirm.
   * The bar's own answer, or, while working ahead, the waiting one (its "N รอตรวจ" chip).
   */
  const startUpdate = (answer: { station: number; elementIds: string[] } | null) => {
    if (!answer) return;
    setShowNote(false);
    setEditing(answer.station);
    const live = lassoElements(api).filter((el) => !el.isDeleted);
    const liveIds = new Set(live.map((el) => el.id));
    const kept = answer.elementIds.filter((id) => liveIds.has(id));
    if (kept.length === 0) {
      toast.info("ชิ้นที่ส่งไปถูกลบหมดแล้ว วาดวงล้อมคำตอบใหม่ได้เลย");
      setMode("lasso");
      return;
    }
    const ids = withCompanions(live, kept);
    api.updateScene({ appState: { selectedElementIds: Object.fromEntries([...ids].map((id) => [id, true as const])) } });
    setMode("confirm");
  };
  /** The station the confirm step sends for. */
  const sendStation = editing ?? target;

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
    const caught = lassoPick(lassoElements(api), scene);
    // Adding to an update: what the loop caught joins what is already selected.
    const ids = adding.current ? new Set([...Object.keys(api.getAppState().selectedElementIds), ...caught]) : caught;
    adding.current = false;
    if (ids.size === 0) {
      toast.info("ในวงยังไม่มีอะไร ลองวาดวงให้ล้อมคำตอบทั้งหมด");
      return;
    }
    api.updateScene({ appState: { selectedElementIds: Object.fromEntries([...ids].map((id) => [id, true as const])) } });
    setMode("confirm");
  };

  const send = async () => {
    if (count === 0 || sending) return;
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
        body: JSON.stringify({ elements, station: sendStation }),
      });
      if (fresh) setTeam(fresh);
      setMode("idle");
      api.updateScene({ appState: { selectedElementIds: {} } });
      toast.success(updating ? "อัปเดตคำตอบแล้ว" : "ส่งคำตอบแล้ว", { description: "พี่ๆ ตรวจแล้วจะบอกที่นี่และในหน้าทีม" });
      setEditing(null);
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
              <PlanetIcon station={label(target)} size={22} className="shrink-0" />
              <span className="min-w-0 truncate">
                <b>สถานี {label(target)}</b>
                {question && <span className="wb-quest-soft"> · {question}</span>}
              </span>
              {stop ? (
                <a href={stop.back} className="wb-quest-option shrink-0 rounded-full px-2 py-1 text-xs">
                  ดูสถานี
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setDrawer(true)}
                  aria-expanded={drawer}
                  className="wb-quest-option shrink-0 rounded-full px-2 py-1 text-xs"
                >
                  ดูเพิ่ม
                </button>
              )}
              <button
                type="button"
                onClick={() => setTools(true)}
                aria-expanded={tools}
                aria-label="เครื่องมือสถานีนี้"
                title="เครื่องมือสถานีนี้"
                className="wb-quest-option inline-flex shrink-0 items-center gap-1 rounded-full p-1.5 text-xs sm:px-2 sm:py-1"
              >
                <Wrench className="h-3.5 w-3.5" aria-hidden />
                <span className="hidden sm:inline">เครื่องมือ</span>
              </button>
              {ahead && (
                // Working ahead: the waiting answer can still be updated from its chip.
                <button
                  type="button"
                  onClick={() => startUpdate(team.current)}
                  aria-label={`สถานี ${team.station} รอพี่ตรวจ อัปเดตคำตอบ`}
                  className="wb-quest-option inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-xs"
                >
                  <span className="min-[420px]:hidden">{team.station} รอตรวจ</span>
                  <span className="hidden min-[420px]:inline">สถานี {team.station} รอพี่ตรวจ</span>
                  <RefreshCw className="h-3 w-3" aria-hidden />
                </button>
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
                onClick={updatable ? () => startUpdate(targetAnswer) : start}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                {updatable ? <RefreshCw className="h-3.5 w-3.5" aria-hidden /> : <Lasso className="h-3.5 w-3.5" aria-hidden />}
                {updatable ? "อัปเดตคำตอบ" : "ส่งคำตอบ"}
              </button>
            </>
          )}
          {mode === "lasso" && (
            <>
              <Lasso className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
              <span className="min-w-0 truncate">{adding.current ? "วาดวงรอบชิ้นที่จะเพิ่ม" : `วาดวงล้อมคำตอบสถานี ${label(sendStation)}`}</span>
              <CancelButton onClick={cancel} />
            </>
          )}
          {mode === "confirm" && (
            <>
              <span className="min-w-0 truncate">
                {count === 0 ? (
                  "ยังไม่ได้เลือกอะไร"
                ) : updating ? (
                  <>
                    อัปเดต <b>{count} ชิ้น</b> · สถานี {label(sendStation)}
                  </>
                ) : (
                  <>
                    ส่ง <b>{count} ชิ้น</b> เป็นคำตอบสถานี {label(sendStation)}
                    {waiting && <span className="wb-quest-soft"> แทนอันที่รอตรวจ</span>}
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  adding.current = updating;
                  setMode("lasso");
                }}
                className="wb-quest-option shrink-0 rounded-full px-2 py-1 text-xs"
              >
                {updating ? "+ วาดวงเพิ่ม" : "วาดวงใหม่"}
              </button>
              <button
                type="button"
                onClick={() => void send()}
                disabled={count === 0 || sending}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden />
                {sending ? "กำลังส่ง" : updating ? "อัปเดต" : "ส่ง"}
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
      <StationDrawer open={drawer} onClose={closeDrawer} station={team.station} focus={target} shipSeed={team.shipSeed} coach={team.coach} />
      <StationToolsPanel api={api} open={tools} onClose={closeTools} station={target} coach={team.coach} />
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
