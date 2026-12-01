"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import type { AwayState } from "@/lib/supabase/shift-quests/playerTypes";

import { readStorySeen } from "../story/useStorySeen";

/** A beat after the student is back on the island, so the card never lands in the same frame as a closing sheet. */
export const ARRIVAL_MS = 600;

interface ReturnArrival {
  /** The return card is due (shift_quest_away_state's ask_return). */
  due: boolean;
  /** The crossing is on screen (useVoyage().open). */
  voyageOpen: boolean;
  /** The story is on screen (StoryLauncher's onOpenChange). */
  storyOpen: boolean;
  /** Anything else is open (a sheet, a quest starting): the card waits until it closes. */
  busy: boolean;
  /**
   * The student did something this visit that leaves no sheet open (the
   * day's check-in tap). Opening anything counts as well, through `busy`.
   */
  acted?: boolean;
  /** Opens the card: called at most once per page. */
  onArrive: () => void;
  /**
   * "Decided for this page", held by a parent that outlives this screen: IslandApp swaps the
   * no-plot island for the claimed one after a claim, and a card passed before it stays passed.
   * Absent: this screen's own.
   */
  decided?: RefObject<boolean>;
}

/**
 * When the return card opens: once per page, never as the first screen. It
 * waits for the student's first action this visit (anything opened, or the
 * check-in tap), then for them to be back on the island with nothing open,
 * and opens a beat later. Never over a sheet or the work, never during the
 * crossing or the story (a browser that has not seen the story plays it
 * first, as StoryLauncher's autoOpen does). A visit that ends before that
 * leaves it for the next one: the database still asks until it is answered.
 * Founder, 2026-11-29: keep the survey, but only after the first action.
 */
export function useReturnArrival({ due, voyageOpen, storyOpen, busy, acted = false, onArrive, decided: shared }: ReturnArrival): void {
  // Decided for this page: opened (and so answered or skipped).
  const own = useRef(false);
  const decided = shared ?? own;
  const storyPlayed = useRef(false);
  const arrive = useRef(onArrive);
  useEffect(() => {
    arrive.current = onArrive;
  });
  // The first action this visit: anything opened, or the check-in tap.
  const [hasActed, setHasActed] = useState(false);
  if ((busy || acted) && !hasActed) setHasActed(true);

  useEffect(() => {
    if (storyOpen) storyPlayed.current = true;
  }, [storyOpen]);

  useEffect(() => {
    if (decided.current || !due || !hasActed || busy) return;
    // The crossing and the story come first. An unseen story is about to open by itself.
    if (voyageOpen || storyOpen || (!storyPlayed.current && !readStorySeen())) return;
    const timer = window.setTimeout(() => {
      decided.current = true;
      arrive.current();
    }, ARRIVAL_MS);
    return () => window.clearTimeout(timer);
  }, [due, hasActed, voyageOpen, storyOpen, busy, decided]);
}

/**
 * The return card for one island screen: the stretch it opened for (kept
 * while it slides closed), or null before it opens or when it never does.
 * Never for staff. `onOpen` shows it (the screen's own panel).
 */
export function useReturnCard({
  away,
  staff,
  voyageOpen,
  storyOpen,
  busy,
  acted,
  onOpen,
  decided,
}: Omit<ReturnArrival, "due" | "onArrive"> & { away: AwayState | null | undefined; staff: boolean; onOpen: () => void }): string | null {
  const [from, setFrom] = useState<string | null>(null);
  const due = staff ? null : (away?.askReturn?.gapFrom ?? null);
  useReturnArrival({
    due: due != null,
    voyageOpen,
    storyOpen,
    busy,
    acted,
    decided,
    onArrive: () => {
      setFrom(due);
      onOpen();
    },
  });
  return from;
}
