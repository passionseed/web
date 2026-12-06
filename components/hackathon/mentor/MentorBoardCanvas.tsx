"use client";

import "@excalidraw/excalidraw/index.css";
import "@/components/whiteboard/whiteboard.css";

import { Excalidraw } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFileData, ExcalidrawImperativeAPI, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";

import { blobToDataUrl } from "@/components/whiteboard/useWhiteboardSync";
import { mentorBoardImageUrl } from "@/lib/hackathon/elemental/mentor-board-view";

const VIEW_UI: ExcalidrawProps["UIOptions"] = {
  canvasActions: { changeViewBackgroundColor: false, clearCanvas: false, export: false, loadScene: false, saveAsImage: false, saveToActiveFile: false, toggleTheme: false },
  tools: { image: false },
};

/**
 * A team's board drawn view-only for a mentor the team booked: the board as
 * it was when the page loaded. Nothing here saves, syncs or joins the live
 * board, so the team never sees the mentor on it.
 */
export default function MentorBoardCanvas({ bookingId, elements }: { bookingId: string; elements: Record<string, unknown>[] }) {
  const [view, setView] = useState<ExcalidrawImperativeAPI | null>(null);
  const [initialData] = useState(() => ({
    elements: elements as unknown as ExcalidrawElement[],
    appState: { viewBackgroundColor: "#f5f5f3", theme: "light" as const },
    scrollToContent: true,
  }));
  const fitted = useRef(false);
  const asked = useRef(false);

  // Fit the whole board once it is drawn (initialData's own fit misjudges a canvas inside a page).
  const onChange = () => {
    if (fitted.current || !view) return;
    const drawn = view.getSceneElements();
    if (drawn.length === 0) return;
    fitted.current = true;
    view.scrollToContent(drawn, { fitToViewport: true, viewportZoomFactor: 0.95 });
  };

  // The board's photos, one at a time behind the same booking check.
  useEffect(() => {
    if (!view || asked.current) return;
    asked.current = true;
    const ids = [...new Set(elements.flatMap((el) => (el.type === "image" && typeof el.fileId === "string" ? [el.fileId] : [])))];
    for (const id of ids) {
      void fetch(mentorBoardImageUrl(bookingId, id), { credentials: "same-origin" })
        .then(async (res) => {
          if (!res.ok) return;
          const blob = await res.blob();
          view.addFiles([{ id, mimeType: blob.type, dataURL: await blobToDataUrl(blob), created: Date.now() } as unknown as BinaryFileData]);
        })
        .catch(() => undefined);
    }
  }, [view, elements, bookingId]);

  return <Excalidraw excalidrawAPI={setView} initialData={initialData} onChange={onChange} viewModeEnabled UIOptions={VIEW_UI} name="Team board" />;
}
