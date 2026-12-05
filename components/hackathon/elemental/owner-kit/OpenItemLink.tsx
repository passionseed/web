"use client";

import type { ReactNode } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";

import { openFoldById, scrollToFold } from "./fold-hash";

/** A link to another checklist item that also opens it (a plain #link would leave the <details> shut). */
export function OpenItemLink({ target, children }: { target: string; children: ReactNode }) {
  return (
    <a
      href={`#${target}`}
      onClick={(e) => {
        if (openFoldById(target)) {
          e.preventDefault();
          scrollToFold(target);
        }
      }}
      className="underline underline-offset-4"
      style={{ color: EL.cream, fontWeight: 400 }}
    >
      {children}
    </a>
  );
}
