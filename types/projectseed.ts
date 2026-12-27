/**
 * ProjectSeed cohort hub — see docs/project/PROJECTSEED-STRATEGY.md.
 *
 * The MVP audience is alumni. Student and mentor roles exist in the schema so
 * batch 1 does not need a migration to start, but nothing reads them yet.
 */

type PseedAudience = "alumni" | "student";
type PseedRole = "alumni" | "student" | "mentor";
type PseedPickStatus = "draft" | "submitted";

export interface PseedCohort {
  id: string;
  slug: string;
  name: string;
  audience: PseedAudience;
  discord_guild_id: string | null;
  starts_on: string | null;
  ends_on: string | null;
  is_active: boolean;
}

export interface PseedParticipant {
  id: string;
  cohort_id: string;
  user_id: string;
  role: PseedRole;
  status: string;
  display_name: string | null;
  discord_user_id: string | null;
  discord_username: string | null;
  discord_linked_at: string | null;
  timezone: string;
  /** Channel ping is opt-out, DM is opt-in — see PROJECTSEED-SAFEGUARDING §3. */
  notify_channel: boolean;
  notify_dm: boolean;
  notify_lead_minutes: number;
  /** Do not ping me into a room this empty. */
  notify_min_people: number;
}

export interface PseedProjectOption {
  id: string;
  slug: string;
  title: string;
  summary: string;
  detail: string | null;
  difficulty: string;
  tags: string[];
  sort_order: number;
}

export interface PseedProjectPick {
  id: string;
  participant_id: string;
  project_option_id: string | null;
  custom_title: string | null;
  what_build: string | null;
  why_this: string | null;
  who_for: string | null;
  first_step: string | null;
  /** Free text, lowercased, max 5. What the room searches on. */
  tags: string[];
  status: PseedPickStatus;
  submitted_at: string | null;
}

/**
 * One person's presence in one hour, with what they are building.
 *
 * Flat rather than nested per slot because that is the shape the RPC returns
 * and the shape a heatmap cell needs after one `groupRosterBySlot` pass.
 */
export interface PseedSlotRosterEntry {
  day_of_week: number;
  hour_of_day: number;
  participant_id: string;
  display_name: string | null;
  project_title: string | null;
  tags: string[];
  is_me: boolean;
}

/**
 * What actually happened, as opposed to what was declared.
 *
 * Every field is zero until the Discord bot (PS-213) starts writing voice
 * sessions. Shown as a real zero rather than hidden, because "0 hours recorded"
 * is the honest state and hiding it would make declared hours look like
 * attendance.
 */
export interface PseedParticipantStats {
  recorded_seconds: number;
  session_count: number;
  last_seen_at: string | null;
  /** Sessions that started inside an hour the participant had declared. */
  kept_slot_count: number;
}

/** A tag and how many people in the cohort are using it. */
export interface PseedTagCount {
  tag: string;
  participant_count: number;
}

/** One occupied cell of the weekly grid, aggregated across the cohort. */
export interface PseedHeatmapCell {
  day_of_week: number;
  hour_of_day: number;
  participant_count: number;
  includes_me: boolean;
}

/** A slot the current participant marked. day 0 = Monday, hour is 0–23 local. */
export interface PseedSlot {
  day: number;
  hour: number;
}

/**
 * Everything the hub needs in one shape. Assembled server-side so each step of
 * the flow can decide what to show without its own round trip.
 */
export interface PseedHubState {
  cohort: PseedCohort;
  participant: PseedParticipant;
  pick: PseedProjectPick | null;
  options: PseedProjectOption[];
  mySlots: PseedSlot[];
  heatmap: PseedHeatmapCell[];
  /** Who is in each slot and what they are building. */
  roster: PseedSlotRosterEntry[];
  /** What the whole room is working on, most common first. */
  cohortTags: PseedTagCount[];
  /** Recorded attendance for the current participant. */
  stats: PseedParticipantStats;
  participantCount: number;
}

type PseedStepId = "discord" | "project" | "brief" | "schedule";

export interface PseedStep {
  id: PseedStepId;
  label: string;
  hint: string;
  href: string;
  done: boolean;
}
