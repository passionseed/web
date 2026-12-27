import { LogoMark } from "./LogoMark";
import { Wordmark } from "./Wordmark";

/** The approved lockup: the seed mark and the wordmark, as in the site header (components/site/SiteNav). */
export function Lockup({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <Wordmark className="text-lg text-[#f5f5f7]" />
    </span>
  );
}
