import { Loader2 } from "lucide-react";

import { BODY_FONT } from "./parts";

/**
 * A spinner for a picture that is still on its way. It waits a moment before
 * it appears, so a fast connection never sees it flash. Centred on the point
 * the caller positions it at.
 */
export function RfwLoading({ className = "" }: { className?: string }) {
  return (
    <div
      className={`rfw-loading absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 whitespace-nowrap text-sm text-[#faf8f4] ${className}`}
      style={{ fontFamily: BODY_FONT }}
    >
      <style>{`.rfw-loading{animation:rfw-loading .3s ease-out .25s both}@keyframes rfw-loading{from{opacity:0}}`}</style>
      <Loader2 className="h-8 w-8 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      กำลังโหลด...
    </div>
  );
}
