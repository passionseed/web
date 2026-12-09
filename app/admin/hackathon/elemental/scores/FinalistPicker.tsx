"use client";

import { useState, useTransition } from "react";

import type { FinalistPick } from "@/lib/hackathon/elemental/final-score-staff";

import { setFinalistAction } from "./actions";

/**
 * One checkbox per live team, one group per element, saved the moment it is
 * ticked. Judges see and score only the ticked teams (Big, 2026-12-09).
 */
export function FinalistPicker({ picks, elements }: { picks: FinalistPick[]; elements: readonly string[] }) {
  const [marked, setMarked] = useState(() => new Set(picks.filter((p) => p.finalist).map((p) => p.id)));
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const toggle = (id: string, next: boolean) => {
    setError(null);
    setMarked((prev) => withId(prev, id, next));
    setBusy((prev) => withId(prev, id, true));
    startTransition(async () => {
      const res = await setFinalistAction(id, next).catch(() => ({ ok: false as const, error: "Not saved: network error. Try again." }));
      if (!res.ok) {
        setMarked((prev) => withId(prev, id, !next));
        setError(res.error);
      }
      setBusy((prev) => withId(prev, id, false));
    });
  };

  const groups = elements.map((element) => ({ element, teams: picks.filter((p) => p.element === element) })).filter((g) => g.teams.length > 0);

  return (
    <div className="space-y-4">
      <p className="text-sm tabular-nums">
        {marked.size} finalists · {groups.map((g) => `${g.element} ${g.teams.filter((t) => marked.has(t.id)).length}`).join(" · ")}
      </p>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <fieldset key={g.element} className="min-w-0 rounded-md border border-border p-3">
            <legend className="px-1 text-sm font-medium">
              {g.element} <span className="tabular-nums text-muted-foreground">({g.teams.filter((t) => marked.has(t.id)).length} of {g.teams.length})</span>
            </legend>
            <ul className="space-y-1">
              {g.teams.map((t) => (
                <li key={t.id}>
                  <label className="flex min-h-9 cursor-pointer items-start gap-2 py-1 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 shrink-0"
                      checked={marked.has(t.id)}
                      disabled={busy.has(t.id)}
                      onChange={(e) => toggle(t.id, e.target.checked)}
                    />
                    <span className="min-w-0">
                      <span className="block break-words">{t.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {t.title || t.clipUrl ? (
                          <>
                            {t.title ?? "hand-in"}
                            {t.clipUrl && (
                              <>
                                {" · "}
                                <a href={t.clipUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                                  clip ↗
                                </a>
                              </>
                            )}
                          </>
                        ) : (
                          "ยังไม่ส่งงาน"
                        )}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

function withId(set: Set<string>, id: string, on: boolean): Set<string> {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
}
