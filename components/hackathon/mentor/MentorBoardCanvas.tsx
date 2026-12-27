"use client";

import "@excalidraw/excalidraw/index.css";
import "@/components/whiteboard/whiteboard.css";

import { Excalidraw, getCommonBounds } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";

import { blobToDataUrl } from "@/components/whiteboard/useWhiteboardSync";

type Elements = Record<string, unknown>[];
/** filesBase: the route that serves this board's images behind its own access check; an image is `${filesBase}/${fileId}`. */
type Props = { filesBase: string; elements: Elements };

const VIEW_UI: ExcalidrawProps["UIOptions"] = {
  canvasActions: { changeViewBackgroundColor: false, clearCanvas: false, export: false, loadScene: false, saveAsImage: false, saveToActiveFile: false, toggleTheme: false },
  tools: { image: false },
};
const PAPER = "#f5f5f3";

/** The board's photos, each fetched behind the same booking check. One that fails is left out. */
async function fetchBoardFiles(filesBase: string, elements: Elements): Promise<BinaryFileData[]> {
  const ids = [...new Set(elements.flatMap((el) => (el.type === "image" && typeof el.fileId === "string" ? [el.fileId] : [])))];
  const files = await Promise.all(
    ids.map(async (id) => {
      try {
        const res = await fetch(`${filesBase}/${encodeURIComponent(id)}`, { credentials: "same-origin" });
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
 */
export function BoardCanvas({ filesBase, elements }: Props) {
  const [view, setView] = useState<ExcalidrawImperativeAPI | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [initialData] = useState(() => ({
    elements: elements as unknown as ExcalidrawElement[],
    appState: { viewBackgroundColor: PAPER, theme: "light" as const },
  }));
  const asked = useRef(false);

  // Fit the whole board once it is drawn, and again when the panel changes size.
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
      const zoom = Math.min(2, Math.max(0.1, Math.min(width / w, height / h) * 0.96));
      // Screen position = (scene position + scroll) * zoom.
      const scrollX = (width / zoom - w) / 2 - minX;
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
  }, [view]);

  useEffect(() => {
    if (!view || asked.current) return;
    asked.current = true;
    void fetchBoardFiles(filesBase, elements).then((files) => files.length && view.addFiles(files));
  }, [view, elements, filesBase]);

  return (
    <div ref={box} className="h-full w-full">
      <Excalidraw excalidrawAPI={setView} initialData={initialData} viewModeEnabled UIOptions={VIEW_UI} name="Team board" />
    </div>
  );
}
