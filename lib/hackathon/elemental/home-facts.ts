import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import type { BeforeStartData } from "@/components/hackathon/elemental/research/BeforeStart";
import type { PublicRegistration } from "@/lib/supabase/hackathon-event-registrations";

import { needsTeammates } from "./community-links";
import { parentStateDone } from "./research";
import type { HomeFacts } from "./home-phase";
import { teamChangeOpen } from "./team-change";
import type { ElementKey } from "./team-element";

/** Everything the hackathon home shows, loaded on the server (home-data.ts) or made up by the demo. */
export type HomeData = {
  token: string;
  reg: PublicRegistration;
  links: { line: string | null; discord: string | null };
  /** The find-a-team OpenChat. */
  teamUpUrl: string | null;
  /** The share page, while sharing is open. */
  shareHref: string | null;
  /** The Elemental island, once its flag is on. */
  islandUrl: string | null;
  /** The mentors page (#474), once ELEMENTAL_MENTORS_LIVE is on. */
  mentorsUrl: string | null;
  boardName: string | null;
  /** Board names can be set now (teamStyleEditable). */
  canName: boolean;
  /** #451's questionnaire and parent sign-off, with the hand-in. Null when it can't be read. */
  beforeStart: BeforeStartData | null;
  element: ElementKey | null;
};

/** What the next-step picker and checklist need, from the loaded data. */
export function homeFacts(data: HomeData, now: Date = new Date()): HomeFacts {
  const { reg, beforeStart } = data;
  return {
    discordConnected: reg.discordLinked || reg.discordJoined,
    needsTeammates: needsTeammates(reg, ELEMENTAL.teamMin),
    teamChangeOpen: teamChangeOpen(now),
    boardNamed: data.canName ? Boolean(data.boardName) : null,
    beforeStartDone: beforeStart
      ? beforeStart.members.every((m) => m.answered && parentStateDone(m.parent))
      : null,
    handedIn: Boolean(beforeStart?.handedIn),
    islandOpen: Boolean(data.islandUrl),
  };
}
