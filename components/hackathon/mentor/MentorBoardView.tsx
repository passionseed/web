"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { mentorBoardFilesBase } from "@/lib/hackathon/elemental/mentor-board-view";

/** A booked mentor passes bookingId; staff pass filesBase (their own image route). */
type Props = { elements: Record<string, unknown>[]; bookingId?: string; filesBase?: string; /** No heading: the page already titles the board. */ compact?: boolean };

// Excalidraw touches window on import, so it only loads in the browser.
const BoardCanvas = dynamic(() => import("./MentorBoardCanvas").then((m) => m.BoardCanvas), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-[#f5f5f3] text-sm text-neutral-500">กำลังเปิดบอร์ด</div>,
});

/** A phone or small tablet held either way: narrow, or short and touch-first. */
const PHONE = "(max-width: 767px), (max-height: 500px) and (pointer: coarse)";

const LINE = "rgba(243,239,230,0.3)";

/** Follows a media query. The server and the first paint answer true (a phone), so a phone never loads the canvas. */
function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(PHONE);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE).matches,
    () => true,
  );
}

/**
 * Full screen for the board panel. Uses the browser's Fullscreen API when it
 * has one; where it doesn't (or refuses), the panel covers the window
 * instead. Esc leaves either way. The canvas refits itself to the new size
 * (MentorBoardCanvas watches its box).
 */
function useFullScreen() {
  const panel = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement != null && document.fullscreenElement === panel.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Esc for the window-covering fallback (real full screen handles Esc itself).
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) setFull(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full]);

  // The panel covers the window at once; real full screen follows if the browser allows it.
  const enter = useCallback(() => {
    setFull(true);
    void panel.current?.requestFullscreen?.().catch(() => undefined);
  }, []);

  const exit = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    setFull(false);
  }, []);

  return { panel, full, enter, exit };
}

/**
 * The team's real board under the brief, on a computer only: the whole board
 * in a tall panel, to pan and zoom, with a button to open it full screen. A
 * phone gets nothing here: a board is about four times wider than it is tall
 * and unreadable on one, so the brief above is the phone's whole page.
 */
export function MentorBoardView({ bookingId, filesBase, elements, compact = false }: Props) {
  const base = filesBase ?? (bookingId ? mentorBoardFilesBase(bookingId) : "");
  const phone = usePhone();
  const { panel, full, enter, exit } = useFullScreen();
  if (phone) return null;
  return (
    <section className={compact ? "mt-3" : "mt-12"}>
      <div className={compact ? "flex justify-end" : "flex flex-wrap items-end justify-between gap-3"}>
        <div hidden={compact}>
          <h2 className="text-[22px] leading-[1.3]" style={{ fontWeight: 500 }}>
            บอร์ดจริงของทีม
          </h2>
          <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: "rgba(243,239,230,0.55)" }}>
            ดูได้อย่างเดียว เลื่อนและซูมได้ ทีมไม่เห็นว่าคุณเปิดดู
          </p>
        </div>
        <button
          type="button"
          onClick={enter}
          className="min-h-[44px] px-4 text-[16px] underline-offset-4 hover:underline"
          style={{ border: `1px solid ${LINE}` }}
        >
          เปิดเต็มจอ
        </button>
      </div>
      <div
        ref={panel}
        data-full={full ? "true" : undefined}
        className={full ? "fixed inset-0 z-[100] h-[100dvh] w-screen bg-[#f5f5f3]" : "relative mt-4 h-[72vh] min-h-[420px] w-full overflow-hidden"}
        style={full ? undefined : { border: `1px solid ${LINE}` }}
      >
        <BoardCanvas filesBase={base} elements={elements} />
        {full ? (
          <button
            type="button"
            onClick={exit}
            className="absolute right-4 top-4 z-10 min-h-[44px] bg-white px-4 text-[16px] text-neutral-900 shadow-sm"
            style={{ border: "1px solid rgba(0,0,0,0.2)" }}
          >
            ออกจากเต็มจอ (Esc)
          </button>
        ) : null}
      </div>
    </section>
  );
}
