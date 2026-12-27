import type { Metadata } from "next";

import { AdminEmptyState, AdminErrorState } from "@/components/admin/shared/AdminStates";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { FEEDBACK_FORM_VERSION } from "@/lib/hackathon/elemental/feedback";
import { summarizeFeedback, type QuestionTotal } from "@/lib/hackathon/elemental/feedback-summary";
import { listSubmittedAnswers } from "@/lib/supabase/elemental-feedback";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental: feedback" };

function Count({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-sm">{label}</p>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function Bars({ q }: { q: QuestionTotal }) {
  if (q.kind === "text") return <p className="text-sm text-muted-foreground">{q.answered} wrote something. Open answers are not shown here.</p>;
  const rows = q.kind === "scale" ? q.counts.map((c) => ({ key: String(c.value), label: String(c.value), count: c.count })) : q.counts.map((c) => ({ key: c.value, label: c.th, count: c.count }));
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <div key={r.key} className="grid grid-cols-[minmax(0,14rem)_1fr_3rem] items-center gap-3 text-sm">
          <span className="truncate" title={r.label}>
            {r.label}
          </span>
          <span className="h-2 rounded-full bg-muted">
            <span className="block h-2 rounded-full bg-foreground/70" style={{ width: `${(r.count / max) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums">{r.count}</span>
        </div>
      ))}
    </div>
  );
}

/** /admin/hackathon/feedback: totals of the Elemental feedback form. Never a single student's answers. */
export default async function ElementalFeedbackAdminPage() {
  await requireAdmin();
  let data: Awaited<ReturnType<typeof listSubmittedAnswers>>;
  try {
    data = await listSubmittedAnswers();
  } catch {
    return <AdminErrorState title="Could not load the feedback" message="The feedback table didn't answer. If the migration hasn't run yet, that's expected." />;
  }
  const summary = summarizeFeedback(data.answers);
  const overall = summary.questions.find((q): q is Extract<QuestionTotal, { kind: "scale" }> => q.id === "overall" && q.kind === "scale");
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Feedback and certificates</h2>
        <p className="text-sm text-muted-foreground">
          Totals only, form {FEEDBACK_FORM_VERSION}. Each submitted form unlocks that student&apos;s certificate when their team handed in and, under 20, a parent said yes.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Count label="Submitted" value={summary.total} />
        <Count label="Started, not sent" value={data.drafts} />
        <Count label="Average overall" value={overall?.average ?? "–"} note="1 to 5" />
        <Count label="NPS" value={summary.nps ?? "–"} note="from 'would you invite a friend', 0 to 10" />
      </div>
      {summary.total === 0 ? (
        <AdminEmptyState title="No feedback yet" description="Totals show here once students start submitting." />
      ) : (
        <ol className="space-y-6">
          {summary.questions.map((q, i) => (
            <li key={q.id} className="space-y-2 rounded-lg border p-4">
              <p className="text-sm">
                <span className="mr-2 text-muted-foreground tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                {q.th}
                <span className="ml-2 text-xs text-muted-foreground">
                  {q.answered} answered{q.kind === "scale" && q.average !== null ? ` · average ${q.average}` : ""}
                </span>
              </p>
              <Bars q={q} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
