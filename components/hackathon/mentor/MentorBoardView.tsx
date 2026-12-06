"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";

type Props = { bookingId: string; elements: Record<string, unknown>[] };

const RULE = "1px solid rgba(243,239,230,0.3)";
const CREAM = "#f3efe6";
const INK = "#0d0d0d";

// Excalidraw touches window on import, so it only loads in the browser.
const Loading = ({ text }: { text: string }) => <div className="flex h-full min-h-[120px] items-center justify-center bg-[#f5f5f3] text-sm text-neutral-500">{text}</div>;
const BoardCanvas = dynamic(() => import("./MentorBoardCanvas").then((m) => m.BoardCanvas), { ssr: false, loading: () => <Loading text="กำลังเปิดบอร์ด" /> });
const BoardPicture = dynamic(() => import("./MentorBoardCanvas").then((m) => m.BoardPicture), { ssr: false, loading: () => <Loading text="กำลังวาดภาพบอร์ด" /> });

/** A phone or small tablet held either way: narrow, or short and touch-first. */
const PHONE = "(max-width: 767px), (max-height: 500px) and (pointer: coarse)";
const PORTRAIT = "(orientation: portrait)";

/** Follows a media query; false on the server and until the browser answers. */
function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * The whole board over the page, for a phone. A board is wide, so upright it
 * asks the mentor to turn the phone; on its side it shows the board to pan
 * and zoom.
 */
function FullBoard({ bookingId, elements, onClose }: Props & { onClose: () => void }) {
  const portrait = useMedia(PORTRAIT);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex flex-col" style={{ background: INK, color: CREAM }} role="dialog" aria-modal="true" aria-label="บอร์ดเต็มของทีม">
      <div className="flex flex-none items-center justify-between gap-3 px-3 py-1" style={{ borderBottom: RULE }}>
        <p className="truncate text-[15px]">{portrait ? "บอร์ดเต็มของทีม" : "ปัดซ้ายขวาเพื่อดูแต่ละช่อง ใช้สองนิ้วซูม"}</p>
        <button type="button" onClick={onClose} className="min-h-[44px] flex-none px-3 text-[16px] underline underline-offset-4">
          ปิด
        </button>
      </div>
      {portrait ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          {/* A phone turning onto its side. */}
          <svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke={CREAM} strokeWidth="2" aria-hidden="true">
            <rect x="14" y="20" width="30" height="56" rx="4" opacity="0.45" />
            <rect x="40" y="52" width="46" height="26" rx="4" />
            <path d="M52 22c12 0 22 8 24 20" strokeLinecap="round" />
            <path d="M70 38l6 5 5-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-[22px] leading-[1.35]">หมุนโทรศัพท์เป็นแนวนอน</p>
          <p className="max-w-[300px] text-[16px] leading-[1.6]" style={{ color: "rgba(243,239,230,0.75)" }}>
            บอร์ดกว้างกว่าจอแนวตั้ง หมุนแล้วบอร์ดจะเปิดเอง ถ้าจอไม่หมุน ให้ปิดล็อกการหมุนจอของโทรศัพท์ก่อน
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <BoardCanvas bookingId={bookingId} elements={elements} fit="height" />
        </div>
      )}
    </div>
  );
}

/**
 * The team's board for the mentor. On a computer: the board itself in a tall
 * panel, to pan and zoom. On a phone: a still picture of the whole board
 * first, and a button that opens the full board, used with the phone on its
 * side.
 */
export function MentorBoardView({ bookingId, elements }: Props) {
  const phone = useMedia(PHONE);
  const [full, setFull] = useState(false);

  // Once opened, the full board stays up while the phone turns, whatever the screen then measures as.
  if (full) return <FullBoard bookingId={bookingId} elements={elements} onClose={() => setFull(false)} />;

  if (!phone) {
    return (
      <div className="h-[72vh] min-h-[420px] w-full overflow-hidden" style={{ border: RULE }}>
        <BoardCanvas bookingId={bookingId} elements={elements} />
      </div>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => setFull(true)} className="block w-full overflow-hidden text-left" style={{ border: RULE }} aria-label="ดูบอร์ดเต็ม">
        <BoardPicture bookingId={bookingId} elements={elements} alt="ภาพรวมบอร์ดของทีม" />
      </button>
      <button type="button" onClick={() => setFull(true)} className="mt-3 min-h-[52px] w-full px-4 text-[18px]" style={{ background: CREAM, color: INK, fontWeight: 500 }}>
        ดูบอร์ดเต็ม
      </button>
      <p className="mt-2 text-[15px] leading-[1.5]" style={{ color: "rgba(243,239,230,0.75)" }}>
        ภาพด้านบนคือทั้งบอร์ดแบบย่อ กดปุ่มแล้วหมุนโทรศัพท์เป็นแนวนอน เพื่ออ่านโน้ตทีละช่อง
      </p>
    </div>
  );
}
