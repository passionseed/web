import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { PayView } from "@/components/hackathon/elemental/PayView";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { type ElementKey, isElementKey } from "@/lib/elemental/core/elements";
import {
  elementalCommunityLinks,
  elementalTeamUpUrl,
  needsTeammates,
  payPageDiscordInvite,
} from "@/lib/hackathon/elemental/community-links";
import { viewerCanUnlink } from "@/lib/hackathon/elemental/discord-unlink";
import { UNLINK_PROOF_COOKIE } from "@/lib/hackathon/elemental/discord-unlink-proof";
import { parseElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { isParentView } from "@/lib/hackathon/elemental/parent-share";
import { elementalPayQr } from "@/lib/hackathon/elemental/pay-qr";
import { shareOpen } from "@/lib/hackathon/elemental/share";
import { parseTeamCode } from "@/lib/hackathon/elemental/team-change";
import { viewerOwnsSignUp } from "@/lib/hackathon/elemental/research-owner";
import { teamElementLocked } from "@/lib/hackathon/elemental/teamElementLock";
import { getHackathonTeamElement } from "@/lib/supabase/elemental-bridge";
import { getRegistrationByToken, getTeamByCode, paidOnAnotherSignup } from "@/lib/supabase/hackathon-event-registrations";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ชำระค่าสมัคร ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
  // The URL holds the pay token: don't leak it to other sites.
  referrer: "no-referrer",
};

/**
 * The team's element for the picker on a paid page, or null to hide it: the
 * element can't be read (e.g. before its migration), so a pick would fail.
 */
async function teamElementFor(teamId: string): Promise<{ element: ElementKey | null; locked: boolean } | null> {
  const { available, element } = await getHackathonTeamElement(teamId);
  if (!available) return null;
  return { element: isElementKey(element) ? element : null, locked: teamElementLocked() };
}

/** The pay page for one sign-up. The token in the URL is the only key. */
export default async function ElementalPayPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ discord?: string | string[]; join?: string | string[]; for?: string | string[]; fix?: string | string[] }>;
}) {
  const { token } = await params;
  const { discord, join, for: forWhom, fix } = await searchParams;
  const discordOutcome = parseElementalDiscordOutcome(Array.isArray(discord) ? discord[0] : discord);
  const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
  if (!reg) notFound();
  const pending = reg.status === "pending";
  const qrSrc = pending ? await elementalPayQr(reg.amountBaht) : null;
  // A second, unpaid copy of a sign-up that has already paid: don't invite a second payment.
  const paidElsewhere = pending ? await paidOnAnotherSignup(reg.id) : false;
  // Only a paid page renders these.
  const community = reg.status === "paid" ? elementalCommunityLinks() : { line: null, discord: null };
  // The pay link is shared: once the sign-up has an account, the Discord invite is
  // only for that account, signed in, and never for ?discord= alone (security review
  // of #451). It only ever shows next to an outcome, so ask who is looking only then.
  const viewerOwns = Boolean(reg.hasAccount && community.discord && discordOutcome) && (await viewerOwnsSignUp(token));
  // Never over a stored island conflict either: that page sends the student to staff.
  const links = {
    ...community,
    discord: reg.discordConflict ? null : payPageDiscordInvite(community.discord, { hasAccount: reg.hasAccount, viewerOwns }),
  };
  // Before paying, someone who still needs teammates gets the find-a-team OpenChat.
  const teamUpUrl = pending && needsTeammates(reg, ELEMENTAL.teamMin) ? elementalTeamUpUrl() : null;
  const shareHref = reg.status === "paid" && shareOpen() ? `/hackathon/join/${token}/share` : null;
  // A paid member of a team picks the team's element (the problem it works on).
  const teamElement = reg.status === "paid" && reg.team ? await teamElementFor(reg.team.id) : null;
  // From a friend's team link ("already signed up? join this team"): ?join=<team code or invite code>.
  const joinCode = parseTeamCode((Array.isArray(join) ? join[0] : join) ?? "");
  const joinTeam = joinCode && reg.status !== "cancelled" ? await getTeamByCode(ELEMENTAL.slug, joinCode, ELEMENTAL.maxGroupSize) : null;
  const joinOffer =
    joinCode && reg.status !== "cancelled"
      ? {
          code: joinCode,
          target: joinTeam
            ? { id: joinTeam.id, name: joinTeam.name, size: joinTeam.roster.length, spotsLeft: joinTeam.spotsLeft }
            : null,
        }
      : null;

  // "ไม่ใช่ Discord ของคุณ?" (?fix=discord): this page undoes the Discord, so it stays here instead of going home.
  // Whether the viewer may undo it is checked again on the server when they press the button.
  const discordFix =
    reg.status === "paid" && reg.hasAccount && (Array.isArray(fix) ? fix[0] : fix) === "discord"
      ? {
          discordUsername: reg.discordUsername ?? null,
          canUnlink: await viewerCanUnlink(
            token,
            (await (await createClient()).auth.getUser()).data.user,
            (await cookies()).get(UNLINK_PROOF_COOKIE)?.value,
          ),
        }
      : null;

  // Just linked with Discord (Big, 2026-11-30): straight on to the hackathon home, which says how Discord went.
  // Never over a stored island conflict: this page says to ask staff instead.
  if (reg.status === "paid" && reg.hasAccount && !reg.discordConflict && (discordOutcome === "joined" || discordOutcome === "not_member")) {
    redirect(`/hackathon/elemental/home?discord=${discordOutcome}`);
  }
  // Paid with an account (Angpao, 2026-12-01): the seat now sits on the home, so this page has nothing left to
  // add. Straight there on a plain visit. Not for a Discord answer that went wrong (?discord=error and the
  // like: this page says what happened and offers the invite), a friend's team link (?join=, which this page
  // handles), the parent view, or a stored island conflict (this page sends the student to staff).
  if (reg.status === "paid" && reg.hasAccount && !reg.discordConflict && !discordOutcome && !joinOffer && !isParentView(forWhom) && !discordFix) {
    redirect("/hackathon/elemental/home");
  }

  return (
    <div className={trirong.variable}>
      <PayView token={token} reg={reg} qrSrc={qrSrc} links={links} teamUpUrl={teamUpUrl} discordOutcome={discordOutcome} shareHref={shareHref} joinOffer={joinOffer} forParent={isParentView(forWhom)} paidElsewhere={paidElsewhere} teamElement={teamElement} discordFix={discordFix} />
    </div>
  );
}
