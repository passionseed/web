/**
 * Shapes shared by the SHIFT High Island web prototype (/shift/island).
 *
 * Client-safe: no server imports. The JSON shapes mirror what the
 * public.shift_quest_* functions return (migrations 2026111109*); the
 * database stays the only place where rules live.
 */
import type { SocialState } from "@/lib/shift-island/social";
import type { Session } from "@/bot/src/quests/api";
import type { CanvasLinkState } from "@/lib/shift-island/quest-canvas";
import type { BuildState, PlotPiece } from "@/lib/shift-island/builds";
import type { TreeStyle } from "@/lib/shift-island/tree-style";

import type { AwayState, CharacterStats, IslandConsent, IslandNews } from "./playerTypes";

export type { Session as QuestSession } from "@/bot/src/quests/api";

export type ProjectRoute = "software" | "creative" | "service" | "other";
export const PROJECT_ROUTES: readonly ProjectRoute[] = ["software", "creative", "service", "other"];

export type QuestState =
  | "active"
  | "paused"
  | "submitted"
  | "clarification"
  | "approved"
  | "declined"
  | "appealed"
  | "archived";

/** Caps copied from the SQL (__check_len / __check_url). UI shows counters against these; actions enforce them. */
export const TEXT_LIMITS = {
  learned: 1000,
  stuck: 1000,
  proof: 2000,
  reflection: 2000,
  artifactUrl: 500,
  /** The check-in's intention (what the student means to do today); the database allows 500. */
  intention: 300,
  projectName: 80,
  ambition: 500,
  helpSummary: 1000,
  proposeTitle: 80,
  proposeWhy: 1000,
  proposeGoal: 1000,
  proposeCriteria: 1000,
  proposeNextStep: 500,
} as const;

export interface InFlight {
  instance_id: string;
  state: QuestState;
  version: number;
  mine: boolean;
  owner: string | null;
}

export interface IslandProject {
  id: string;
  name: string;
  route: ProjectRoute;
  slot: number;
  stage: number;
  milestones_done: number[];
  next_milestone: number | null;
  show_name: boolean;
  name_visible: boolean;
}
export interface IslandMilestone {
  milestone: number;
  template_id: string;
  title: string;
  purpose: string;
  evidence_criteria: string;
  reflection_prompt: string;
  done: boolean;
  in_flight: InFlight | null;
}
export interface SeasonUnlock {
  id: string;
  label: string;
  milestone_count: number;
  deadline: string;
  earned: boolean;
  expired?: boolean;
}
export interface SeasonGoal {
  milestone: number;
  target: number;
  count: number;
  deadline: string;
  unlock: string | null;
  reached: boolean;
  reached_at?: string | null;
}
export interface SeasonView {
  id?: string;
  name: string;
  starts_on?: string;
  ends_on?: string;
  demo_day: string;
  days_to_demo: number;
  table_bar: number;
  stage_bar: number;
  stage_at_cutoff: number;
  season_milestones?: number[];
  qualifies: "stage" | "table" | null;
  stage_with_pending?: number;
  qualifies_with_pending?: "stage" | "table" | null;
  goal: SeasonGoal | null;
  unlocks: SeasonUnlock[];
}
/** shift_quest_island(actor) */
export interface IslandView {
  project: IslandProject | null;
  milestones: IslandMilestone[];
  taps_today: number;
  resting: boolean;
  season: SeasonView | null;
}
/** One plot of shift_quest_island_map (same fields as IslandPlot in bot/src/quests/island/render.ts). */
export interface IslandMapPlot {
  slot: number;
  stage: number;
  visitor: boolean;
  key: boolean;
  helper: boolean;
  lantern: boolean;
  name: string | null;
  mine: boolean;
  plain: boolean;
  /** Roots level 1..3 (shift_quest_island_roots, schema 10, merged by slot); absent is 0. Schema 11 overrides the member plot with its own roots. Never on a plain plot. */
  roots?: number;
  /** The team's tree colours (shift_quest_island_styles, schema 13, merged by slot; the caller's own plot uses their live tree). Only on a plot whose name is visible; absent draws the default tree. */
  style?: TreeStyle;
  /** A seed is planted (stage 0 draws a planted seed instead of bare soil). */
  seeded?: boolean;
  /** The pieces built around the tree (shift_quest_builds, merged by slot). Only where the viewer may see the tree; never on a plain plot. */
  builds?: PlotPiece[];
}

