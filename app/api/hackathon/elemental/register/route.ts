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
  normalizeSource,
  registrationSchema,
  type Registration,
} from "@/lib/hackathon/elemental/registration";
import { notifyElementalSignup } from "@/lib/hackathon/elemental/notify";
import { sendMyPageEmail, sendRegistrationEmail } from "@/lib/hackathon/elemental/registration-email";
import { safeServerError } from "@/lib/security/route-guards";
import {
  createRegistration,
  createTeam,
  existingSignupEmails,
  getBuddyPass,
  getTeamById,
  getTeamByInviteCode,
  isUniqueViolation,
  payTokensForEmail,
} from "@/lib/supabase/hackathon-event-registrations";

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
 * says it is someone else (newPerson).
 */
export async function POST(request: NextRequest) {
  if (!elementalRegistrationOpen()) {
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

  const input = { ...parsed.data, source: normalizeSource(parsed.data.source) };

  try {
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
      const team = holderTeam && holderTeam.spotsLeft > 0 ? holderTeam : null;
      let payToken: string;
      try {
        ({ payToken } = await createRegistration(
          ELEMENTAL.slug,
          buddyInput,
          amount,
          team,
          { fromRegistrationId: pass.registrationId, owe: input.buddyOwe ?? DEFAULT_BUDDY_OWE },
        ));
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

    let team: { id: string; name: string; inviteCode: string } | null = null;
    if (input.teamMode === "join") {
      const found = await getTeamByInviteCode(ELEMENTAL.slug, input.inviteCode!, ELEMENTAL.maxGroupSize);
      if (!found) return NextResponse.json({ error: "team_not_found" }, { status: 404 });
      if (found.spotsLeft < input.members.length) {
        return NextResponse.json({ error: "team_full" }, { status: 409 });
      }
      team = found;
    } else if (input.teamMode === "create") {
      const created = await createTeam(ELEMENTAL.slug, input.teamName!);
      team = { ...created, name: input.teamName! };
    }

    const amount = elementalPriceBaht(input.members.length, team !== null);
    const { payToken } = await createRegistration(ELEMENTAL.slug, input, amount, team);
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
