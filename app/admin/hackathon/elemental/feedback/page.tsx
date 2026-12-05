import type { Metadata } from "next";
import Link from "next/link";

import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { PACES, summarizeWorkshopFeedback, type WorkshopSummary } from "@/lib/hackathon/elemental/workshop-feedback";
import { listWorkshopFeedback, WorkshopFeedbackNotSetUpError } from "@/lib/supabase/elemental-workshop-feedback";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental workshop feedback" };

const time = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function WorkshopBlock({ s }: { s: WorkshopSummary }) {
  const link = `/hackathon/elemental/feedback?w=${s.workshop.key}`;
  const comments = s.rows.filter((r) => r.best || r.improve);
  return (
    <DashSection
      id={`wf-${s.workshop.key}`}
      title={`${s.workshop.en} · ${s.workshop.whenTh}`}
      meta={
        <Link href={link} className="underline underline-offset-2" target="_blank">
          Form link
        </Link>
      }
    >
      {s.count === 0 ? (
        <QuietNotice>No answers yet.</QuietNotice>
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Answers</dt>
              <dd className="text-xl tabular-nums">{s.count}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Overall</dt>
              <dd className="text-xl tabular-nums">{s.overallAvg} / 5</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Useful</dt>
              <dd className="text-xl tabular-nums">{s.usefulnessAvg} / 5</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Pace</dt>
              <dd className="tabular-nums">
                {PACES.map((p) => `${p.th} ${s.pace[p.value]}`).join(" · ")}
              </dd>
            </div>
          </dl>
          {comments.length > 0 && (
            <ul className="divide-y border-t">
              {comments.map((r, i) => (
                <li key={i} className="space-y-1 py-3 text-sm">
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {time(r.createdAt)} · {r.overall}/5 · useful {r.usefulness}/5
                    {r.teamName ? ` · ${r.teamName}` : ""}
                  </p>
                  {r.best && (
                    <p className="whitespace-pre-wrap break-words">
                      <span className="text-muted-foreground">Best: </span>
                      {r.best}
                    </p>
                  )}
                  {r.improve && (
                    <p className="whitespace-pre-wrap break-words">
                      <span className="text-muted-foreground">Improve: </span>
                      {r.improve}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </DashSection>
  );
}

export default async function AdminElementalWorkshopFeedbackPage() {
  await requireAdmin();
  let summaries: WorkshopSummary[] | null = null;
  let notSetUp = false;
  try {
    summaries = summarizeWorkshopFeedback(await listWorkshopFeedback());
  } catch (error) {
    if (error instanceof WorkshopFeedbackNotSetUpError) notSetUp = true;
    else throw error;
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="min-w-0">
        <h2 className="text-lg font-medium tracking-tight">
          {ELEMENTAL.series}: {ELEMENTAL.edition} workshop feedback
        </h2>
        <p className="text-sm text-muted-foreground">Anonymous. Send students the form link under each workshop.</p>
      </div>
      {notSetUp && <QuietNotice>The feedback table is not in the database yet. Apply the migration first.</QuietNotice>}
      {summaries?.map((s) => <WorkshopBlock key={s.workshop.key} s={s} />)}
    </div>
  );
}
