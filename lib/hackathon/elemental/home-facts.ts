import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import type { RsvpState } from "./demo-day-rsvp";
import type { BeforeStartData } from "@/components/hackathon/elemental/research/BeforeStart";
import type { PublicRegistration } from "@/lib/supabase/hackathon-event-registrations";

import { needsTeammates } from "./community-links";
import type { StoryProofStatus } from "./story-proof";
import type { TeamNameStyle } from "./team-style";
import { beforeStartMemberDone } from "./research";
import type { HomeFacts } from "./home-phase";
import { teamChangeOpen } from "./team-change";
import type { ElementKey } from "./team-element";
import type { TeamRoom } from "./team-room";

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
  /** The team's own whiteboard, once the bot has made it and this account is on it. */
  teamBoardUrl: string | null;
  /** The team has a board, but on the account that holds their Discord, not this one (sign in with Discord to open it). */
  teamBoardOtherAccount?: boolean;
  boardName: string | null;
  /** Board names can be set now (teamStyleEditable). */
  canName: boolean;
  /** #451's questionnaire and parent sign-off, with the hand-in. Null when it can't be read. */
  beforeStart: BeforeStartData | null;
  element: ElementKey | null;
  /** The team's name as the waiting room draws it, and what its styles can be. Null before the board launches, or when it can't load. */
  nameStyle: HomeNameStyle | null;
  /** The team's Discord room and why it isn't open yet. Null with no team, or when it can't be read. */
  teamRoom?: TeamRoom | null;
  /** The Demo Day form's state for a student on an invited team; null when not invited or it can't be read. */
  demoDay?: { state: RsvpState } | null;
};

/** What the home's waiting-room preview and style buttons need (components/hackathon/elemental/home/TeamNamePreview.tsx). */
export type HomeNameStyle = {
  /** The team's public board key: the lobby's placeholder name is made from it. */
  key: string;
  boardName: string | null;
  /** The saved style, as the lobby shows it (only what the team has unlocked). */
  style: TeamNameStyle;
  /** Devices over every member's share link, up to sign-up close. */
  devices: number;
  /** A member's Instagram Story proof was approved by staff: every style is open. */
  storyUnlocked: boolean;
  /** This person's own proof: none, waiting for staff, approved, or rejected. */
  storyProof: StoryProofStatus;
  /** Names and styles can still be changed (until the end of Demo Day). */
  editable: boolean;
};

/** What the next-step picker and checklist need, from the loaded data. */
export function homeFacts(data: HomeData, now: Date = new Date()): HomeFacts {
  const { reg, beforeStart } = data;
  return {
    discordConnected: reg.discordLinked || reg.discordJoined,
    needsTeammates: needsTeammates(reg, ELEMENTAL.teamMin),
    teamChangeOpen: teamChangeOpen(now),
    boardNamed: data.canName ? Boolean(data.boardName) : null,
    beforeStartDone: beforeStart ? beforeStart.members.every(beforeStartMemberDone) : null,
    handedIn: Boolean(beforeStart?.handedIn),
    islandOpen: Boolean(data.islandUrl),
  };
}
