import type { Metadata } from "next";
import Link from "next/link";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { clipLines, SESSIONS, sessionLinks, trackedPath } from "@/lib/elemental/web/sessions";
import { loadSessions, loadViewTotals, SESSIONS_MIGRATION, type LinkTotals } from "@/lib/supabase/elemental-sessions";

import { saveSessionAction } from "./actions";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental speaker sessions" };

const INPUT =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LINK_CLASS =
  "inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

const ERRORS: Record<string, string> = {
  session: "Unknown session.",
  link: "Not saved: links must be https YouTube or Google Drive.",
  clip: "Not saved: a clip line has a bad link (https YouTube or Google Drive), or there are more than 20.",
  save: `Not saved: the database refused it. Is ${SESSIONS_MIGRATION} pushed?`,
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function totalsLine(t: LinkTotals | undefined): string {
  if (!t) return "no opens yet";
  const sources = Object.entries(t.bySource)
    .map(([k, n]) => `${k} ${n}`)
    .join(", ");
  return `${t.opens} opens · ${t.students} students · ${t.teams} teams · ${t.anonymous} signed-out (${sources})`;
}

/**
 * /admin/hackathon/elemental/sessions (HAC-120): staff fill each speaker
 * session's missing links, and see totals of who opened what. Totals only:
 * no student is named here.
 */
export default async function AdminElementalSessionsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const [{ sessions, stored }, totals] = await Promise.all([loadSessions(), loadViewTotals()]);
  const byLink = new Map((totals ?? []).map((t) => [`${t.sessionId}|${t.linkKey}`, t]));
  const error = ERRORS[one(sp.error) ?? ""];
  const saved = one(sp.saved);

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-medium tracking-tight">Elemental speaker sessions</h2>
          <p className="text-sm text-muted-foreground">
            Shown on Island learn and in the Discord learn channel. Every link goes through the tracked redirect.
          </p>
        </div>
        <Link href="/admin/hackathon/elemental" className={LINK_CLASS}>
          ← Back to progress
        </Link>
      </div>

      {!stored || totals === null ? (
        <p className="rounded-md border border-border p-3 text-sm">
          The sessions tables are not in the database yet ({SESSIONS_MIGRATION}): showing the seed, saving and view counts are off.
        </p>
      ) : null}
      {error ? <p className="rounded-md border border-destructive p-3 text-sm text-destructive">{error}</p> : null}
      {saved ? <p className="rounded-md border border-border p-3 text-sm">Saved {saved}.</p> : null}

      {sessions.map((s) => {
        const seed = SESSIONS.find((x) => x.id === s.id);
        return (
          <section key={s.id} className="space-y-3 border-t border-border pt-4" aria-labelledby={`s-${s.id}`}>
            <h3 id={`s-${s.id}`} className="font-medium">
              {s.when} · {s.title}
            </h3>
            <ul className="space-y-1 text-sm">
              {sessionLinks(s).map((l) => (
                <li key={l.key} className="min-w-0 break-words">
                  <span className="font-mono text-xs">{l.key}</span> {l.label}:{" "}
                  <span className="text-muted-foreground">{totalsLine(byLink.get(`${s.id}|${l.key}`))}</span>
                  <br />
                  <span className="font-mono text-xs text-muted-foreground">
                    {trackedPath(s.id, l.key, "discord")}
                  </span>
                </li>
              ))}
              {sessionLinks(s).length === 0 ? <li className="text-muted-foreground">No links yet.</li> : null}
            </ul>
            <form action={saveSessionAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="session_id" value={s.id} />
              <label className="grid gap-1 text-sm">
                Speaker credit
                <input name="speaker" defaultValue={s.speaker ?? ""} placeholder={seed?.speaker ?? "empty"} className={INPUT} />
              </label>
              <label className="grid gap-1 text-sm">
                Full recording URL
                <input name="full_url" type="url" defaultValue={s.fullUrl ?? ""} placeholder="https://youtu.be/…" className={INPUT} />
              </label>
              <label className="grid gap-1 text-sm">
                Shorts playlist URL
                <input name="shorts_url" type="url" defaultValue={s.shortsUrl ?? ""} placeholder="https://www.youtube.com/playlist?list=…" className={INPUT} />
              </label>
              <label className="grid gap-1 text-sm sm:col-span-2">
                Clips, one per line: title | url (a single - clears them; empty keeps the current ones)
                <textarea name="clips" rows={4} defaultValue={clipLines(s.clips)} className={`${INPUT} font-mono text-xs`} />
              </label>
              <div>
                <button type="submit" className={LINK_CLASS} disabled={!stored}>
                  Save {s.id}
                </button>
              </div>
            </form>
          </section>
        );
      })}
    </div>
  );
}
