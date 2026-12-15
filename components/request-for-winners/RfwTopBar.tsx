import Link from "next/link";

import { Wordmark } from "@/components/brand/Wordmark";

/**
 * The thin bar on the pay page: the passionseed wordmark home, nothing else
 * to tap. The main page has its own (RfwPinnedBar). The site's app nav is
 * hidden on these pages (components/layout.tsx).
 */
export function RfwTopBar() {
  return (
    <header className="relative z-10 mx-auto flex h-16 max-w-6xl items-center px-5 sm:px-10">
      <Link href="/" aria-label="PassionSeed หน้าแรก" className="text-[22px] text-[#faf8f4]">
        <Wordmark />
      </Link>
    </header>
  );
}
