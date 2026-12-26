"use client";

import { useEffect, useState } from "react";

import { newInkFor, newVerdictFor } from "@/lib/next/proof";
import type { Decision } from "@/lib/next/types";
import { useWorld } from "@/lib/next/world/store";

export interface FreshInk {
  ids: ReadonlySet<string>;
  /** The keep or stop they haven't seen yet: the moment the page opens with. */
  verdict?: Decision;
}
const NOTHING: FreshInk = { ids: new Set() };

/**
 * What turned from pencil to pen on this record since the reader last looked. Taken once
 * when they arrive, then marked as seen, so they watch it happen exactly one time.
 */
export function useFreshInk(makerId: string): FreshInk {
  const { world, me, ready, act } = useWorld();
  const [fresh, setFresh] = useState<FreshInk>(NOTHING);
  const readerId = me?.id;
  useEffect(() => {
    if (!ready || !readerId) return;
    const ids = newInkFor(world, readerId, makerId);
    setFresh(ids.length ? { ids: new Set(ids), verdict: newVerdictFor(world, readerId, makerId) } : NOTHING);
    if (ids.length) act("sawRecord", { makerId });
    // Only on arrival: the world changes right after, because reading is itself recorded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, readerId, makerId]);
  return fresh;
}
