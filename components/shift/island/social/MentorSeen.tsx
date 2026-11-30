"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { SocialState } from "@/lib/shift-island/social";

import { SOCIAL } from "./copy";

/** The viewer's own waiting quests: which a mentor opened, and how many peer checks each has. */
interface SeenMarks {
  seen: ReadonlySet<string>;
  checks: Readonly<Record<string, number>>;
}

const EMPTY: SeenMarks = { seen: new Set(), checks: {} };
const SeenContext = createContext<SeenMarks>(EMPTY);

/** Around the quest board: lets a tile say "พี่เลี้ยงเห็นงานแล้ว" without threading props through the board. */
export function MentorSeen({ social, children }: { social: SocialState | null | undefined; children: ReactNode }) {
  const value: SeenMarks = social ? { seen: new Set(social.seen), checks: social.checks } : EMPTY;
  return <SeenContext.Provider value={value}>{children}</SeenContext.Provider>;
}

/** Statuses where the work waits on a mentor. */
const WAITING = new Set(["submitted", "appealed"]);

/**
 * The quiet line on the viewer's own waiting quest: a mentor opened it, and
 * how many peers checked it. Null for anything else (another's quest, work
 * not waiting, nothing new).
 */
export function useSeenLine(instanceId: string | null, status: string): string | null {
  const marks = useContext(SeenContext);
  if (!instanceId || !WAITING.has(status)) return null;
  const parts: string[] = [];
  if (marks.seen.has(instanceId)) parts.push(SOCIAL.mentorSeen);
  const n = marks.checks[instanceId] ?? 0;
  if (n > 0) parts.push(SOCIAL.peerChecked(n));
  return parts.length ? parts.join(" · ") : null;
}
