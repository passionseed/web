import { RFW_STAGES, RFW_TEAM_SIZES, labelOf, needsParent } from "@/lib/rfw/application";
import type { RfwApplicationRow } from "@/lib/rfw/store";

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap break-words text-sm">{children}</dd>
    </div>
  );
}

function Application({ row }: { row: RfwApplicationRow }) {
  const parentMissing = needsParent(row.stage) && !row.parent_aware;
  return (
    <li className="rounded-md border border-border p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-base font-medium">
          {row.award} · {row.contest_name}
        </p>
        <p className="text-xs text-muted-foreground">
          {when(row.created_at)}
          {row.submissions > 1 && ` · sent ${row.submissions}×`}
          {row.source && ` · from ${row.source}`}
        </p>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {row.full_name}
        {row.nickname && ` (${row.nickname})`} · {labelOf(RFW_STAGES, row.stage)} · {row.school} · team: {labelOf(RFW_TEAM_SIZES, row.team_size)} · won{" "}
        {row.win_year === "older" ? "before 2567" : row.win_year}
      </p>
      <dl className="mt-4 grid gap-4 md:grid-cols-2">
        <Detail label="The winning project">{row.project}</Detail>
        <Detail label="The business they want">{row.business}</Detail>
        <Detail label="Contact">
          <a href={`mailto:${row.email}`} className="underline underline-offset-2">
            {row.email}
          </a>
          {row.phone && ` · ${row.phone}`}
        </Detail>
        <Detail label="Parent">
          {row.parent_name || row.parent_phone ? `${row.parent_name ?? ""}${row.parent_phone ? ` · ${row.parent_phone}` : ""}` : "-"}
          {parentMissing && <span className="ml-2 text-destructive">parent not told</span>}
        </Detail>
        <Detail label="Proof">
          {row.proof_url ? (
            <a href={row.proof_url} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-2">
              {row.proof_url}
            </a>
          ) : (
            "none yet"
          )}
        </Detail>
      </dl>
    </li>
  );
}

/** Every application, newest first. */
export function RfwApplicationsList({ rows }: { rows: RfwApplicationRow[] }) {
  if (rows.length === 0) {
    return <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">No applications yet.</p>;
  }
  const withProof = rows.filter((r) => r.proof_url).length;
  return (
    <div className="space-y-3">
      <p className="text-sm">
        <span className="font-medium">{rows.length}</span> applications · {withProof} with a proof link
      </p>
      <ul className="space-y-3">
        {rows.map((row) => (
          <Application key={row.id} row={row} />
        ))}
      </ul>
    </div>
  );
}
