/**
 * Who holds a seat in a team, and how a sign-up takes one (security pass,
 * 2026-12-01). Signing up needs no payment, so anyone with a team's invite
 * link could fill it with sign-ups that never pay and lock the real friends
 * out. Two rules fix that:
 *
 * - An unpaid sign-up holds its seat for UNPAID_SEAT_HOLD_HOURS after joining.
 *   After that its seat can go to someone who wants it: the unpaid sign-up
 *   is taken out of the team (its price stays as it was) only when a new
 *   person needs the seat. Paid sign-ups, slips waiting for a check, and the
 *   person who started the team always keep theirs. A student who pays soon
 *   after joining never notices.
 * - Taking a seat saves first and counts again straight after (claimTeamSeats),
 *   so two people can't both take the last seat.
 *
 * The rules are pure and shared by the invite page, the sign-up route and the
 * join route; the database side is lib/supabase/hackathon-event-registrations.ts.
 */

/** How long an unpaid sign-up keeps its team seat after joining. */
export const UNPAID_SEAT_HOLD_HOURS = 6;
const HOLD_MS = UNPAID_SEAT_HOLD_HOURS * 3_600_000;

/** One sign-up in a team, as the seat rules need it. */
export type TeamSeatRow = {
  id: string;
  status: "pending" | "review" | "paid" | "cancelled";
  memberCount: number;
  /** When it joined the team (ISO): team_joined_at, or created_at for a sign-up made on the team's link. */
  joinedAt: string;
};

const seatsOf = (rows: readonly TeamSeatRow[]) => rows.reduce((n, r) => n + r.memberCount, 0);

/** The team's sign-ups that aren't cancelled, in the order they joined (the starter first). */
function inTeam(rows: readonly TeamSeatRow[]): TeamSeatRow[] {
  return rows
    .filter((r) => r.status !== "cancelled")
    .sort((a, b) => (Date.parse(a.joinedAt) || 0) - (Date.parse(b.joinedAt) || 0));
}

/**
 * The seats that can go to someone else: unpaid with no slip waiting, joined
 * more than the hold ago, and not the team's starter. Newest first, so the
 * last to join without paying gives up their seat first. A join time that
 * can't be read keeps its seat.
 */
export function releasableSeats(rows: readonly TeamSeatRow[], now: Date = new Date()): TeamSeatRow[] {
  const cutoff = now.getTime() - HOLD_MS;
  return inTeam(rows)
    .slice(1)
    .filter((r) => r.status === "pending" && Date.parse(r.joinedAt) <= cutoff)
    .reverse();
}

/** Seats a new person can take: the team's size, less every seat that is still held. */
export function teamSpotsLeft(rows: readonly TeamSeatRow[], maxSize: number, now: Date = new Date()): number {
  const held = seatsOf(inTeam(rows)) - seatsOf(releasableSeats(rows, now));
  return Math.max(0, maxSize - held);
}

/**
 * Whether `seats` more people fit, and whose expired seats must be given up
 * to make room (as few as it takes, newest first).
 */
export function planSeats(
  rows: readonly TeamSeatRow[],
  seats: number,
  maxSize: number,
  now: Date = new Date(),
): { ok: true; release: string[] } | { ok: false } {
  let over = seatsOf(inTeam(rows)) + seats - maxSize;
  const release: string[] = [];
  for (const r of releasableSeats(rows, now)) {
    if (over <= 0) break;
    release.push(r.id);
    over -= r.memberCount;
  }
  return over <= 0 ? { ok: true, release } : { ok: false };
}

/** The database calls claimTeamSeats makes. */
export type TeamSeatStore = {
  /** The team's sign-ups that aren't cancelled. */
  rows(teamId: string): Promise<TeamSeatRow[]>;
  /** Take these unpaid sign-ups out of the team, if they are still unpaid and still in it. */
  release(teamId: string, registrationIds: string[]): Promise<void>;
  /** People in the team now, over every sign-up that isn't cancelled. */
  taken(teamId: string): Promise<number>;
};

/** Joined (value is what `join` returned), or not: `undone` is set when the join was saved and then stepped back. */
export type SeatClaim<T> = { ok: true; value: T } | { ok: false; undone?: T };

/**
 * Put a sign-up in a team while the team has room, holding the size limit
 * when several people join at once:
 * 1. plan from the team as it is: room now, or room once expired unpaid seats are given up;
 * 2. give up those seats, then `join` (the write that puts the sign-up in);
 * 3. count the team again. Over the limit means someone else took the seat
 *    in the same moment: `undo` the join and answer full.
 * Everyone let in counted themselves and everyone let in before them, so
 * the team never ends over its size. At an exact tie both may be turned
 * away, and trying again works.
 */
export async function claimTeamSeats<T>(
  store: TeamSeatStore,
  input: {
    teamId: string;
    seats: number;
    maxSize: number;
    /** The sign-up that is joining, when it already exists: left out of the plan. */
    selfId?: string;
    now?: Date;
    join: () => Promise<T>;
    undo: (joined: T) => Promise<void>;
  },
): Promise<SeatClaim<T>> {
  const { teamId, seats, maxSize, selfId, now = new Date() } = input;
  const others = (await store.rows(teamId)).filter((r) => r.id !== selfId);
  const plan = planSeats(others, seats, maxSize, now);
  if (!plan.ok) return { ok: false };
  if (plan.release.length) await store.release(teamId, plan.release);
  const value = await input.join();
  if ((await store.taken(teamId)) > maxSize) {
    await input.undo(value);
    return { ok: false, undone: value };
  }
  return { ok: true, value };
}
