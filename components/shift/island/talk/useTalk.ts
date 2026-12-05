"use client";

import { useEffect, useRef, useState } from "react";

import type { readTalk } from "@/app/shift/island/talk-actions";
import { talkScreen, type TalkState } from "@/lib/shift-island/talk";

/** How often the sheet asks again while a request waits for a mentor. */
export const TALK_POLL_MS = 20_000;

/** How often the clock ticks for the waiting and answered states (the wait and the answered hour run out on a page left open). */
const TICK_MS = 15_000;

/**
 * The talk state the island shows: the page's read, replaced by the latest
 * answer from an action or a re-read until the page reads it again (a refresh
 * brings a new object and drops the local one).
 */
export function useTalkState(server: TalkState | null): [TalkState | null, (next: TalkState | null) => void] {
  const [seen, setSeen] = useState(server);
  const [local, setLocal] = useState<{ state: TalkState | null } | null>(null);
  if (seen !== server) {
    setSeen(server);
    setLocal(null);
  }
  return [local ? local.state : server, (state) => setLocal({ state })];
}

/** Unix seconds now, ticking while `active` (so a waiting request turns into the neutral note on time). */
export function useNowSeconds(active: boolean): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

/**
 * While `active` (the sheet is open) and the request waits for a mentor, asks
 * where it stands every TALK_POLL_MS and when the tab comes back into view,
 * never while the tab is hidden. A failed read changes nothing; the next one
 * tries again.
 */
export function useTalkPoll(
  state: TalkState | null,
  active: boolean,
  read: typeof readTalk,
  onState: (next: TalkState | null) => void,
): void {
  const now = useNowSeconds(active);
  const waiting = active && state != null && talkScreen(state, now).kind === "waiting";
  const latest = useRef(onState);
  useEffect(() => {
    latest.current = onState;
  });
  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    let busy = false;
    const ask = async () => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      try {
        const result = await read();
        if (!stopped && result.ok) latest.current(result.data.talk);
      } catch {
        // Offline or a failed request: the next tick tries again.
      } finally {
        busy = false;
      }
    };
    const timer = window.setInterval(() => void ask(), TALK_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void ask();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [waiting, read]);
}