/** shift_quest_tree_get(actor): the caller's team tree (schema 13). */
export interface MyTree {
  seed: string | null;
  equipped: TreeStyle;
  owned: string[];
  gifts: { id: string; options: string[] }[];
  roots: { count: number; recent: number };
  stage: number;
  /**
   * The project's current ambition (its own team only), or null: the seed
   * pickers prefill their line with it, and the planted line becomes it.
   * Absent reads as none.
   */
  ambition?: string | null;
}
/** shift_quest_island_map(actor) */
export interface IslandMapData {
  plots: IslandMapPlot[];
  goal: (SeasonGoal & { reached_at?: string | null }) | null;
  season: { name: string; demo_day: string; days_to_demo: number } | null;
}

export interface QuestMine {
  instance_id: string;
  state: QuestState;
  version: number;
  updated_at: string;
  latest_submission: { revision: number; status: string; created_at: string } | null;
  latest_review: {
    outcome: "approved" | "clarification" | "declined" | string;
    feedback: string | null;
    created_at: string;
  } | null;
}
export interface BoardMain {
  milestone: number;
  template_id: string;
  slug: string;
  title: string;
  purpose: string;
  evidence_criteria: string;
  reflection_prompt: string;
  done: boolean;
  in_flight: InFlight | null;
  mine: QuestMine | null;
}
export interface BoardSide {
  template_id: string;
  slug: string;
  title: string;
  purpose: string;
  examples: string;
  evidence_criteria: string;
  reflection_prompt: string;
  route_keys: ProjectRoute[] | null;
  route_match: boolean;
  branch_of: number | null;
  requires_milestones: number[];
  requires_slugs: string[];
  icon: string | null;
  repeatable: boolean;
  sort_order: number;
  locked: boolean;
  missing_milestones: number[];
  missing_slugs: string[];
  approved: boolean;
  mine: QuestMine | null;
}
export interface BoardProposed extends QuestMine {
  title: string;
  goal: string;
  criteria: string;
}
export interface BoardHelp {
  id: string;
  instance_id: string | null;
  status: "open" | "claimed";
  visibility: "community" | "mentors";
  created_at: string;
}
/** shift_quest_board(actor) */
export interface QuestBoard {
  project: { id: string; route: ProjectRoute; stage: number; milestones_done: number[] } | null;
  main: BoardMain[];
  side: BoardSide[];
  proposed: BoardProposed[];
  help_open: BoardHelp[];
}
/** A pending invite from shift_quest_project_list (status === "invited"). */
export interface ProjectInvite {
  projectId: string;
  name: string;
  route: ProjectRoute;
  inviter: string | null;
}

/**
 * Safe to pass to client components, and only to the viewer it describes.
 * Contains only the viewer's own avatar URL (which embeds their own Discord
 * id); never anyone else's. Never contains the Discord id as a field.
 */
export interface ViewerCard {
  name: string;
  /** Normalized on the server (avatar.ts): a Discord CDN avatar as a 64px PNG, or null. */
  avatarUrl: string | null;
  staff: boolean;
  /**
   * Holds the 'admin' application role (session.roles). Only shows the admin's
   * own reset control; the database checks the role again on every call.
   * Absent reads as false.
   */
  admin?: boolean;
}

export type IslandViewer =
  | { state: "signed_out" }
  /** Signed in (e.g. Google) without a Discord identity. */
  | { state: "no_discord"; accountLabel: string | null }
  | { state: "unavailable"; reason: "not_configured" | "schema_outdated" | "db_error" }
  | {
      state: "not_eligible";
      me: ViewerCard;
      reason: "no_role" | "not_in_guild" | "pilot_closed" | "discord_unavailable";
    }
  /** Eligible, session.onboarded === false. */
  | { state: "not_started"; me: ViewerCard; actor: string; userId: string }
  | { state: "ready"; me: ViewerCard; actor: string; userId: string; session: Session };
