import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { TeamSwitcher } from "@/components/hackathon/elemental/team-notes/TeamSwitcher";
import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { NOTE_MAX, QUICK_SCALE, stepForScore, TEAM_NOTES_COPY as C } from "@/lib/hackathon/elemental/team-notes";
import { switcherTeams } from "@/lib/hackathon/elemental/team-standings";
import {
  loadTeamNotes,
  markTeamNotesRead,
  resolveTeamNotesViewer,
  type TeamNote,
  type TeamNotesData,
} from "@/lib/supabase/elemental-team-notes";
import { loadTeamStandings } from "@/lib/supabase/elemental-team-standings";
import { createClient } from "@/utils/supabase/server";

import { addTeamNoteAction, deleteTeamNoteAction, setOnsiteScoreAction } from "./actions";

// Who is signed in and the notes change all the time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ความเห็นจากทีมงาน | Elemental Hackathon",
  robots: { index: false, follow: false },
};

const TIME = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * Staff notes on one Elemental team (Big, 2026-12-06; Linear HAC-116). The
 * bot links here by hackathon_event_teams.id. Staff (Host, Safety, Helper,
 * Mentor, or a site admin) read every note, add their own, and set their
 * onsite estimate (HAC-118: a five-step quick scale stored as the same
 * 0-100 score). Each note is a memo (staff only) or a team note. The team's
 * own paid students read team notes and the average, without staff names,
 * and never a memo (loadTeamNotes). Everyone else gets a 404.
 */
