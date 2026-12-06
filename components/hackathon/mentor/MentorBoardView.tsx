"use client";

import dynamic from "next/dynamic";

// Excalidraw touches window on import, so it only loads in the browser.
const MentorBoardCanvas = dynamic(() => import("./MentorBoardCanvas"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-[#f5f5f3] text-sm text-neutral-500">กำลังเปิดบอร์ด</div>,
});

/** The team's board, view-only, in a tall panel. */
export function MentorBoardView({ bookingId, elements }: { bookingId: string; elements: Record<string, unknown>[] }) {
  return (
    <div className="h-[72vh] min-h-[420px] w-full overflow-hidden" style={{ border: "1px solid rgba(243,239,230,0.3)" }}>
      <MentorBoardCanvas bookingId={bookingId} elements={elements} />
    </div>
  );
}