export type ReadyViewer = Extract<IslandViewer, { state: "ready" }>;
// RULE: `actor` (the Discord snowflake) and `userId` (the Supabase user id, for
// whiteboard reads) are server-only. Never pass an IslandViewer with either to a
// client component.

export interface IslandPageData {
  /** Loaded only for an application admin, with a second role check in Postgres. */
  adminOverview?: import("./adminTypes").AdminIslandOverview | null;
  me: ViewerCard;
  /**
   * session.member_id: the quest member uuid (never the Discord id). The
   * client keys this browser's private day intention on it, so a shared
   * device never shows one student's intention to another. Optional so older
   * fixtures keep compiling; absent or null keeps nothing on the device.
   */
  memberId?: string | null;
  /** session.unread */
  unread: number;
  island: IslandView;
  map: IslandMapData;
  /** The caller's own tree (schema 13); null below it, without a project, or when the read fails. */
  tree?: MyTree | null;
  /** null when island.project is null */
  board: QuestBoard | null;
  /** only loaded when island.project is null, else [] */
  invites: ProjectInvite[];
  /**
   * Whether the quest project is linked to a SHIFT canvas (shift_quest_canvas_get).
   * Only the time: board and frame ids stay on the server. {linked:false} without
   * a project, or when the read fails.
   */
  canvasLink: CanvasLinkState;
  /**
   * Who is coworking in the SHIFT voice channel right now, as a count only
   * (shift_quest_campfire with names = false). Optional so older fixtures keep
   * compiling. null: no coworking channel set, the function is missing, or the
   * read failed; the world then draws no campfire.
   */
  campfire?: CampfireSummary | null;
  /**
   * The ⋯ menu's "เสนอไอเดีย / แจ้งบั๊ก" link,
   * https://discord.com/channels/<guild>/<suggest channel>
   * (shift_quest_island_links). Optional so older fixtures keep compiling.
   * null: no suggestions channel set, no guild configured, or the read failed;
   * the menu then hides the link.
   */
  suggestUrl?: string | null;
  /**
   * The viewer's own character sheet numbers and coin summary
   * (shift_quest_character). Optional so older fixtures keep compiling.
   * null: the function is missing or the read failed; no character stats
   * and no coin pill.
   */
  character?: CharacterStats | null;
  /**
   * Parent consent (or the adult's own) for appearing in public, redeeming
   * and money prizes (shift_quest_consent_get plus the SHIFT import).
   * null: the function is missing or the read failed; nothing is gated in the UI.
   */
  consent?: IslandConsent | null;
  /**
   * The AI island news of opted-in teams (shift_quest_island_news). null:
   * missing, failed, or the digest is off; no news menu row, no team cards.
   */
  news?: IslandNews | null;
  /**
   * Photo evidence and changing the team's problem line (schema 14). False
   * or absent on an older database or when the version read fails: no photo
   * picker, no เปลี่ยน.
   */
  photos?: boolean;
  /** The peer check (schema 15). False or absent on an older database or when the version read fails. */
  peer?: boolean;
  /**
   * Today's visitors for the plaza (shift_quest_island_visitors, schema 18):
   * how many checked in on the Bangkok day and how many of the viewer's own
   * team did. Two integers, never a name. Optional so older fixtures keep
   * compiling. null: an older database or a failed read; no figures drawn.
   */
  visitors?: import("@/lib/shift-island/visitors").IslandVisitors | null;
  /**
   * The deep fire (กองไฟโฟกัส, shift_quest_deepfire, schema 22): the lobby's
   * join link and whether the bot that builds the rooms is there. Optional so
   * older fixtures keep compiling. null: no lobby set, an older database, a
   * failed read or no guild known; the plaza then draws no deep fire.
   */
  deepfire?: DeepFire | null;
  /**
   * A SHIFT cohort round is in session on the server's Bangkok day
   * (lib/shift/voiceWindow.ts roundsInSession): shift-voice records voice
   * time in every voice channel that week, the deep fire's rooms included.
   * The deep fire's sheet says so only then. Absent reads as false.
   */
  cohortWeek?: boolean;
  /**
   * The come-back DM and the return card (shift_quest_away_state, schema 23):
   * the switch, the viewer's own DM choice, and whether to ask for it or open
   * the return card. Optional so older fixtures keep compiling. null: an
   * older database or a failed read; no strip, no settings line, no card.
   */
  away?: AwayState | null;
  /**
   * The daily line and the lanterns' turnout (20261130100000,
   * shift_quest_island_daily). Optional so older fixtures keep compiling.
   * null: before the migration or the read failed; the next-step card still
   * offers today's line, and the lanterns follow the island goal.
   */
  daily?: import("@/lib/shift-island/daily").IslandDaily | null;
  /** Build on your plot (20261130110000): earned pieces and the plot's pieces. Null before it, on failure: no build button. */
  builds?: BuildState | null;
  /**
   * People on the island (shift_quest_social, 20261130120000): mentor-seen
   * quests, peer checks on the viewer's work, peers' works waiting, the daily
   * DM switch. Optional so older fixtures keep compiling; null: an older
   * database or a failed read, nothing extra shows.
   */
  social?: SocialState | null;
  /**
   * The peer update round (shift_quest_update_round, 20261130140000): tonight's
   * round, the caller's seat and the total booked (never who), and tomorrow's
   * booking after tonight's round time. Optional so older fixtures keep
   * compiling; null: no round tonight and none bookable, an older database or
   * a failed read; the today sheet is the daily line as before.
   */
  round?: import("@/lib/shift-island/updateRound").UpdateRoundState | null;
  /**
   * Time together in Discord voice (shift_quest_together, 20261130150000): the
   * viewer's own and their team's minutes today, and whether the team is in
   * voice now. Optional so older fixtures keep compiling; null: nothing shows.
   */
  together?: import("@/lib/shift-island/together").TogetherState | null;
  /**
   * P'Seed's encounter (shift_quest_encounters, 20261130160000): the viewer's
   * own waiting encounters and the team's unopened chests. Optional so older
   * fixtures keep compiling; null: no chest shows.
   */
  encounter?: import("@/lib/shift-island/encounter").EncounterState | null;
  /**
   * "คุยกับพี่" (shift_quest_talk_state, 20261201220000): whether a mentor can
   * be asked now, the hours, and the viewer's newest request of the Bangkok
   * day (waiting, answered with the room's link, or missed). Optional so older
   * fixtures keep compiling; null: switched off, staff, an older database or
   * a failed read; no คุยกับพี่ button.
   */
  talk?: import("@/lib/shift-island/talk").TalkState | null;
}