export default async function TeamNotesPage({ params }: { params: Promise<{ teamId: string }> }) {
  const { teamId } = await params;
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const found = await resolveTeamNotesViewer(user, teamId);
  if (!found) notFound();
  // Before the migration is applied, or on a hiccup: a short notice rather than a broken page.
  const data = await loadTeamNotes(teamId, found.viewer).catch((error: unknown) => {
    console.error("[elemental team notes] load failed", { code: (error as { code?: string } | null)?.code });
    return null;
  });
  const staff = found.viewer.role === "staff";
  // Staff only: every team in standings order, for the switcher and this team's board link.
  const standings = staff ? await loadTeamStandings() : null;
  // A team member has now seen every team note shown here (newest first): the whiteboard dot clears.
  if (data && found.viewer.role === "team" && data.notes.length > 0) {
    await markTeamNotesRead(teamId, found.viewer.userId, data.notes[0].createdAt).catch((error: unknown) => {
      console.error("[elemental team notes] read mark failed", { code: (error as { code?: string } | null)?.code });
    });
  }

  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-8" lang="th">
        {standings && (
          <TeamSwitcher teams={switcherTeams(standings)} current={teamId} boardHref={standings.find((s) => s.teamId === teamId)?.boardHref ?? null} />
        )}
        <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
          Elemental Hackathon{staff ? ` · ${C.staffKicker}` : ""}
        </p>
        <h1 className="mt-2 text-[30px] leading-[1.25]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
          {C.title}
        </h1>
        <p className="mt-1 text-[20px]" style={{ fontWeight: 500 }}>
          {found.teamName}
        </p>
        {!staff && (
          <p className="mt-3 text-[17px] leading-[1.55]" style={{ color: G.secondary }}>
            {C.teamIntro}
          </p>
        )}

        {data ? (
          <>
            <Section title={C.onsiteHeading}>
              <OnsiteSummary onsite={data.onsite} />
              {staff ? <OnsiteForm teamId={teamId} yourScore={data.yourScore} /> : <Fine>{C.onsiteDisclaimer}</Fine>}
            </Section>

            <Section title={C.notesHeading}>
              {staff && <NoteForm teamId={teamId} />}
              <NotesList notes={data.notes} staff={staff} teamId={teamId} />
            </Section>
          </>
        ) : (
          <p className="mt-8 px-4 py-3 text-[17px]" style={{ border: `1px solid ${G.error}`, color: G.text }} role="alert">
            {C.unavailable}
          </p>
        )}

        {!staff && (
          <Link href="/hackathon/elemental/home" className="mt-10 inline-block text-[17px] underline underline-offset-4" style={{ color: G.secondary }}>
            {C.backHome}
          </Link>
        )}
      </div>
    </main>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t pt-6" style={{ borderColor: G.rule }}>
      <h2 className="text-[20px]" style={{ fontWeight: 500 }}>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fine({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 text-[15px] leading-[1.55]" style={{ color: G.fine }}>
      {children}
    </p>
  );
}

function OnsiteSummary({ onsite }: { onsite: TeamNotesData["onsite"] }) {
  if (onsite.average === null) {
    return (
      <p className="mt-2 text-[17px]" style={{ color: G.secondary }}>
        {C.onsiteNone}
      </p>
    );
  }
  return (
    <div className="mt-2">
      <p className="text-[44px] leading-none" style={{ fontFamily: EL_FONT.mono, color: G.number }}>
        {onsite.average}%
      </p>
      <p className="mt-2 text-[16px]" style={{ color: G.secondary }}>
        {C.onsiteAverage(onsite.average, onsite.count)}
      </p>
    </div>
  );
}

const inputStyle = { background: G.inputFill, border: `1px solid ${G.inputBorder}`, color: G.text };
const buttonClass = "mt-3 flex min-h-[48px] w-full items-center justify-center px-4 text-[17px]";
const buttonStyle = { background: G.action, color: G.actionInk, fontWeight: 500 };

function OnsiteForm({ teamId, yourScore }: { teamId: string; yourScore: number | null }) {
  const current = stepForScore(yourScore);
  const currentLabel = QUICK_SCALE.find((s) => s.step === current)?.label ?? null;
  return (
    <div className="mt-5">
      <form action={setOnsiteScoreAction}>
        <input type="hidden" name="teamId" value={teamId} />
        <fieldset>
          <legend className="text-[17px] leading-[1.5]">{C.scaleQuestion}</legend>
          <div className="mt-3 grid gap-2">
            {QUICK_SCALE.map((s) => {
              const on = s.step === current;
              return (
                <button
                  key={s.step}
                  type="submit"
                  name="score"
                  value={s.score}
                  aria-pressed={on}
                  className="flex min-h-[52px] w-full items-center gap-3 px-4 text-left text-[17px]"
                  style={
                    on
                      ? { background: G.action, color: G.actionInk, fontWeight: 500 }
                      : { background: G.inputFill, border: `1px solid ${G.inputBorder}`, color: G.text }
                  }
                >
                  <span className="w-5 shrink-0 text-[15px]" style={{ fontFamily: EL_FONT.mono }}>
                    {s.step}
                  </span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </form>
      <Fine>
        {C.scaleYours(currentLabel)}
        {yourScore !== null ? ` (${yourScore}%)` : ""}. {C.onsiteSaveHint}
      </Fine>
      <details className="mt-3">
        <summary className="cursor-pointer text-[15px]" style={{ color: G.secondary }}>
          {C.scaleExact}
        </summary>
        <form action={setOnsiteScoreAction} className="mt-3">
          <input type="hidden" name="teamId" value={teamId} />
          <label htmlFor="onsite-score" className="block text-[16px] leading-[1.5]">
            {C.onsiteQuestion}
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              id="onsite-score"
              name="score"
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              required
              defaultValue={yourScore ?? undefined}
              className="min-h-[48px] w-28 px-3 text-[18px]"
              style={inputStyle}
            />
            <span className="text-[18px]">%</span>
          </div>
          <button type="submit" className={buttonClass} style={buttonStyle}>
            {C.onsiteSave}
          </button>
        </form>
      </details>
    </div>
  );
}

/** A memo has a dashed edge everywhere it shows; a team note a solid one. */
const kindEdge = (kind: TeamNote["kind"]) => (kind === "team" ? `2px solid ${G.action}` : `2px dashed ${G.outline}`);

function KindChoice({ kind, label, hint }: { kind: TeamNote["kind"]; label: string; hint: string }) {
  return (
    <label className="flex min-h-[56px] cursor-pointer items-start gap-3 px-3 py-3 has-[:checked]:bg-[rgba(243,239,230,0.14)]" style={{ border: kindEdge(kind) }}>
      <input type="radio" name="kind" value={kind} required className="mt-1 h-5 w-5 shrink-0" style={{ accentColor: G.action }} />
      <span>
        <span className="block text-[17px]" style={{ fontWeight: 500 }}>
          {label}
        </span>
        <span className="block text-[15px] leading-[1.45]" style={{ color: G.secondary }}>
          {hint}
        </span>
      </span>
    </label>
  );
}

function NoteForm({ teamId }: { teamId: string }) {
  return (
    <form action={addTeamNoteAction} className="group mt-4">
      <input type="hidden" name="teamId" value={teamId} />
      <fieldset>
        <legend className="text-[17px]">{C.kindQuestion}</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <KindChoice kind="memo" label={C.kindMemo} hint={C.kindMemoHint} />
          <KindChoice kind="team" label={C.kindTeam} hint={C.kindTeamHint} />
        </div>
      </fieldset>
      <p className="mt-3 px-4 py-3 text-[16px] leading-[1.55]" style={{ border: `1px solid ${G.action}`, color: G.text }} role="note">
        {C.minorsWarning}
      </p>
      <textarea
        name="body"
        required
        maxLength={NOTE_MAX}
        rows={4}
        placeholder={C.notePlaceholder}
        aria-label={C.notesHeading}
        className="mt-3 w-full px-3 py-2 text-[17px] leading-[1.5]"
        style={inputStyle}
      />
      {/* The button says where the note goes, from the choice above (CSS only, no script). */}
      <button type="submit" className={buttonClass} style={buttonStyle}>
        <span className="group-has-[input[value=memo]:checked]:hidden group-has-[input[value=team]:checked]:hidden">{C.pickKindFirst}</span>
        <span className="hidden group-has-[input[value=memo]:checked]:inline">{C.addMemo}</span>
        <span className="hidden group-has-[input[value=team]:checked]:inline">{C.addTeam}</span>
      </button>
      <Fine>{C.deleteHint}</Fine>
    </form>
  );
}

function NotesList({ notes, staff, teamId }: { notes: TeamNote[]; staff: boolean; teamId: string }) {
  if (!notes.length) {
    return (
      <p className="mt-4 text-[17px]" style={{ color: G.secondary }}>
        {staff ? C.noNotesStaff : C.noNotesTeam}
      </p>
    );
  }
  return (
    <ul className="mt-5 space-y-4">
      {notes.map((n) => (
        <li key={n.id} className="pl-4" style={staff ? { borderLeft: kindEdge(n.kind) } : { borderLeft: `2px solid ${G.rule}` }}>
          <p className="text-[14px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
            {staff && (
              <span className="mr-2 px-1.5 py-0.5" style={{ border: `1px ${n.kind === "team" ? "solid" : "dashed"} ${G.outline}`, color: G.text }}>
                {C.kindBadge(n.kind)}
              </span>
            )}
            {staff && n.authorName ? n.authorName : C.teamAuthor} · {TIME.format(new Date(n.createdAt))}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[17px] leading-[1.6]">{n.body}</p>
          {staff && n.mine && (
            <form action={deleteTeamNoteAction} className="mt-1">
              <input type="hidden" name="teamId" value={teamId} />
              <input type="hidden" name="noteId" value={n.id} />
              <input type="hidden" name="kind" value={n.kind} />
              <button type="submit" className="min-h-[40px] text-[15px] underline underline-offset-4" style={{ color: G.secondary }}>
                {C.deleteNote}
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
