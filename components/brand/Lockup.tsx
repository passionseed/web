import Image from "next/image";

import { Wordmark } from "./Wordmark";

/** The approved lockup: the seed mark and the wordmark, as in the site header (components/site/SiteNav). */
export function Lockup({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Image src="/passion-seed-logo.png" alt="" width={30} height={30} unoptimized />
      <Wordmark className="text-lg text-[#f5f5f7]" />
    </span>
  );
}
