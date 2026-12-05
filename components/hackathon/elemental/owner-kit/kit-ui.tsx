import type { ReactNode } from "react";

import { EL, EL_FONT } from "@/components/hackathon/poster/elemental/brand";

/**
 * Small pieces of the owner pages' look with no server imports, so client
 * components (the status block) can use them too. OwnerFrame re-exports them.
 */

export const RULE = "1px solid rgba(243,239,230,0.28)";

export function Tag({ children, color, size = 14 }: { children: ReactNode; color?: string; size?: number }) {
  return <span style={{ fontFamily: EL_FONT.mono, fontSize: size, color: color ?? EL.creamSoft }}>[{children}]</span>;
}

export type DoneMark = "done" | "todo" | "optional";

const MARK_TEXT: Record<DoneMark, string> = { done: "ทำแล้ว", todo: "ยังไม่ได้ทำ", optional: "ไม่บังคับ" };

export function doneMark({ done, optional = false }: { done: boolean; optional?: boolean }): DoneMark {
  if (done) return "done";
  return optional ? "optional" : "todo";
}

/**
 * The state mark in front of a to-do: an empty ring, filled with ✓ when done.
 * Round, so it doesn't read as a checkbox next to the form's real ones.
 * Screen readers hear the state first.
 */
export function DoneBox({ mark, accent }: { mark: DoneMark; accent: string }) {
  const done = mark === "done";
  return (
    <>
      <span
        className="mt-1 flex h-6 w-6 flex-none items-center justify-center rounded-full text-[14px] leading-none"
        style={{ border: `1.5px solid ${done ? accent : "rgba(243,239,230,0.6)"}`, background: done ? accent : "transparent", color: EL.ink }}
        aria-hidden="true"
      >
        {done ? "✓" : ""}
      </span>
      <span className="sr-only">{MARK_TEXT[mark]}: </span>
    </>
  );
}
