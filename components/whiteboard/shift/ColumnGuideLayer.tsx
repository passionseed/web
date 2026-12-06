"use client";

import { sceneCoordsToViewportCoords } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { BookOpen } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { EVIDENCE_ZONES, type EvidenceZone } from "@/lib/elemental/board/contract";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import { type BoardEl, isTeamFrame } from "@/lib/elemental/board/layout";

import { useViewportTick } from "../useViewportTick";
import { WHEEL_THROUGH } from "../wheelBridge";
import { ColumnGuidePanel } from "./ColumnGuidePanel";
import { isBusy, useSceneMemo } from "./sceneMemo";

/** Zoomed out further than this, the chips would crowd the board. */
const MIN_ZOOM = 0.2;
/** Gap between the chip and the column's top edge, in scene units: it sits on the title row. */
const LIFT = 14;
/** A column narrower than this on screen gets just the book icon. */
const COMPACT_BELOW = 240;
/** Which guides this browser has opened, so the rest keep their dot. */
const SEEN_KEY = "wb-guide-seen";

const isEvidenceZone = (value: unknown): value is EvidenceZone => EVIDENCE_ZONES.includes(value as EvidenceZone);

function readSeen(): Set<EvidenceZone> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter(isEvidenceZone) : []);
  } catch {
    return new Set();
  }
}

/**
 * An "อ่านก่อนทำ" chip on the title row of every Elemental column, for
 * everyone who can see the board. It opens that step's guide: why it matters,
 * how to do it, and prompts that open ChatGPT ready to answer. A guide this
 * browser has not opened yet carries a dot.
 */
export function ColumnGuideLayer({ api, boardId }: { api: ExcalidrawImperativeAPI; boardId: string }) {
  useViewportTick(api, { elements: true });
  const [open, setOpen] = useState<{ id: string; zone: EvidenceZone } | null>(null);
  const [seen, setSeen] = useState<Set<EvidenceZone>>(() => new Set(EVIDENCE_ZONES));
  const chipRefs = useRef(new Map<string, HTMLButtonElement>());

  // Read after mount: the server render has no localStorage, so every dot starts hidden.
  useEffect(() => setSeen(readSeen()), []);

  const columns = useSceneMemo(api, (elements) => {
    const frames = new Map(elements.map((el) => [el.id, el]));
    return elements.flatMap((el) => {
      const zone = el.customData?.zone;
      if (el.type !== "rectangle" || !isEvidenceZone(zone) || !el.frameId) return [];
      return isTeamFrame(frames.get(el.frameId) as unknown as BoardEl) ? [{ el, zone }] : [];
    });
  }, []);

  const close = useCallback(() => {
    setOpen((current) => {
      if (current) requestAnimationFrame(() => chipRefs.current.get(current.id)?.focus());
      return null;
    });
  }, []);

  const toggle = (id: string, zone: EvidenceZone) => {
    if (open?.id === id) return close();
    setOpen({ id, zone });
    if (seen.has(zone)) return;
    const next = new Set(seen).add(zone);
    setSeen(next);
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify([...next]));
    } catch {
      // Storage blocked: the dot just comes back next visit.
    }
  };

  const appState = api.getAppState();
  if (columns.length === 0 || appState.zoom.value < MIN_ZOOM || isBusy(appState)) return null;

  const chips = columns.flatMap(({ el, zone }) => {
    const pos = sceneCoordsToViewportCoords({ sceneX: el.x + el.width, sceneY: el.y - LIFT }, appState);
    if (pos.x < 0 || pos.y < 0 || pos.x > appState.width + 200 || pos.y > appState.height + 40) return [];
    return [{ id: el.id, zone, pos, compact: el.width * appState.zoom.value < COMPACT_BELOW }];
  });
  const shown = chips.find((c) => c.id === open?.id);

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" {...WHEEL_THROUGH}>
        {chips.map(({ id, zone, pos, compact }) => {
          const title = BOARD_COPY.columns[zone].title;
          const fresh = !seen.has(zone);
          return (
            <button
              key={id}
              ref={(node) => {
                if (node) chipRefs.current.set(id, node);
                else chipRefs.current.delete(id);
              }}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => toggle(id, zone)}
              aria-haspopup="dialog"
              aria-expanded={open?.id === id}
              aria-label={`อ่านก่อนทำ: ${title}${fresh ? " (ยังไม่ได้เปิด)" : ""}`}
              title={`อ่านก่อนทำ · ${title}`}
              className={`wb-version-chip wb-guide-chip pointer-events-auto absolute flex -translate-x-full -translate-y-full items-center gap-1.5 rounded-md text-xs font-semibold ${
                compact ? "w-7 justify-center" : "px-2.5"
              }`}
              style={{ left: pos.x, top: pos.y }}
            >
              <BookOpen className="h-3.5 w-3.5" />
              {!compact && "อ่านก่อนทำ"}
              {fresh && <span className="wb-guide-dot" aria-hidden />}
            </button>
          );
        })}
      </div>

      {/* Above Excalidraw's menus, like the version panel. */}
      <div className="pointer-events-none absolute inset-0 z-[6] overflow-hidden">
        {shown && <ColumnGuidePanel key={shown.id} at={shown.pos} zone={shown.zone} boardId={boardId} onClose={close} />}
      </div>
    </>
  );
}
