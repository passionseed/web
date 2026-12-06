"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

type Props = { bookingId: string; elements: Record<string, unknown>[] };

// Excalidraw touches window on import, so it only loads in the browser.
const BoardCanvas = dynamic(() => import("./MentorBoardCanvas").then((m) => m.BoardCanvas), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-[#f5f5f3] text-sm text-neutral-500">กำลังเปิดบอร์ด</div>,
});

/** A phone or small tablet held either way: narrow, or short and touch-first. */
const PHONE = "(max-width: 767px), (max-height: 500px) and (pointer: coarse)";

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
 * The team's real board under the brief, on a computer only: the whole board
 * in a tall panel, to pan and zoom. A phone gets nothing here: a board is
 * about four times wider than it is tall and unreadable on one, so the brief
 * above is the phone's whole page.
 */
export function MentorBoardView({ bookingId, elements }: Props) {
  if (usePhone()) return null;
  return (
    <section className="mt-12">
      <h2 className="text-[22px] leading-[1.3]" style={{ fontWeight: 500 }}>
        บอร์ดจริงของทีม
      </h2>
      <p className="mt-1 text-[15px] leading-[1.5]" style={{ color: "rgba(243,239,230,0.55)" }}>
        ดูได้อย่างเดียว เลื่อนและซูมได้ ทีมไม่เห็นว่าคุณเปิดดู
      </p>
      <div className="mt-4 h-[72vh] min-h-[420px] w-full overflow-hidden" style={{ border: "1px solid rgba(243,239,230,0.3)" }}>
        <BoardCanvas bookingId={bookingId} elements={elements} />
      </div>
    </section>
  );
}
