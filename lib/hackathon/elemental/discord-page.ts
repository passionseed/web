import { ISLAND_CONFLICT_ERROR, isServerLimitError } from "./discordLink";

/**
 * The permanent Discord link, /hackathon/discord (HAC-117). Pure: what the
 * page asks the signed-in student to do next, from their sign-up and a live
 * look at the Discord server. The page and the staff roster share it, so
 * staff see the same reason the student sees.
 */

export type DiscordFacts = {
  /** discord_user_id is set. */
  linked: boolean;
  /** discord_joined_at is set: the bot added them once. */
  joinedRecorded: boolean;
  /** A live look at the server right now; null when Discord couldn't be asked. */
  inServer: boolean | null;
  /** discord_error, as stored. */
  error: string | null;
};

export type DiscordStep =
  /** This Discord holds another paid sign-up's seat: staff fix it, never a button. */
  | { kind: "conflict" }
  /** No Discord on the sign-up yet. */
  | { kind: "connect" }
  /**
   * Linked, but not set up in the server. server_limit: their Discord is in
   * 100 servers; left: they were in once; failed: the join never worked;
   * unrecorded: in the server (through the invite) but the bot never added
   * them, so no event role or team room yet.
   */
  | { kind: "rejoin"; reason: "server_limit" | "left" | "failed" | "unrecorded" }
  /** In the server: open the team room. */
  | { kind: "ready" };

export function discordStep(facts: DiscordFacts): DiscordStep {
  if (facts.error === ISLAND_CONFLICT_ERROR) return { kind: "conflict" };
  if (!facts.linked) return { kind: "connect" };
  // Without a live answer, trust what the bot recorded.
  const inServer = facts.inServer ?? facts.joinedRecorded;
  if (inServer && facts.joinedRecorded) return { kind: "ready" };
  if (inServer) return { kind: "rejoin", reason: "unrecorded" };
  if (facts.error && isServerLimitError(facts.error)) return { kind: "rejoin", reason: "server_limit" };
  return { kind: "rejoin", reason: facts.joinedRecorded ? "left" : "failed" };
}

/** Staff wording for a stored discord_error (never shown to students). */
export function discordErrorLabel(error: string | null): string | null {
  if (!error) return null;
  if (error === ISLAND_CONFLICT_ERROR) return "Discord holds another paid sign-up's seat";
  if (error === "not_in_server") return "Bot could not add them (no join permission from Discord)";
  if (isServerLimitError(error)) return "Their Discord is in 100 servers";
  return error.slice(0, 120);
}

export type RosterInput = {
  hasAccount: boolean;
  linked: boolean;
  joinedRecorded: boolean;
  inServer: boolean | null;
  error: string | null;
};

export type RosterBucket = "no_account" | "no_discord" | "not_in_server" | "conflict" | "ok";

/** Which chase list a paid sign-up is on. */
export function rosterBucket(row: RosterInput): RosterBucket {
  const step = discordStep(row);
  if (step.kind === "conflict") return "conflict";
  if (step.kind === "connect") return row.hasAccount ? "no_discord" : "no_account";
  if (step.kind === "rejoin") return "not_in_server";
  return "ok";
}

export const ROSTER_BUCKET_LABEL: Record<RosterBucket, string> = {
  no_account: "Paid, never signed in",
  no_discord: "Signed in, no Discord",
  not_in_server: "Discord linked, not in server (or joined by invite, never set up)",
  conflict: "Seat conflict",
  ok: "In server",
};
