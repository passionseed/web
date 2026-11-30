import type { Metadata } from "next";

import {
  Bars,
  ChartCard,
  DailyColumns,
  PaidLegend,
  RateRanges,
  SchoolTable,
  SignupHeatmap,
  StackedBars,
} from "@/components/admin/hackathon/elemental/ParticipantCharts";
import { DashSection, QuietNotice, Stat } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import {
  analyzeParticipants,
  keyFindings,
  MIN_N,
  TOP_SCHOOLS,
  type ParticipantAnalysis,
} from "@/lib/hackathon/elemental/participants";
import { ELEMENTAL_TARGETS } from "@/lib/hackathon/elemental/targets";
import { listParticipantRows } from "@/lib/supabase/elemental-participants";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental participants" };

const pct = (v: number) => `${Math.round(v * 100)}%`;

function minutes(m: number | null): string {
  if (m === null) return "–";
  if (m < 1) return "under 1 min";
  if (m < 90) return `${Math.round(m)} min`;
  if (m < 48 * 60) return `${(m / 60).toFixed(1)} h`;
  return `${(m / 1440).toFixed(1)} days`;
}

async function load(now: Date): Promise<ParticipantAnalysis | null> {
  try {
    return analyzeParticipants(await listParticipantRows(ELEMENTAL.slug), {
      now,
      closesOn: ELEMENTAL_TARGETS.registrationClosesOn,
      paceStart: ELEMENTAL_TARGETS.seats.paceStart,
    });
  } catch (error) {
    console.error("[admin/hackathon/participants] failed to load", error);
    return null;
  }
}

