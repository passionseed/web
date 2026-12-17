import { EL, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";

/** Shared look for the judge desk pieces. */

export type SignedLink = { o?: unknown; el?: unknown; s?: unknown };
export type ElementInfo = Record<string, { th: string; color: string }>;

export const soft = { color: EL.creamSoft, fontWeight: 300 } as const;
export const fine = { color: EL_GROUND.fine } as const;

/** A visible keyboard focus ring in the action colour. */
export const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd57a]";

export const timeTh = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
