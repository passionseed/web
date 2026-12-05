import { createHash } from "crypto";

import { after, NextRequest, NextResponse } from "next/server";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { DEFAULT_BUDDY_OWE, isSameContact } from "@/lib/hackathon/elemental/buddy-pass";
import { DUPLICATE_ANSWERS_PER_IP_PER_HOUR, phoneVariants } from "@/lib/hackathon/elemental/duplicate-signup";
import { clientIp } from "@/lib/hackathon/elemental/link-views";
import {
  elementalPriceBaht,
  elementalRegistrationOpen,
  elementalTeamSignupOpen,
  normalizeSource,
  registrationSchema,
  type Registration,
} from "@/lib/hackathon/elemental/registration";
import { notifyElementalSignup } from "@/lib/hackathon/elemental/notify";
import { sendMyPageEmail, sendRegistrationEmail } from "@/lib/hackathon/elemental/registration-email";
import { limitKey, SIGNUP_LIMITS } from "@/lib/hackathon/elemental/signup-limits";
import { claimTeamSeats, type TeamSeatStore } from "@/lib/hackathon/elemental/team-seats";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { safeServerError } from "@/lib/security/route-guards";
import {
  createRegistration,
  createTeam,
  discardNewRegistration,
  existingSignupEmails,
  getBuddyPass,
  getTeamById,
  getTeamByInviteCode,
  isUniqueViolation,
  payTokensForEmail,
  releaseTeamSeats,
  setRegistrationTeam,
  teamSeatRows,
  teamSeatsTaken,
} from "@/lib/supabase/hackathon-event-registrations";

const seatStore: TeamSeatStore = { rows: teamSeatRows, release: releaseTeamSeats, taken: teamSeatsTaken };

/**
 * Sign-ups one network and one email may make in an hour
 * (lib/hackathon/elemental/signup-limits.ts). The limiter fails closed: if it
 * can't count, nothing is saved.
 */
async function overSignupLimit(request: NextRequest, email: string): Promise<boolean> {
  const [ip, byEmail] = await Promise.all([
    checkRateLimit(limitKey("signup", "ip", clientIp(request.headers)), SIGNUP_LIMITS.ip),
    checkRateLimit(limitKey("signup", "email", email), SIGNUP_LIMITS.email),
  ]);
  return !ip.allowed || !byEmail.allowed;
}

/**
 * One person, one sign-up (lib/hackathon/elemental/duplicate-signup.ts). When
 * the email or phone already has a sign-up, its page links go to the email it
 * was made with, and the form says so, instead of making a second one. The
 * links never come back in the answer: anyone can type anyone's phone.
 */