export default async function AdminHackathonParticipantsPage() {
  await requireAdmin();
  const now = new Date();
  const a = await load(now);

  if (!a) {
    return (
      <DashSection id="participants" title="Participants">
        <QuietNotice>Sign-ups didn&apos;t load. Check the server log.</QuietNotice>
      </DashSection>
    );
  }
  if (a.signups === 0) {
    return (
      <DashSection id="participants" title="Participants">
        <QuietNotice>No sign-ups yet.</QuietNotice>
      </DashSection>
    );
  }

  const target = ELEMENTAL_TARGETS.seats.target;
  const unpaidPeople = a.people - a.paidPeople;
  const staleUnpaid = a.unpaidAge.slice(3).reduce((n, b) => n + b.n, 0); // 6 hours or more
  const findings = keyFindings(a, target);

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Every Elemental sign-up, cancelled ones left out. Totals only. Bangkok time. Ranges are 95% Wilson intervals;
          channels under {MIN_N} sign-ups are greyed out as too few to read.
        </p>
        <PaidLegend />
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="People signed up" value={a.people} detail={`${a.signups} sign-ups`} />
        <Stat label="Paid people" value={a.paidPeople} detail={`${pct(a.paidPeople / target)} of ${target}`} />
        <Stat
          label="Sign-ups that paid"
          value={pct(a.paidRate.rate)}
          detail={`95% range ${pct(a.paidRate.lo)}–${pct(a.paidRate.hi)}`}
        />
        <Stat label="Median time to pay" value={minutes(a.medianMinutesToPay)} detail={a.paidWithinHourShare === null ? undefined : `${pct(a.paidWithinHourShare)} pay within an hour`} />
        <Stat label="Schools" value={a.schools} detail={`${a.clusterSchools} sent 3 or more people`} />
        <Stat label="Came back from The Next Decade" value={a.returningPeople} detail="same email as a 2026 sign-up" />
      </div>

      {findings.length > 0 && (
        <DashSection id="findings" title="What the data says">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm marker:text-muted-foreground">
            {findings.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ol>
        </DashSection>
      )}

      <DashSection
        id="momentum"
        title="Momentum"
        meta={
          a.runRate ? (
            <span className="tabular-nums">
              Last 7 days: {a.runRate.perDay.toFixed(1)} paid people a day. At that pace, about{" "}
              <span className="font-medium text-foreground">{a.runRate.projectedPaid}</span> paid by{" "}
              {shortDate(ELEMENTAL_TARGETS.registrationClosesOn)} (target {target})
            </span>
          ) : null
        }
      >
        <ChartCard title="People who signed up each day" note="By the day they signed up. Amber ones have paid since.">
          <DailyColumns days={a.daily} />
        </ChartCard>
      </DashSection>

      <DashSection id="channels" title="Which channel brings people who pay">
        {a.channelRead && <p className="mb-3 rounded-md bg-muted/40 px-3 py-2 text-sm">{a.channelRead}</p>}
        <div className="grid gap-4 xl:grid-cols-2">
          <ChartCard
            title="By tracked link (?src=)"
            note="Dot: share of sign-ups that paid. Line: its 95% range. Dashed: the overall rate."
          >
            <RateRanges rows={a.links} overall={a.paidRate.rate} />
          </ChartCard>
          <ChartCard title="By where they say they saw the post" note="Their own answer on the form, one per sign-up.">
            <RateRanges rows={a.heard} overall={a.paidRate.rate} />
          </ChartCard>
        </div>
      </DashSection>

      <DashSection
        id="timing"
        title="When they sign up, and how fast they pay"
        meta={a.busiest ? `Busiest: ${a.busiest.weekday} ${a.busiest.block} (${a.busiest.n} sign-ups)` : undefined}
      >
        <div className="grid gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <ChartCard title="Sign-ups by weekday and time of day" note="Darker is more. Use it to time posts and reminders.">
              <SignupHeatmap heat={a.heat} max={a.heatMax} />
            </ChartCard>
          </div>
          <div className="space-y-4">
            <ChartCard title="Time from sign-up to paid" note={`${a.paidSignups} paid sign-ups`}>
              <Bars rows={a.timeToPay} />
            </ChartCard>
            <ChartCard
              title="Unpaid sign-ups: how long they've waited"
              note={`${unpaidPeople} people not paid; ${staleUnpaid} sign-ups waiting 6 hours or more are the ones to chase`}
            >
              <Bars rows={a.unpaidAge} tone="neutral" />
            </ChartCard>
          </div>
        </div>
      </DashSection>

      <DashSection id="who" title="Who they are">
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Age" note="Each person on a sign-up">
            <StackedBars rows={a.ages} />
          </ChartCard>
          <ChartCard title="Grade" note="“Not asked yet”: signed up before the grade question was added">
            <StackedBars rows={a.grades} />
          </ChartCard>
        </div>
      </DashSection>

      <DashSection
        id="schools"
        title="Schools"
        meta={`Top ${Math.min(TOP_SCHOOLS, a.schools)} hold ${pct(a.topSchoolsShare)} of people · ${a.singlePersonSchools} schools sent 1 person`}
      >
        <ChartCard
          title={`Top ${Math.min(TOP_SCHOOLS, a.schools)} schools by people`}
          note="School names are typed by students, so spellings are merged on a best-effort basis. Schools with 3 or more people are partner leads."
        >
          <SchoolTable schools={a.topSchools} />
        </ChartCard>
      </DashSection>

      <DashSection
        id="teams"
        title="How they come: teams"
        meta={`${a.teams} teams · ${a.soloNoTeam} people with no team · ${a.wantsMatching} asked to be matched · ${a.buddyPasses} buddy passes used`}
      >
        <ChartCard
          title="Teams by how many people are in them"
          note="Counting every sign-up that isn't cancelled. A team needs 2 to 5 people, so a team of 1 is still waiting for teammates."
        >
          <Bars
            rows={a.teamSizes.map((t) => ({
              label: t.label === "1" ? "1, waiting" : `${t.label} people`,
              n: t.n,
            }))}
          />
        </ChartCard>
      </DashSection>
    </div>
  );
}
