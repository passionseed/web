"use client";

import { useState } from "react";

import { tryTap } from "@/components/next/tools/logic";
import { ToolView } from "@/components/next/tools/ToolView";
import { THING } from "@/lib/next/proof/copy";
import type { Handover, Moment } from "@/lib/next/types";
import { emptyToolState } from "@/lib/next/world/tools";
import { cn } from "@/lib/utils";

import css from "./proof.module.css";

/** The thing the team handed over, that very version, to hold and tap. Taps stay on this screen and never count as use. */
export function OpenThing({ handover, now }: { handover: Handover; now: Moment }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(emptyToolState);
  return (
    <div>
      <button type="button" className={css.link} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? THING.close : THING.open(handover.version)}
      </button>
      <div className={css.fold} data-open={open}>
        <div>
          {open && (
            <div className={css.phone} data-paper={handover.tool.paper || undefined}>
              <div className={cn("nx", css.phoneScreen)}>
                <ToolView
                  tool={handover.tool}
                  state={state}
                  now={now}
                  preview
                  onTap={(tap) => setState((s) => tryTap(handover.tool, s, tap, now).state)}
                />
              </div>
              <p className={css.phoneNote}>{handover.tool.paper ? THING.onPaper : THING.note}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
