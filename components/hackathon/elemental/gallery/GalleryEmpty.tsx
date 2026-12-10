import { EL_GROUND } from "@/components/hackathon/poster/elemental/brand";

import { mono } from "./GalleryShell";

/** What the gallery shows before staff approve anything. */
export function GalleryEmpty() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
      <div className="border px-6 py-10" style={{ borderColor: EL_GROUND.rule }}>
        <p className="text-xs tracking-[0.15em]" style={{ ...mono, color: EL_GROUND.fine }}>
          [ COMING SOON ]
        </p>
        <p className="mt-3 text-[17px]">ผลงานจะขึ้นที่นี่หลังทีมงานตรวจ กลับมาดูอีกครั้งเร็ว ๆ นี้</p>
      </div>
    </div>
  );
}