/**
 * The deep fire on the page: the lobby's link
 * (https://discord.com/channels/<guild>/<lobby>) and whether the bot beat
 * ready in the last 3 minutes. Nothing about anyone in a room.
 */
export interface DeepFire {
  joinUrl: string;
  live: boolean;
}

/** Page payload for the voice campfire: no names, no ids. */
export interface CampfireSummary {
  count: number;
  /** https://discord.com/channels/<guild>/<channel> */
  joinUrl: string;
}
/** loadCampfire({ names: true }): display names as Discord shows them in the server, sanitised. */
export interface CampfireNames {
  count: number;
  names: string[];
  joinUrl: string;
}
/** loadCampfire: the database says no coworking channel is set; the island draws no campfire. */
export interface CampfireNone {
  none: true;
}

export type IslandActionResult<T = null> =
  | { ok: true; data: T }
  | {
      ok: false;
      /** Thai, user-facing. */
      error: string;
      /** sq code or 'invalid_input' | 'signed_out' | 'not_eligible' | 'not_started' | 'unavailable' | 'busy' | 'unknown' */
      code: string;
    };
export interface QuestSubmitResult {
  instanceId: string;
  revision: number;
  created: boolean;
  /** The saved submission, for attaching photos to it (schema 14); null when the database did not say. */
  submissionId?: string | null;
  /**
   * The quest's gift for the team's tree (schema 13): the first submit of each
   * quest gives one, ever. Null below schema 13, on a resubmit, with nothing
   * left to own, or when asking for it failed (the submit is saved either way).
   */
  gift?: { id: string; options: string[] } | null;
  /** The team's tree to draw the gift's options on; null whenever gift is null. */
  tree?: MyTree | null;
}

export type TileStatus =
  | "locked"
  | "available"
  | "active"
  | "paused"
  | "submitted"
  | "clarification"
  | "appealed"
  | "declined"
  | "held"
  | "done";
