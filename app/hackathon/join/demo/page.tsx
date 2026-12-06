import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { PayView } from "@/components/hackathon/elemental/PayView";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isElementKey } from "@/lib/elemental/core/elements";
import { needsTeammates } from "@/lib/hackathon/elemental/community-links";
import { demoPagesAllowed } from "@/lib/hackathon/elemental/demo-gate";
import { parseElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { isParentView } from "@/lib/hackathon/elemental/parent-share";
import { elementalPayQr } from "@/lib/hackathon/elemental/pay-qr";
import { elementalPriceBaht } from "@/lib/hackathon/elemental/registration";
import type { RegistrationStatus } from "@/lib/supabase/hackathon-event-registrations";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pay page demo", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const STATES: RegistrationStatus[] = ["pending", "review", "paid", "cancelled"];
const ACCOUNTS = ["none", "email", "discord"] as const;

/**
 * The pay page with made-up data, so the flow can be walked and screenshotted
 * without saving a sign-up or a slip. Local dev and Vercel or CSII pull request
 * previews only (so a reviewer can open it from a pull request, demoPagesAllowed); 404 on production and staging.
 * /hackathon/join/demo?state=pending|review|paid|cancelled&mode=solo|create|join&n=0..4
 * (n: the place in sign-up order inside the team, so each teammate's ticket can be seen)
 * &discord=joined|not_member|taken|error shows each Discord state on the paid page.
 * &alone=1 leaves only the starter in the team, so the find-a-team OpenChat shows under it.
 * mode=solo shows the join-a-team card (type any 8-character code); in a team, "ออกจากทีม" is at the
 * bottom of the team card. &pass=1 adds an unused buddy pass, for the line about it (with a team: a
 * person who paid the solo price and joined later). &closed=1 shows the page after team changes close.
 * &join=demo shows the card for a friend's team link at the top: "join" when mode=solo, "move" in a team.
 * &join=full, &join=missing and &join=same show it when that team is full, not found, or already theirs.
 * &for=parent shows an unpaid page as a parent opens it from the student's link.
 * &elsewhere=1 shows an unpaid page whose email already paid on another sign-up (the QR waits behind a question).
 * &account=none|email|discord shows the paid page before the account step (none: the "ขั้นสุดท้าย" card with
 * Discord and the email code; any 6 digits go on to the home demo), or once linked (the way to the home).
 * Left out: "discord" with &discord=joined, else "none". The home itself: /hackathon/elemental/home/demo.
 * &conflict=1 (with an account) shows a Discord account that already holds another sign-up's island seat, as stored.
 * A paid page in a team, once linked, shows the team element picker: &element=earth|water|air|fire|aether starts
 * it with that element picked, and &locked=1 shows it after the lock (Fri 4 Dec 18:00), with or without &element.
 * A paid page before the opening night shows the save-the-date card; &kickoff=1 shows it after.
 */
export default async function PayDemoPage({ searchParams }: { searchParams: SearchParams }) {
  if (!demoPagesAllowed()) notFound();
  const params = await searchParams;
  const state = STATES.find((s) => s === first(params.state)) ?? "pending";
  const mode = first(params.mode) ?? "create";
  const inTeam = mode !== "solo";
  const amountBaht = elementalPriceBaht(1, inTeam);
  const n = Number(first(params.n));
  const teamPosition = !inTeam ? null : Number.isInteger(n) && n >= 0 ? n : mode === "create" ? 0 : 1;
  const team = inTeam
    ? {
        id: "demo",
        name: "ไฟป่า",
        inviteCode: "0123456789ab",
        roster: [
          { name: "มิว", paid: state === "paid", you: true },
          ...(first(params.alone) === "1" ? [] : [{ name: "ต้น", paid: true }]),
        ],
        spotsLeft: ELEMENTAL.maxGroupSize - (first(params.alone) === "1" ? 1 : 2),
      }
    : null;

  const discordParam = first(params.discord);
  const account = ACCOUNTS.find((a) => a === first(params.account)) ?? (discordParam === "joined" ? "discord" : "none");
  const elementParam = first(params.element);
  const teamElement =
    state === "paid" && team ? { element: isElementKey(elementParam) ? elementParam : null, locked: first(params.locked) === "1" } : null;

  const joinParam = first(params.join);
  const joinOffer = joinParam
    ? {
        code: "fedcba98",
        target:
          joinParam === "missing"
            ? null
            : joinParam === "same" && team
              ? { id: team.id, name: team.name, size: team.roster.length, spotsLeft: team.spotsLeft }
              : { id: "demo-2", name: "น้ำแข็ง", size: joinParam === "full" ? ELEMENTAL.maxGroupSize : 2, spotsLeft: joinParam === "full" ? 0 : ELEMENTAL.maxGroupSize - 2 },
      }
    : null;

  return (
    <div className={trirong.variable}>
      <PayView
        token="demo"
        demo
        joinOffer={joinOffer}
        shareHref={state === "paid" ? "/hackathon/join/demo/share" : null}
        reg={{ status: state, teamName: team?.name ?? null, memberCount: 1, amountBaht, memberNicknames: ["มิว"], team, isTeamStarter: mode === "create", teamPosition, hasAccount: account !== "none", discordLinked: account === "discord", discordJoined: account === "discord" && discordParam !== "not_member", discordConflict: first(params.conflict) === "1", contactEmailMasked: "mi•••@gmail.com", buddyPass: first(params.pass) === "1" ? (state === "paid" ? { state: "available", code: "ba9876543210" } : { state: "locked" }) : null }}
        teamChangeOpen={first(params.closed) !== "1"}
        beforeKickoff={first(params.kickoff) === "1" ? false : undefined}
        forParent={isParentView(params.for)}
        paidElsewhere={state === "pending" && first(params.elsewhere) === "1"}
        teamElement={teamElement}
        qrSrc={state === "pending" ? await elementalPayQr(amountBaht) : null}
        links={{ line: "https://line.me/ti/g/demo", discord: "https://discord.gg/demo" }}
        teamUpUrl={state === "pending" && needsTeammates({ memberCount: 1, team }, ELEMENTAL.teamMin) ? "https://line.me/ti/g2/demo" : null}
        discordOutcome={parseElementalDiscordOutcome(first(params.discord))}
      />
    </div>
  );
}
