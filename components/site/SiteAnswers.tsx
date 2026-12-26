import { Plus } from "lucide-react";

/** Questions that open on a tap: only the questions show, so a page stays short. A row with no answer yet is left out. */
export function SiteAnswers({ rows }: { rows: readonly { q: string; a: string | null }[] }) {
  return (
    <div className="site-answers">
      {rows.filter((row) => row.a).map((row) => (
        <details key={row.q}>
          <summary>
            {row.q}
            <Plus aria-hidden="true" />
          </summary>
          <p>{row.a}</p>
        </details>
      ))}
    </div>
  );
}
