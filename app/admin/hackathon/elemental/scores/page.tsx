import type { Metadata } from "next";
import Link from "next/link";

import { AiReviewsSection } from "@/components/admin/hackathon/elemental/AiReviewsSection";
import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { SCORE_FIELDS, SCORE_MAX, judgeLabel, scoreCriteria } from "@/lib/hackathon/elemental/final-score";
import { loadStaffScores, parseExpected } from "@/lib/hackathon/elemental/final-score-staff";
import { OWNER_ELEMENTS } from "@/lib/hackathon/elemental/owner-link";
import { loadAiReviews } from "@/lib/supabase/elemental-ai-reviews";

import { setScoresLockAction, staffScoreAction } from "./actions";
import { FinalistPicker } from "./FinalistPicker";
import { PitchOrderEditor } from "./PitchOrderEditor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Elemental final scores" };

const RESULTS: Record<string, string> = {
  saved: "Saved.",
  locked: "Not saved: judging is locked. Unlock it first.",
  "bad-judge": "Not saved: pick a judge.",
  "bad-input": "Not saved: give all four scores (1 to 10).",
  "bad-team": "Not saved: that team was not found.",
  failed: "Not saved: the database refused. Try again.",
};

const button =
  "inline-flex h-9 items-center rounded-md border border-input bg-background px-3 text-xs font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground md:h-8";
const field = "h-9 rounded-md border border-input bg-background px-2 text-sm";

/**
 * HAC-107: the judges' final scores. Per team each judge's weighted total (out
 * of 100), the mean, the count and the spread, sorted by mean; teams with fewer
 * judges than expected are flagged. Formula: lib/hackathon/elemental/final-score.ts.
 * Staff tick the finalists here; judges see and score only those (Big, 2026-12-09).
 */
