import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";

import { BODY_FONT, payLabel } from "./parts";
import { RfwPinnedPay } from "./RfwPinnedPay";

/**
 * The thin bar on every Request for Winners page: the passionseed wordmark
 * home, and one way to pay. On the main page it stays on screen the whole way
 * down (`pinned`), so the button is never more than a tap away. The site's
 * app nav is hidden on these pages (components/layout.tsx).
 */
export function RfwTopBar({ payHref = "/request-for-winners#pay", pinned = false }: { payHref?: string | null; pinned?: boolean }) {
  return (
    <header
      className={
        pinned
          ? "pointer-events-none fixed inset-x-0 top-0 z-40 bg-[linear-gradient(180deg,rgba(6,6,16,0.62),rgba(6,6,16,0))]"
          : "relative z-10"
      }
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-10 [&>*]:pointer-events-auto">
        <Link href="/" aria-label="PassionSeed หน้าแรก" className="text-[22px] text-[#faf8f4]">
          <Wordmark />
        </Link>
        {pinned && <RfwPinnedPay />}
        {payHref && !pinned && (
          <a
            href={payHref}
            data-rfw-cta="topbar"
            className="inline-flex min-h-10 items-center bg-[#ffd57a] px-4 text-sm font-semibold text-[#1b1720] transition-colors hover:bg-[#ffe3a3]"
            style={{ fontFamily: BODY_FONT }}
          >
            {payLabel()}
          </a>
        )}
      </div>
    </header>
  );
}
