import type { Metadata } from "next";
import type { ReactNode } from "react";

import { CLAIM_GATE, CLAIM_PAGE, CLAIM_STATUS } from "@/components/hackathon/elemental/airgradient/claim-copy";
import { PrizeClaimForm } from "@/components/hackathon/elemental/airgradient/PrizeClaimForm";
import { Body, EditorialLink, H1, H2, ItemTitle, Page, PrimaryButton, SkyBand, Tag, v } from "@/components/hackathon/elemental/share/ui";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatBangkokTh, MONITOR_NAME, PRIZE_CLAIM_DEADLINE, PRIZE_CLAIM_PATH } from "@/lib/hackathon/elemental/airgradient-prizes";
import { loadPrizeClaimContext, type PrizeClaimContext, type TeamPrizeClaim } from "@/lib/supabase/elemental-prize-claims";
import { createClient } from "@/utils/supabase/server";

// Who is signed in, their team and the deadline change per request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `รับรางวัลจาก AirGradient | ${ELEMENTAL.edition} Hackathon`,
  description: "5 ทีมที่ได้รางวัลเลือกรับเครื่องวัดคุณภาพอากาศ AirGradient หรือรับเครดิต Claude API แทน",
  robots: { index: false, follow: false },
};

function Note({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div>
      <ItemTitle as="p">{title}</ItemTitle>
      <Body secondary className="mt-1">
        {body}
      </Body>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** The team's current answer. Never the address, phone or email: those stay with staff. */
function CurrentAnswer({ claim, open }: { claim: TeamPrizeClaim | null; open: boolean }) {
  if (!claim) return <Body>{open ? CLAIM_STATUS.none : CLAIM_STATUS.closedNone}</Body>;
  return (
    <div>
      <ItemTitle as="p">{CLAIM_STATUS[claim.choice]}</ItemTitle>
      <Body secondary className="mt-1">
        {claim.choice === "monitor" ? CLAIM_STATUS.monitorNext : CLAIM_STATUS.creditNext}
      </Body>
      <Body secondary className="mt-1">
        {CLAIM_STATUS.savedAt(formatBangkokTh(new Date(claim.updatedAt)))}
      </Body>
    </div>
  );
}

function TeamHeader({ ctx }: { ctx: PrizeClaimContext }) {
  if (!ctx.prize) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2">
      <dt>
        <Tag tone="secondary" bracket={false}>
          {CLAIM_PAGE.yourTeam}
        </Tag>
      </dt>
      <dd>
        <Body as="span">{ctx.teamName ? `${ctx.teamName} · ${ctx.prize.project}` : ctx.prize.project}</Body>
      </dd>
      <dt>
        <Tag tone="secondary" bracket={false}>
          {CLAIM_PAGE.yourMonitor}
        </Tag>
      </dt>
      <dd>
        <Body as="span">{MONITOR_NAME[ctx.prize.monitor]}</Body>
      </dd>
    </dl>
  );
}

function ClaimArea({ ctx }: { ctx: PrizeClaimContext }) {
  const { gate } = ctx;
  switch (gate.kind) {
    case "signed_out":
      return (
        <Note
          title={CLAIM_GATE.signedOut.title}
          body={CLAIM_GATE.signedOut.body}
          action={
            <PrimaryButton href={`/login?next=${encodeURIComponent(PRIZE_CLAIM_PATH)}`} full>
              {CLAIM_GATE.signedOut.button}
            </PrimaryButton>
          }
        />
      );
    case "not_found":
      return <Note {...CLAIM_GATE.notFound} />;
    case "not_winner":
      return (
        <Note
          title={CLAIM_GATE.notWinner.title}
          body={CLAIM_GATE.notWinner.body}
          action={
            <EditorialLink href={CLAIM_GATE.notWinner.href} size="sm">
              {CLAIM_GATE.notWinner.link}
            </EditorialLink>
          }
        />
      );
    case "shipped":
      return (
        <div className="space-y-6">
          <TeamHeader ctx={ctx} />
          <Note title={CLAIM_STATUS.shipped} body={CLAIM_STATUS.shippedBody} />
        </div>
      );
    case "closed":
      return (
        <div className="space-y-6">
          <TeamHeader ctx={ctx} />
          <div>
            <Tag tone="secondary">{CLAIM_STATUS.closed}</Tag>
            <div className="mt-3">
              <CurrentAnswer claim={ctx.claim} open={false} />
            </div>
          </div>
        </div>
      );
    case "open":
      if (!ctx.prize) return null;
      return (
        <div className="space-y-8">
          <TeamHeader ctx={ctx} />
          <CurrentAnswer claim={ctx.claim} open />
          {ctx.claim ? <Body secondary>{CLAIM_STATUS.hidden}</Body> : null}
          <div className="border-t pt-8" style={{ borderColor: v.rule }}>
            <H2>{ctx.claim ? CLAIM_STATUS.change : CLAIM_STATUS.answer}</H2>
            <div className="mt-5">
              <PrizeClaimForm monitor={ctx.prize.monitor} />
            </div>
          </div>
        </div>
      );
  }
}

/**
 * /hackathon/elemental/airgradient/claim (Big, 2026-12-14): the 5 AirGradient
 * prize teams claim their monitor, or turn it down for Claude API credit,
 * until PRIZE_CLAIM_DEADLINE. Any paid member of the team may answer.
 */
export default async function ElementalAirGradientClaimPage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  let ctx: PrizeClaimContext | null = null;
  try {
    ctx = await loadPrizeClaimContext(user);
  } catch (error) {
    console.error("[prize claims] page context failed", error instanceof Error ? error.message : "error");
  }

  return (
    <Page surface="ground" sky={<SkyBand title={<H1>{CLAIM_PAGE.title}</H1>} lead={CLAIM_PAGE.lead} height={220} />}>
      <div lang="th" className="space-y-8">
        <div className="space-y-3">
          <Body>{CLAIM_PAGE.intro}</Body>
          <Body secondary>{CLAIM_PAGE.rules(formatBangkokTh(PRIZE_CLAIM_DEADLINE))}</Body>
        </div>
        <section className="border-t pt-8" style={{ borderColor: v.rule }}>
          {ctx ? <ClaimArea ctx={ctx} /> : <Body secondary>{CLAIM_PAGE.loadFailed}</Body>}
        </section>
      </div>
    </Page>
  );
}
