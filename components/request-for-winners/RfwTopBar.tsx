import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";

import { BODY_FONT } from "./parts";

/**
 * The thin bar on every Request for Winners page: the passionseed wordmark
 * home, and one way to apply. The site's app nav is hidden on these pages
 * (components/layout.tsx).
 */
export function RfwTopBar({ applyHref = "/request-for-winners#apply" }: { applyHref?: string }) {
  return (
    <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-10">
      <Link href="/" aria-label="PassionSeed หน้าแรก" className="text-[22px] text-[#faf8f4]">
        <Wordmark />
      </Link>
      <a
        href={applyHref}
        data-rfw-cta="topbar"
        className="border border-[#f3efe6]/40 px-4 py-2 text-sm text-[#faf8f4] transition-colors hover:border-[#ffd57a] hover:text-[#ffd57a]"
        style={{ fontFamily: BODY_FONT, fontWeight: 600 }}
      >
        สมัคร
      </a>
    </header>
  );
}
