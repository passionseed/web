import { ArrowUpRight, Loader2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

import buttons from "./buttons.module.css";
import { RFW, SOON_TH, priceLine } from "./facts";

/** Building blocks shared by the Request for Winners pages (info, parent, welcome). */

export const BODY_FONT = "var(--font-bai-jamjuree), sans-serif";
export const LINE = "border-[#f3efe6]/15";

/** A fact, or a quiet "announced soon" when the brain still says (fill in). */
export function Fact({ value }: { value: string | null }) {
  if (value) return <>{value}</>;
  return (
    <span className="border-b border-dashed border-[#f3efe6]/40" style={{ color: EL.creamSoft }}>
      {SOON_TH}
    </span>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2
      className="text-[#faf8f4]"
      style={{
        fontFamily: EL_FONT.display,
        fontSize: "clamp(2rem, 4.5vw, 3.5rem)",
        fontWeight: 200,
        lineHeight: 1.15,
      }}
    >
      {children}
    </h2>
  );
}

/** A label on the left, its answer on the right; stacks on phones. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li
      className={`grid grid-cols-1 gap-2 border-b ${LINE} py-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:gap-8`}
    >
      <span className="text-xl text-[#faf8f4] sm:text-2xl" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
        {label}
      </span>
      <span className="text-base leading-relaxed text-[#e8e3d9] sm:text-lg" style={{ fontFamily: BODY_FONT }}>
        {children}
      </span>
    </li>
  );
}

/**
 * A full-width band with a hairline on top. `track` names it for the funnel
 * (RfwTracker counts people who scroll it into view).
 */
export function Section({ children, track }: { children: ReactNode; track?: string }) {
  return (
    <section className={`border-t ${LINE} py-20 sm:py-28`} data-rfw-section={track}>
      <div className="mx-auto max-w-6xl px-5 sm:px-10">{children}</div>
    </section>
  );
}

/** The program name in the flame italic every Request for Winners page opens with. */
export function Kicker({ children }: { children: ReactNode }) {
  return (
    <p
      className="text-2xl italic sm:text-3xl"
      style={{ fontFamily: EL_FONT.display, fontWeight: 300, color: EL.flameCore }}
    >
      {children}
    </p>
  );
}

/** The big light headline under the kicker. */
export function Headline({ children }: { children: ReactNode }) {
  return (
    <h1
      className="mt-4 max-w-4xl text-[#faf8f4]"
      style={{
        fontFamily: EL_FONT.display,
        fontSize: "clamp(2.5rem, 6.5vw, 5.5rem)",
        fontWeight: 200,
        lineHeight: 1.1,
      }}
    >
      {children}
    </h1>
  );
}

export const TEXT_LINK = "text-base text-[#e8e3d9] underline underline-offset-4 hover:text-[#faf8f4]";

/** The white pill from the login page: the one main button on a screen. */
export const PAY_BUTTON = buttons.primary;
/** The login page's glass pill, for the second button. */
export const GHOST_BUTTON = buttons.ghost;

/** What sits inside a pill: the words on the left, an icon on the right (a spinner while busy). */
export function ButtonFace({ children, icon: Icon = ArrowUpRight, busy = false }: { children: ReactNode; icon?: LucideIcon; busy?: boolean }) {
  return (
    <>
      <span>{children}</span>
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Icon aria-hidden="true" />}
    </>
  );
}

/** "สมัครและจ่าย ฿499": the button says what it does and what it costs. */
export function payLabel(): string {
  const price = priceLine(RFW.priceBaht);
  return price && RFW.priceBaht ? `สมัครและจ่าย ${price}` : "สมัคร";
}
