"use client";

import "@excalidraw/excalidraw/index.css";
import "@/components/whiteboard/whiteboard.css";

import { Excalidraw, exportToBlob, getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, BinaryFiles, ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";

import { blobToDataUrl } from "@/components/whiteboard/useWhiteboardSync";
import { mentorBoardImageUrl } from "@/lib/hackathon/elemental/mentor-board-view";

type Elements = Record<string, unknown>[];
type Props = { bookingId: string; elements: Elements };

const VIEW_UI: ExcalidrawProps["UIOptions"] = {
  canvasActions: { changeViewBackgroundColor: false, clearCanvas: false, export: false, loadScene: false, saveAsImage: false, saveToActiveFile: false, toggleTheme: false },
  tools: { image: false },
};
const PAPER = "#f5f5f3";

/** The board's photos, each fetched behind the same booking check. One that fails is left out. */
async function fetchBoardFiles(bookingId: string, elements: Elements): Promise<BinaryFileData[]> {
  const ids = [...new Set(elements.flatMap((el) => (el.type === "image" && typeof el.fileId === "string" ? [el.fileId] : [])))];
  const files = await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await fetch(mentorBoardImageUrl(bookingId, id), { credentials: "same-origin" });
        if (!res.ok) return null;
        const blob = await res.blob();
        return { id, mimeType: blob.type, dataURL: await blobToDataUrl(blob), created: Date.now() } as unknown as BinaryFileData;
      } catch {
        return null;
      }
    }),
  );
  return files.filter((f): f is BinaryFileData => f !== null);
}

/**
 * A team's board drawn view-only for a mentor the team booked: the board as
 * it was when the page loaded, to pan and zoom. Nothing here saves, syncs or
 * joins the live board, so the team never sees the mentor on it.
 *
 * fit "whole" shows the entire board (the panel on a computer). fit "height"
 * is for a phone on its side: a team board is about four times wider than it
 * is tall, so the whole board there is a thin strip nobody can read. Instead
 * the board fills the screen's height, starting at its left edge, and the
 * mentor swipes sideways through the columns.
 */
export function BoardCanvas({ bookingId, elements, fit = "whole" }: Props & { fit?: "whole" | "height" }) {
  const [view, setView] = useState<ExcalidrawImperativeAPI | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [initialData] = useState(() => ({
    elements: elements as unknown as ExcalidrawElement[],
    appState: { viewBackgroundColor: PAPER, theme: "light" as const },
  }));
  const asked = useRef(false);

  // Place the board once it is drawn, and again when the box changes size (the phone turns).
  // Done by hand: Excalidraw's own fit rounds the zoom down in steps and leaves a small board.
  useEffect(() => {
    const el = box.current;
    if (!view || !el) return;
    const place = () => {
      const drawn = view.getSceneElements();
      const { width, height } = el.getBoundingClientRect();
      if (drawn.length === 0 || width < 50 || height < 50) return;
      const [minX, minY, maxX, maxY] = getCommonBounds(drawn);
      const w = Math.max(1, maxX - minX);
      const h = Math.max(1, maxY - minY);
      const whole = Math.min(width / w, height / h) * 0.96;
      const zoom = Math.min(2, Math.max(0.1, fit === "height" ? Math.max(whole, (height / h) * 0.96) : whole));
      // Screen position = (scene position + scroll) * zoom.
      const scrollX = w * zoom <= width ? (width / zoom - w) / 2 - minX : 12 / zoom - minX;
      const scrollY = (height / zoom - h) / 2 - minY;
      view.updateScene({ appState: { zoom: { value: zoom as never }, scrollX, scrollY } });
    };
    // Two frames: the canvas has its size only after Excalidraw's first paint.
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(place)));
    const watch = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(place);
    });
    watch.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [view, fit]);

  useEffect(() => {
    if (!view || asked.current) return;
    asked.current = true;
    void fetchBoardFiles(bookingId, elements).then((files) => files.length && view.addFiles(files));
  }, [view, elements, bookingId]);

  return (
    <div ref={box} className={`h-full w-full ${fit === "height" ? "mentor-board-bare" : ""}`}>
      {/* On a phone the menu bar along the bottom has nothing a viewer needs and covers the board. */}
      {fit === "height" ? <style>{".mentor-board-bare .App-bottom-bar, .mentor-board-bare .layer-ui__wrapper__footer { display: none !important; }"}</style> : null}
      <Excalidraw excalidrawAPI={setView} initialData={initialData} viewModeEnabled UIOptions={VIEW_UI} name="Team board" />
    </div>
  );
}

/**
 * The same board as one still picture, for a phone: the whole board fitted
 * to the screen's width, readable at a glance without moving a canvas around.
 */
export function BoardPicture({ bookingId, elements, alt }: Props & { alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url: string | null = null;
    let gone = false;
    void (async () => {
      try {
        const files: BinaryFiles = {};
        for (const f of await fetchBoardFiles(bookingId, elements)) files[f.id] = f;
        const blob = await exportToBlob({
          elements: elements as unknown as ExcalidrawElement[],
          files,
          mimeType: "image/webp",
          quality: 0.85,
          maxWidthOrHeight: 2400,
          appState: { exportBackground: true, viewBackgroundColor: PAPER },
        });
        if (gone) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      } catch {
        if (!gone) setFailed(true);
      }
    })();
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [bookingId, elements]);

  if (failed) return <p className="px-4 py-6 text-[16px]">วาดภาพบอร์ดไม่สำเร็จ กดปุ่มด้านล่างเพื่อเปิดบอร์ดเต็มแทน</p>;
  if (!src) return <div className="flex aspect-[3/1] items-center justify-center text-sm text-neutral-500" style={{ background: PAPER }}>กำลังวาดภาพบอร์ด</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="block h-auto w-full" />;
}
