import { type AbStepResult, type AbSummary } from "@/lib/hackathon/elemental/ab-summary";
import { bangkokDate, bangkokTime, shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import { cn } from "@/lib/utils";

import { DashSection, QuietNotice } from "./ProgressMeter";

const TITLE = "Landing page A/B test";

const pct = (v: number | null) => (v === null ? "" : `${Math.round(v * 100)}%`);
/** "+6.2", "−3.1" (a real minus sign), "0.0". */
const signed = (n: number) => `${n > 0.05 ? "+" : n < -0.05 ? "−" : ""}${Math.abs(n).toFixed(1)}`;
const pValue = (p: number) => (p < 0.001 ? "p < 0.001" : `p ${p.toFixed(3)}`);

/** What a row counts, shown under its label (visible on a phone, unlike a tooltip). */
const STEP_NOTES: Partial<Record<AbStepResult["key"], string>> = {
  landing: "Browsers that saw this version",
  join: "The main measure",
  paid: "Same browser only, so it undercounts",
};

/** Why browsers are left out, for the status line. */
function leftOut(left: AbSummary["left"]): string | null {
  const parts = [
    left.alreadyIn > 0 && `${left.alreadyIn} already in sign-up before`,
    left.previewed > 0 && `${left.previewed} previewed with ?ab=`,
    left.mixed > 0 && `${left.mixed} saw both`,
  ].filter(Boolean);
  return parts.length ? `left out: ${parts.join(", ")}` : null;
}

/**
 * The live A/B test of the landing page: A is the old page, B the remake.
 * Each version's visitors followed through sign-up, with B compared to A.
 * Only "Opened sign-up" gets a call, once, when the plan is reached or
 * sign-up closes; the other rows are for reference.
 */
export function AbTestSection({ summary }: { summary: AbSummary | null }) {
  if (!summary) {
    return (
      <DashSection id="ab-test" title={TITLE}>
        <QuietNotice>Funnel events didn&apos;t load. Check the server log.</QuietNotice>
      </DashSection>
    );
  }
  if (!summary.startedAt) {
    return (
      <DashSection id="ab-test" title={TITLE}>
        <QuietNotice>No A/B data yet. The test starts when this is deployed.</QuietNotice>
      </DashSection>
    );
  }

  const started = new Date(summary.startedAt);
  const { a, b } = summary.landings;
  const left = leftOut(summary.left);

  return (
    <DashSection id="ab-test" title={TITLE} meta={<span className="text-xs text-muted-foreground">50/50 split · people, not clicks</span>}>
      <p className="text-sm tabular-nums text-muted-foreground">
        Started {shortDate(bangkokDate(started))}, {bangkokTime(started)} · per version: <span className="text-foreground">A {a}</span>,{" "}
        <span className="text-foreground">B {b}</span> of ~{summary.planned} planned ({pct(summary.progress)})
        {left && ` · ${left}`}
        {summary.split.flagged && (
          <span className="text-destructive"> · Split looks off, check the cookie ({pValue(summary.split.p ?? 0)})</span>
        )}
      </p>
      <div className="-mx-4 mt-3 overflow-x-auto sm:-mx-5">
        <table className="w-full table-fixed border-collapse text-[13px] leading-tight">
          <thead>
            <tr className="border-b text-left text-xs text-muted-foreground">
              <th scope="col" className="w-[25%] py-1.5 pl-4 pr-2 font-normal sm:w-[24%] sm:pl-5">
                Step
              </th>
              <th scope="col" className="w-[19%] py-1.5 pr-2 text-right font-normal sm:w-[16%]">
                A <span className="whitespace-nowrap">(old page)</span>
              </th>
              <th scope="col" className="w-[19%] py-1.5 pr-2 text-right font-normal sm:w-[16%]">
                B <span className="whitespace-nowrap">(remake)</span>
              </th>
              <th scope="col" className="py-1.5 pl-2 pr-4 font-normal sm:pl-4 sm:pr-5">
                Difference (B vs A)
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.steps.map((s) => (
              <tr key={s.key} className={cn("border-b align-top tabular-nums last:border-b-0", s.primary && "bg-muted/40")}>
                <th scope="row" className="py-2 pl-4 pr-2 text-left font-normal sm:pl-5">
                  <span className={cn(s.primary && "font-medium")}>{s.label}</span>
                  {STEP_NOTES[s.key] && <span className="block text-xs text-muted-foreground">{STEP_NOTES[s.key]}</span>}
                </th>
                <ArmCell arm={s.a} landing={s.key === "landing"} />
                <ArmCell arm={s.b} landing={s.key === "landing"} />
                <td className="py-2 pl-2 pr-4 sm:pl-4 sm:pr-5">
                  {s.key === "landing" ? (
                    <span className={cn("text-xs", summary.split.flagged ? "text-destructive" : "text-muted-foreground")}>
                      {summary.split.flagged ? "split looks off" : "split looks fine"}
                      {summary.split.p !== null && `, ${pValue(summary.split.p)}`}
                    </span>
                  ) : (
                    <DiffCell step={s} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        {summary.final
          ? "The call on Opened sign-up is in. "
          : `Opened sign-up gets one call, when each version reaches ~${summary.planned} or sign-up closes (Fri 4 Dec), whichever comes first. `}
        It is the only row the plan has enough people for: Signed up and Paid are too small to call either way, so read them for reference.
        This page refreshes every minute, but looking more often doesn&apos;t make the numbers more certain, so don&apos;t stop early on a
        good day. Each row counts a browser once, and only what it did after it first saw its version.
      </p>
    </DashSection>
  );
}

function ArmCell({ arm, landing }: { arm: AbStepResult["a"]; landing: boolean }) {
  return (
    <td className="py-2 pr-2 text-right">
      <span className="font-medium">{arm.people}</span>
      {!landing && arm.rate !== null && <span className="block text-xs text-muted-foreground">{pct(arm.rate)}</span>}
    </td>
  );
}

function DiffCell({ step }: { step: AbStepResult }) {
  if (step.diffPoints === null || step.ci95 === null || step.p === null) {
    return <span className="text-muted-foreground">{step.verdict}</span>;
  }
  const called = step.verdict === "B ahead" || step.verdict === "A ahead";
  return (
    <div className={cn("min-w-0", !step.primary && "text-muted-foreground")}>
      <span>{signed(step.diffPoints)} pts</span>{" "}
      <span className={cn(called ? "font-medium text-foreground" : "text-muted-foreground")}>· {step.verdict}</span>
      <span className="block text-xs text-muted-foreground">
        95% range {signed(step.ci95.low)} to {signed(step.ci95.high)} · {pValue(step.p)}
      </span>
    </div>
  );
}