async function alreadySignedUp(request: NextRequest, input: Registration): Promise<NextResponse | null> {
  const emails = await existingSignupEmails(ELEMENTAL.slug, input.contactEmail, phoneVariants(input.contactPhone));
  if (!emails.length) return null;
  const ipKey = createHash("sha256").update(`elemental-duplicate:ip:${clientIp(request.headers)}`).digest("hex");
  const { allowed } = await checkRateLimit(ipKey, DUPLICATE_ANSWERS_PER_IP_PER_HOUR);
  if (!allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  // From a friend's team link: the emailed page opens with that team ready to join.
  const joinCode = input.teamMode === "join" ? (input.inviteCode ?? null) : null;
  after(async () => {
    for (const to of emails) {
      try {
        await sendMyPageEmail({ to, payTokens: await payTokensForEmail(ELEMENTAL.slug, to), joinCode });
      } catch (error) {
        console.error("[elemental register] page-link email failed", error instanceof Error ? error.message : error);
      }
    }
  });
  return NextResponse.json({ error: "already_signed_up" }, { status: 409 });
}

/**
 * Save an Elemental sign-up and return the pay page's token. Paying is a
 * separate step: people register now and pay later from their own page.
 * - solo: alone, at the solo price
 * - create: start a team (group price) and get an invite link for friends
 * - join: join a team by its invite code (group price) while it has room
 * - buddy: one friend on a paid solo sign-up's buddy pass (buddy price). The
 *   price is set here, never taken from the client, and the database lets
 *   only one sign-up that isn't cancelled hold a pass. If the pass's holder
 *   has joined a team since, the friend joins it too while it has a seat.
 * A second sign-up on the same email or phone is turned away unless the form
 * says it is someone else (newPerson). After sign-up closes, only join is
 * taken, until team changes close.
 */
export async function POST(request: NextRequest) {
  // The form posts from our own pages only.
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // After sign-up closes, only a friend joining a team through its invite link
  // gets in, until team changes close (elementalTeamSignupOpen).
  const open = elementalRegistrationOpen();
  if (!open && !elementalTeamSignupOpen()) {
    return NextResponse.json({ error: "closed" }, { status: 410 });
  }

  const json = await request.json().catch(() => null);
  const parsed = registrationSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid", issues: parsed.error.issues.map((i) => ({ path: i.path, message: i.message })) },
      { status: 400 },
    );
  }
  if (!open && parsed.data.teamMode !== "join") {
    return NextResponse.json({ error: "closed" }, { status: 410 });
  }

  const input = { ...parsed.data, source: normalizeSource(parsed.data.source) };

  try {
    if (await overSignupLimit(request, input.contactEmail)) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    }
    if (!input.newPerson) {
      const duplicate = await alreadySignedUp(request, input);
      if (duplicate) return duplicate;
    }

    if (input.teamMode === "buddy") {
      const pass = await getBuddyPass(ELEMENTAL.slug, input.passCode!);
      if (pass.state !== "available" || !pass.registrationId) {
        return NextResponse.json({ error: `pass_${pass.state}` }, { status: 409 });
      }
      if (isSameContact(input, { contactEmail: pass.contactEmail ?? "", contactPhone: pass.contactPhone ?? "" })) {
        return NextResponse.json({ error: "pass_self" }, { status: 409 });
      }
      const amount = ELEMENTAL.buddyPriceBaht;
      const buddyInput = { ...input, source: input.source ?? "buddy" };
      const holderTeam = pass.teamId ? await getTeamById(pass.teamId, ELEMENTAL.maxGroupSize) : null;
      const buddy = { fromRegistrationId: pass.registrationId, owe: input.buddyOwe ?? DEFAULT_BUDDY_OWE };
      const create = (inTeam: typeof holderTeam) => createRegistration(ELEMENTAL.slug, buddyInput, amount, inTeam, buddy);
      let team: typeof holderTeam = null;
      let payToken: string;
      try {
        if (holderTeam && holderTeam.spotsLeft > 0) {
          // The friend joins the holder's team while it has a seat, counted
          // again after the save; if the seat went to someone else in the
          // same moment, the friend stays signed up on their own.
          const seat = await claimTeamSeats(seatStore, {
            teamId: holderTeam.id,
            seats: 1,
            maxSize: ELEMENTAL.maxGroupSize,
            join: () => create(holderTeam),
            undo: (created) => setRegistrationTeam(created.id, null, amount),
          });
          if (seat.ok) team = holderTeam;
          ({ payToken } = seat.ok ? seat.value : (seat.undone ?? (await create(null))));
        } else {
          ({ payToken } = await create(null));
        }
      } catch (error) {
        // Another friend took the pass a moment ago.
        if (isUniqueViolation(error)) return NextResponse.json({ error: "pass_used" }, { status: 409 });
        throw error;
      }
      after(() => notifyElementalSignup(buddyInput, team, amount));
      await sendRegistrationEmail({
        to: input.contactEmail,
        payToken,
        amountBaht: amount,
        team: team ? { name: team.name, inviteCode: team.inviteCode } : null,
      });
      return NextResponse.json({ payToken, amountBaht: amount });
    }

    // solo pays alone; create and join pay the group price.
    const amount = elementalPriceBaht(input.members.length, input.teamMode !== "solo");
    let team: { id: string; name: string; inviteCode: string } | null = null;
    let payToken: string;
    if (input.teamMode === "join") {
      const found = await getTeamByInviteCode(ELEMENTAL.slug, input.inviteCode!, ELEMENTAL.maxGroupSize);
      if (!found) return NextResponse.json({ error: "team_not_found" }, { status: 404 });
      if (found.spotsLeft < input.members.length) {
        return NextResponse.json({ error: "team_full" }, { status: 409 });
      }
      // Save in the team, then count again: if someone else took the last
      // seat in the same moment, the new sign-up is deleted before anyone
      // hears of it, and the form says the team is full.
      const seat = await claimTeamSeats(seatStore, {
        teamId: found.id,
        seats: input.members.length,
        maxSize: ELEMENTAL.maxGroupSize,
        join: () => createRegistration(ELEMENTAL.slug, input, amount, found),
        undo: (created) => discardNewRegistration(created.id),
      });
      if (!seat.ok) return NextResponse.json({ error: "team_full" }, { status: 409 });
      team = found;
      payToken = seat.value.payToken;
    } else {
      if (input.teamMode === "create") {
        const created = await createTeam(ELEMENTAL.slug, input.teamName!);
        team = { ...created, name: input.teamName! };
      }
      ({ payToken } = await createRegistration(ELEMENTAL.slug, input, amount, team));
    }

    after(() => notifyElementalSignup(input, team, amount));
    await sendRegistrationEmail({
      to: input.contactEmail,
      payToken,
      amountBaht: amount,
      team: team ? { name: team.name, inviteCode: team.inviteCode } : null,
    });
    return NextResponse.json({ payToken, amountBaht: amount });
  } catch (error) {
    return safeServerError("Failed to save registration", error);
  }
}
