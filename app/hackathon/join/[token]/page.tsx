import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { PayView } from "@/components/hackathon/elemental/PayView";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { elementalCommunityLinks, elementalTeamUpUrl, needsTeammates } from "@/lib/hackathon/elemental/community-links";
import { parseElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { isParentView } from "@/lib/hackathon/elemental/parent-share";
import { elementalPayQr } from "@/lib/hackathon/elemental/pay-qr";
import { shareOpen } from "@/lib/hackathon/elemental/share";
import { parseTeamCode } from "@/lib/hackathon/elemental/team-change";
import { getHackathonTeamElement } from "@/lib/supabase/elemental-bridge";
import { getRegistrationByToken, getTeamByCode, paidOnAnotherSignup } from "@/lib/supabase/hackathon-event-registrations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ชำระค่าสมัคร ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
  // The URL holds the pay token: don't leak it to other sites.
  referrer: "no-referrer",
};

/** The pay page for one sign-up. The token in the URL is the only key. */
export default async function ElementalPayPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ discord?: string | string[]; join?: string | string[]; for?: string | string[] }>;
}) {
  const { token } = await params;
  const { discord, join, for: forWhom } = await searchParams;
  const discordOutcome = parseElementalDiscordOutcome(Array.isArray(discord) ? discord[0] : discord);
  const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
  if (!reg) notFound();
  const pending = reg.status === "pending";
  const qrSrc = pending ? await elementalPayQr(reg.amountBaht) : null;
  // A second, unpaid copy of a sign-up that has already paid: don't invite a second payment.
  const paidElsewhere = pending ? await paidOnAnotherSignup(reg.id) : false;
  // Only a paid page renders these.
  const links = reg.status === "paid" ? elementalCommunityLinks() : { line: null, discord: null };
  // Before paying, someone who still needs teammates gets the find-a-team OpenChat.
  const teamUpUrl = pending && needsTeammates(reg, ELEMENTAL.teamMin) ? elementalTeamUpUrl() : null;
  const shareHref = reg.status === "paid" && shareOpen() ? `/hackathon/join/${token}/share` : null;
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

  // The team's element picker (founder decision 2026-11-30): paid pages on a team only, and only once its column exists.
  const element = reg.status === "paid" && reg.team ? await getHackathonTeamElement(reg.team.id) : null;
  const teamElement = element?.available ? { element: element.element } : undefined;

  return (
    <div className={trirong.variable}>
      <PayView token={token} reg={reg} qrSrc={qrSrc} links={links} teamUpUrl={teamUpUrl} discordOutcome={discordOutcome} shareHref={shareHref} joinOffer={joinOffer} forParent={isParentView(forWhom)} paidElsewhere={paidElsewhere} teamElement={teamElement} />
    </div>
  );
}
