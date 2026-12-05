import type { ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

import { RULE } from "./kit-ui";

/**
 * One section of the owner pages that opens and closes (Big, 2026-12-01: "the
 * owner kit shouldn't only be a long page"). A native <details>, so it works
 * before JavaScript loads, inside LINE's browser, and with a screen reader,
 * which hears it as a button that is expanded or collapsed. Closed, it shows
 * its title and a one-line summary; `lead` is a tick box (DoneBox) for a
 * to-do, or a [01] tag for reading. `defaultOpen` only sets how it starts:
 * after that it's the reader's. No animation, so nothing moves for people who
 * asked for reduced motion. FoldHashOpener makes #links open it.
 */
export function Fold({
  id,
  defaultOpen = false,
  lead,
  title,
  when,
  summary,
  indent = false,
  children,
}: {
  id?: string;
  defaultOpen?: boolean;
  lead?: ReactNode;
  title: ReactNode;
  /** A short time or note after the title, in brackets. */
  when?: string;
  /** The one line shown while closed. */
  summary?: ReactNode;
  /** Line the body up under the title (for to-dos with a tick box). */
  indent?: boolean;
  children: ReactNode;
}) {
  return (
    <div style={{ borderTop: RULE }}>
      <details id={id} open={defaultOpen} className="group scroll-mt-6">
        <summary
          className="flex min-h-[64px] cursor-pointer list-none items-start gap-3 py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 [&::-webkit-details-marker]:hidden"
          style={{ outlineColor: EL.cream }}
        >
          {lead && <span className="flex flex-none">{lead}</span>}
          <span className="min-w-0 flex-1">
            <h2 className="text-[21px] leading-[1.35] sm:text-[24px]" style={{ fontWeight: 400 }}>
              {title}
              {when && <span style={{ fontWeight: 300, color: EL.creamSoft }}> ({when})</span>}
            </h2>
            {summary && (
              <span className="mt-0.5 block text-[16px] leading-[1.5]" style={{ fontWeight: 300, color: EL.creamSoft }}>
                {summary}
              </span>
            )}
          </span>
          <span className="mt-1 flex-none text-[16px] underline underline-offset-4 group-open:hidden" style={{ fontWeight: 300, color: EL.cream }} aria-hidden="true">
            เปิด
          </span>
          <span className="mt-1 hidden flex-none text-[16px] underline underline-offset-4 group-open:inline" style={{ fontWeight: 300, color: EL.creamSoft }} aria-hidden="true">
            ปิด
          </span>
        </summary>
        <div className={`pb-10 pt-1 ${indent ? "sm:pl-9" : ""}`}>{children}</div>
      </details>
    </div>
  );
}
