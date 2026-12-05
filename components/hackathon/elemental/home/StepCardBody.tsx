import { ChevronRight, type LucideIcon } from "lucide-react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

/**
 * The look of a quiet card under the main one, shared by the cards that are
 * links (StepCard) and the team board card, which is a button when the team
 * has no board yet. standout: filled with flame and ink text (cream on flame
 * is too faint, brand.ts), for the one card that must catch the eye.
 */
export function stepCardFrame(standout?: boolean) {
  return {
    className: `group flex w-full items-center gap-4 rounded-2xl p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 ${standout ? "hover:brightness-105" : "hover:bg-black/[0.03]"}`,
    style: standout ? { backgroundColor: EL.flame, color: EL.ink } : { boxShadow: `inset 0 0 0 1px ${EL.ink}26` },
  };
}

export type StepCardContent = { icon: LucideIcon; title: string; body: string; link: string; standout?: boolean };

export function StepCardBody({ icon: Icon, title, body, link, standout }: StepCardContent) {
  return (
    <>
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: standout ? `${EL.ink}1a` : `${EL.ink}0d` }}>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1 space-y-0.5">
        <span className={`block font-semibold ${standout ? "text-lg" : ""}`}>{title}</span>
        <span className="block text-sm" style={{ color: standout ? EL.ink : EL.inkSoft }}>
          {body}
        </span>
        <span className={`block pt-1 text-sm font-semibold ${standout ? "underline underline-offset-4" : ""}`} style={{ color: standout ? EL.ink : EL.flame }}>
          {link}
        </span>
      </span>
      <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5" style={{ color: standout ? EL.ink : EL.inkSoft }} />
    </>
  );
}
