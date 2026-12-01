"use client";

import type { ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

/** A link to another checklist item that also opens it (a plain #link would leave the <details> shut). */
export function OpenItemLink({ target, children }: { target: string; children: ReactNode }) {
  return (
    <a
      href={`#${target}`}
      onClick={(e) => {
        const el = document.getElementById(target);
        if (el instanceof HTMLDetailsElement) {
          e.preventDefault();
          el.open = true;
          el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }}
      className="underline underline-offset-4"
      style={{ color: EL.cream, fontWeight: 400 }}
    >
      {children}
    </a>
  );
}