export default async function AdminElementalScoresPage({ searchParams }: { searchParams: Promise<{ expected?: string; result?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const expected = parseExpected(sp.expected);
  const [data, aiReviews] = await Promise.all([loadStaffScores(expected), loadAiReviews().catch((): Awaited<ReturnType<typeof loadAiReviews>> => ({ status: "error", message: "unknown" }))]);
  const csvHref = `/admin/hackathon/elemental/scores/csv${expected ? `?expected=${expected}` : ""}`;

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">
            {ELEMENTAL.series}: {ELEMENTAL.edition} final scores
          </h2>
          {data.status === "ok" && (
            <p className="text-sm tabular-nums text-muted-foreground">
              {data.picks.filter((p) => p.finalist).length} finalists · {data.teams.length} teams · {data.rows.length} scores · {data.teams.filter((t) => t.short).length} short of judges ·{" "}
              {data.lockedAt ? `locked ${new Date(data.lockedAt).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" })}` : "open"}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={csvHref} className={button}>
            Export CSV
          </a>
          <Link href="/admin/hackathon/elemental" className={button}>
            ← Back to progress
          </Link>
        </div>
      </div>
      {sp.result && RESULTS[sp.result] && <p className="text-sm">{RESULTS[sp.result]}</p>}
      <p className="text-sm text-muted-foreground">
        Judge total = sum of (score ÷ 5 × points) over {scoreCriteria().map(({ criterion }) => `${criterion.name} ${criterion.points}`).join(", ")}. Team
        result = mean of its judges&apos; totals. Equal means are ties (no tie-break). &quot;Expected&quot; is the most judges any team of the same element has;
        set it with <span className="font-mono">?expected=3</span>. Judges see only their own scores and the submitted work.
      </p>

      {data.status === "not_migrated" ? (
        <QuietNotice>The final scores table is not in this database yet ({data.migration}).</QuietNotice>
      ) : data.status === "error" ? (
        <QuietNotice>Could not read the scores ({data.message}).</QuietNotice>
      ) : (
        <>
          <DashSection id="scores-lock" title="Lock" meta={data.lockedAt ? "locked" : "open"}>
            <form action={setScoresLockAction} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="lock" value={data.lockedAt ? "0" : "1"} />
              <button type="submit" className={button}>
                {data.lockedAt ? "Unlock judging" : "Lock judging"}
              </button>
              <span className="text-sm text-muted-foreground">
                {data.lockedAt ? "Nobody can change a score, staff included." : "Judges can change their own scores until you lock."}
              </span>
            </form>
          </DashSection>

          <DashSection id="scores-finalists" title="Finalists" meta="judges score only these">
            {data.finalistsMigration ? (
              <QuietNotice>The finalists column is not in this database yet ({data.finalistsMigration}). Judges see no team until it is applied and teams are ticked.</QuietNotice>
            ) : data.picks.length === 0 ? (
              <QuietNotice>No live team yet.</QuietNotice>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted-foreground">
                  Tick a team to make it a finalist; it saves at once. Judges see only the finalists of their element (all-teams judges: every finalist), with
                  or without a hand-in. Unticking hides the team from judges but keeps any scores they gave.
                </p>
                <FinalistPicker picks={data.picks} elements={OWNER_ELEMENTS} />
              </>
            )}
          </DashSection>

          <DashSection id="scores-pitch-order" title="Pitch order" meta="judges see teams in this order">
            {data.pitchOrderError ? (
              <QuietNotice>Could not read the pitch order ({data.pitchOrderError}). Judges see finalists in the order they were ticked. Reload to try again.</QuietNotice>
            ) : data.pitchLine.length === 0 ? (
              <QuietNotice>Tick finalists first.</QuietNotice>
            ) : (
              <>
                <p className="mb-3 text-sm text-muted-foreground">
                  Put each element&apos;s finalists in the order they pitch on Meet; every move saves. Elements are listed in judging-slot order. A team ticked
                  later goes to the end of its element.
                </p>
                <PitchOrderEditor key={data.pitchLine.map((p) => p.id).join(",")} line={data.pitchLine} />
              </>
            )}
          </DashSection>

          <DashSection id="scores-teams" title="Per team" meta="sorted by mean">
            {data.teams.length === 0 ? (
              <QuietNotice>No finalist, hand-in or score yet.</QuietNotice>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Team</th>
                      <th className="py-2 pr-3">Element</th>
                      <th className="py-2 pr-3 text-right">Mean</th>
                      <th className="py-2 pr-3 text-right">Judges</th>
                      <th className="py-2 pr-3 text-right">Spread</th>
                      <th className="py-2">Each judge (total / {SCORE_FIELDS.join(" ")})</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {data.teams.map((t) => (
                      <tr key={t.id} className="border-t border-border align-top">
                        <td className="py-2 pr-3">{t.rank === null ? "–" : `${t.rank}${t.tied ? " (tie)" : ""}`}</td>
                        <td className="py-2 pr-3">
                          <div>{t.label}</div>
                          {t.title && <div className="text-xs text-muted-foreground">{t.title}</div>}
                          {t.finalist && <div className="text-xs font-medium">finalist</div>}
                          {!t.handedIn && <div className="text-xs text-muted-foreground">ยังไม่ส่งงาน</div>}
                        </td>
                        <td className="py-2 pr-3">{t.element}</td>
                        <td className="py-2 pr-3 text-right font-medium">{t.result.mean ?? "–"}</td>
                        <td className={`py-2 pr-3 text-right ${t.short ? "font-medium text-destructive" : ""}`}>
                          {t.result.count}/{t.expected}
                          {t.short ? " short" : ""}
                        </td>
                        <td className="py-2 pr-3 text-right">{t.result.spread ?? "–"}</td>
                        <td className="py-2">
                          {t.judges.map((j) => (
                            <div key={j.judge}>
                              <span className="font-mono text-xs">{judgeLabel(j.judge)}</span> {j.total} / {SCORE_FIELDS.map((f) => j.scores[f]).join(" ")}
                              {j.enteredByStaff && <span className="text-xs text-muted-foreground"> (entered by staff)</span>}
                              {j.comment && (
                                <details className="text-xs text-muted-foreground">
                                  <summary>comment</summary>
                                  <p className="whitespace-pre-line">{j.comment}</p>
                                </details>
                              )}
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </DashSection>

          <AiReviewsSection reviews={aiReviews} teams={data.picks} />

          <DashSection id="scores-enter" title="Enter for a judge" meta="marked entered by staff">
            <form action={staffScoreAction} className="flex flex-wrap items-end gap-3 text-sm">
              <label className="flex flex-col gap-1">
                Team
                <select name="teamId" required className={field}>
                  {[
                    { label: "Finalists", teams: data.picks.filter((p) => p.finalist) },
                    { label: "Other teams", teams: data.picks.filter((p) => !p.finalist) },
                  ]
                    .filter((g) => g.teams.length > 0)
                    .map((g) => (
                      <optgroup key={g.label} label={g.label}>
                        {g.teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label} ({t.element})
                          </option>
                        ))}
                      </optgroup>
                    ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                Judge
                <select name="judge" required className={field}>
                  {data.judgeOrgs.map((org) => (
                    <option key={org} value={`org:${org}`}>
                      {org}
                    </option>
                  ))}
                  <option value="me">Me (my staff account)</option>
                </select>
              </label>
              {scoreCriteria().map(({ field: f, criterion }) => (
                <label key={f} className="flex flex-col gap-1">
                  {criterion.name} ({criterion.points})
                  <select name={f} required defaultValue="" className={field}>
                    <option value="" disabled>
                      –
                    </option>
                    {Array.from({ length: SCORE_MAX }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label className="flex min-w-[240px] flex-1 flex-col gap-1">
                Comment (optional)
                <input name="comment" maxLength={2000} className={field} />
              </label>
              <button type="submit" className={button} disabled={Boolean(data.lockedAt)}>
                Save score
              </button>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">Saving again for the same team and judge replaces that row. Judges in the list picked a judging slot or already have a score.</p>
          </DashSection>
        </>
      )}
    </div>
  );
}
