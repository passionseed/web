"use client";

import { useState, useTransition } from "react";

import type { FinalistPick } from "@/lib/hackathon/elemental/final-score-staff";
import { moveId } from "@/lib/hackathon/elemental/pitch-order";

import { setPitchOrderAction } from "./actions";

/**
 * The order finalists pitch in, per element, moved with up and down. Each
 * move saves the element's whole list at once. Judges see their teams in this
 * order (Big, 2026-12-10).
 */
export function PitchOrderEditor({ line }: { line: FinalistPick[] }) {
  const [teams, setTeams] = useState(line);
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const groups = [...new Set(teams.map((t) => t.element))].map((element) => ({ element, teams: teams.filter((t) => t.element === element) }));

  const move = (element: string, id: string, delta: -1 | 1) => {
    const before = teams.filter((t) => t.element === element);
    const ids = moveId(
      before.map((t) => t.id),
      id,
      delta
    );
    const byId = new Map(before.map((t) => [t.id, t]));
    setError(null);
    setTeams((all) => withElement(all, element, ids.map((i) => byId.get(i)!)));
    setBusy((b) => new Set(b).add(element));
    startTransition(async () => {
      const res = await setPitchOrderAction(element, ids).catch(() => ({ ok: false as const, error: "Not saved: network error. Try again." }));
      if (!res.ok) {
        // Undo this element only; another element's move may have saved meanwhile.
        setTeams((all) => withElement(all, element, before));
        setError(res.error);
      }
      setBusy((b) => {
        const next = new Set(b);
        next.delete(element);
        return next;
      });
    });
  };

  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <fieldset key={g.element} className="min-w-0 rounded-md border border-border p-3" disabled={busy.has(g.element)}>
            <legend className="px-1 text-sm font-medium">
              {g.element} <span className="tabular-nums text-muted-foreground">({g.teams.length})</span>
            </legend>
            <ol className="space-y-1">
              {g.teams.map((t, i) => (
                <li key={t.id} className="flex items-center gap-2 text-sm">
                  <span className="w-5 flex-none text-right tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 break-words">{t.label}</span>
                  <button
                    type="button"
                    onClick={() => move(g.element, t.id, -1)}
                    disabled={i === 0}
                    aria-label={`Move ${t.label} up`}
                    className="h-8 w-8 flex-none rounded border border-border disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(g.element, t.id, 1)}
                    disabled={i === g.teams.length - 1}
                    aria-label={`Move ${t.label} down`}
                    className="h-8 w-8 flex-none rounded border border-border disabled:opacity-30"
                  >
                    ↓
                  </button>
                </li>
              ))}
            </ol>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

/** The list with one element's teams replaced, in the given order, other elements untouched. */
function withElement(all: FinalistPick[], element: string, ordered: FinalistPick[]): FinalistPick[] {
  let k = 0;
  return all.map((t) => (t.element === element ? ordered[k++] : t));
}
