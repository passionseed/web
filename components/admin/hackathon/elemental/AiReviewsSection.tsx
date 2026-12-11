import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { aiTotal, reviewerGap, sortByAiTotal, type AiReview } from "@/lib/hackathon/elemental/ai-review";
import { SCORE_FIELDS } from "@/lib/hackathon/elemental/final-score";
import type { AiReviews } from "@/lib/supabase/elemental-ai-reviews";

type Team = { id: string; label: string; title: string | null; element: string; finalist: boolean };

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/**
 * Staff-only AI read of each hand-in. Never part of the judges' mean, never shown to judges.
 * Server component; the page checks requireAdmin before it renders this.
 */
export function AiReviewsSection({ reviews, teams }: { reviews: AiReviews; teams: Team[] }) {
  if (reviews.status === "not_migrated") {
    return (
      <DashSection id="scores-ai" title="AI review" meta="staff only">
        <QuietNotice>The AI review table is not in this database yet ({reviews.migration}).</QuietNotice>
      </DashSection>
    );
  }
  if (reviews.status === "error") {
    return (
      <DashSection id="scores-ai" title="AI review" meta="staff only">
        <QuietNotice>Could not read the AI reviews ({reviews.message}).</QuietNotice>
      </DashSection>
    );
  }
  const rows = sortByAiTotal(teams.flatMap((t) => (reviews.byTeam.has(t.id) ? [{ team: t, review: reviews.byTeam.get(t.id) as AiReview }] : [])));
  return (
    <DashSection id="scores-ai" title="AI review" meta={`${rows.length} teams · staff only`}>
      <p className="mb-3 text-sm text-muted-foreground">
        A machine read of each hand-in against the four criteria (mean of the reviewers, 1 to 5). It is a reading aid: it is not counted in the judges&apos; mean and
        judges never see it. Scores come from the video and the written hand-in; a claim that is not shown or heard counts for little.
      </p>
      {rows.length === 0 ? (
        <QuietNotice>No AI review loaded yet.</QuietNotice>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Team</th>
                <th className="py-2 pr-3">Element</th>
                <th className="py-2 pr-3 text-right">AI total</th>
                <th className="py-2 pr-3">{SCORE_FIELDS.join(" / ")}</th>
                <th className="py-2">Notes</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map(({ team, review }, i) => {
                const gap = reviewerGap(review.reviewers);
                return (
                  <tr key={team.id} className="border-t border-border align-top">
                    <td className="py-2 pr-3">{i + 1}</td>
                    <td className="py-2 pr-3">
                      <div>{team.label}</div>
                      {team.title && <div className="text-xs text-muted-foreground">{team.title}</div>}
                      {team.finalist && <div className="text-xs font-medium">finalist</div>}
                    </td>
                    <td className="py-2 pr-3">{team.element}</td>
                    <td className="py-2 pr-3 text-right font-medium">{aiTotal(review.scores)}</td>
                    <td className="py-2 pr-3">
                      {SCORE_FIELDS.map((f) => fmt(review.scores[f])).join(" ")}
                      {gap !== null && (
                        <div className="text-xs text-muted-foreground">
                          {review.reviewers.length} reviewers{gap >= 8 ? `, ${gap} pts apart` : ""}
                        </div>
                      )}
                    </td>
                    <td className="py-2">
                      {review.attention && <p className="mb-1 text-xs font-medium text-destructive">Staff: {review.attention}</p>}
                      {(review.strongest || review.weakest || review.doubts) && (
                        <details className="text-xs text-muted-foreground">
                          <summary>reading</summary>
                          {review.strongest && <p className="whitespace-pre-line">Strongest: {review.strongest}</p>}
                          {review.weakest && <p className="whitespace-pre-line">Weakest: {review.weakest}</p>}
                          {review.doubts && <p className="whitespace-pre-line">Ask the team: {review.doubts}</p>}
                          {review.reviewers.map((r) => (
                            <p key={r.src}>
                              {r.src}: {aiTotal(r.scores)} ({SCORE_FIELDS.map((f) => fmt(r.scores[f])).join(" ")})
                            </p>
                          ))}
                        </details>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashSection>
  );
}
