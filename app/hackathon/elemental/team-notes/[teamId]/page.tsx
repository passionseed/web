import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { StaffMenu } from "@/components/hackathon/elemental/staff/StaffMenu";
import { RubricSliders } from "@/components/hackathon/elemental/team-notes/RubricSliders";
import { TeamSwitcher } from "@/components/hackathon/elemental/team-notes/TeamSwitcher";
import { TeamEvidenceBlocks, elementAccent } from "@/components/hackathon/elemental/team-evidence/TeamEvidenceList";
import { MentorBoardView } from "@/components/hackathon/mentor/MentorBoardView";
import { EL_FONT, EL_GROUND as G } from "@/components/hackathon/poster/elemental/brand";
import { staffBoardFilesBase } from "@/lib/hackathon/elemental/mentor-board-view";
import { scoreOutOf90 } from "@/lib/hackathon/elemental/onsite-rubric";
import type { TeamEvidence } from "@/lib/hackathon/elemental/team-evidence";
import { NOTE_MAX, TEAM_NOTES_COPY as C, teamNotesHref } from "@/lib/hackathon/elemental/team-notes";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { loadBoardSnapshot, teamBoardId } from "@/lib/supabase/elemental-mentor-board";
import { loadOneTeamEvidence } from "@/lib/supabase/elemental-team-evidence";
import { switcherTeams } from "@/lib/hackathon/elemental/team-standings";
import {
  islandTeamFor,
  loadTeamNotes,
  markTeamNotesRead,
  resolveTeamNotesViewer,
  type TeamNote,
  type TeamNotesData,
} from "@/lib/supabase/elemental-team-notes";
import { loadTeamStandings } from "@/lib/supabase/elemental-team-standings";
import { createClient } from "@/utils/supabase/server";

import { addTeamNoteAction, deleteTeamNoteAction } from "./actions";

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
 * onsite estimate (three sliders on the final criteria, onsite-rubric.ts;
 * the average stays hidden until they score). Staff get a wide desk: the
 * team's board (or its evidence boxes, ?view=boxes) and the notes on the
 * left, the score and the note form on the right. Each note is a memo (staff only) or a team note. The team's
 * own paid students read team notes and the average, without staff names,
 * and never a memo (loadTeamNotes). Everyone else gets a 404.
 */
type BoardData = { view: "board" | "boxes"; evidence: TeamEvidence | null; accent: string; elements: Record<string, unknown>[] };

/** The team's board snapshot and evidence boxes, for staff. Empty on any failure: the page still shows notes and the score. */
async function loadBoardData(teamId: string, view: BoardData["view"]): Promise<BoardData> {
  try {
    const island = await islandTeamFor(teamId);
    if (!island) return { view, evidence: null, accent: G.outline, elements: [] };
    const [boardId, evidence] = await Promise.all([
      teamBoardId(ELEMENTAL_EVENT_EDITION, island.id),
      loadOneTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, teamId: island.id, audience: "mentor" }),
    ]);
    const elements = boardId && view === "board" ? await loadBoardSnapshot(boardId) : [];
    return { view, evidence: evidence.status === "ok" ? evidence.team : null, accent: elementAccent(island.element), elements };
  } catch (error) {
    console.error("[elemental team notes] board load failed", { code: (error as { code?: string } | null)?.code });
    return { view, evidence: null, accent: G.outline, elements: [] };
  }
}

export default async function TeamNotesPage({ params, searchParams }: { params: Promise<{ teamId: string }>; searchParams: Promise<{ view?: string | string[] }> }) {
  const { teamId } = await params;
  const rawView = (await searchParams).view;
  const view: BoardData["view"] = (Array.isArray(rawView) ? rawView[0] : rawView) === "boxes" ? "boxes" : "board";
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
  // Staff only: every team in standings order (the switcher) and this team's board.
  const [standings, board] = staff ? await Promise.all([loadTeamStandings().then((s) => s?.rows ?? null), loadBoardData(teamId, view)]) : [null, null];
  // A team member has now seen every team note shown here (newest first): the whiteboard dot clears.
  if (data && found.viewer.role === "team" && data.notes.length > 0) {
    await markTeamNotesRead(teamId, found.viewer.userId, data.notes[0].createdAt).catch((error: unknown) => {
      console.error("[elemental team notes] read mark failed", { code: (error as { code?: string } | null)?.code });
    });
  }

  if (staff && board) {
    return (
      <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
        <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-6 lg:px-8" lang="th">
          <StaffMenu className="mb-5" />
          {standings && (
            <TeamSwitcher teams={switcherTeams(standings)} current={teamId} boardHref={standings.find((s) => s.teamId === teamId)?.boardHref ?? null} />
          )}
          <p className="text-[15px]" style={{ fontFamily: EL_FONT.mono, color: G.fine }}>
            {board.evidence?.plot ?? "Elemental Hackathon"} · {C.staffKicker}
          </p>
          <h1 className="mt-1 text-[32px] leading-[1.2]" style={{ fontFamily: EL_FONT.display, fontWeight: 300 }}>
            {found.teamName}
          </h1>
          {data ? (
            <div className="mt-2 grid gap-x-10 lg:grid-cols-[minmax(0,1fr)_440px]">
              <div className="min-w-0">
                <BoardPanel teamId={teamId} board={board} />
                <Section title={C.notesHeading}>
                  <NotesList notes={data.notes} staff teamId={teamId} />
                </Section>
              </div>
              <div>
                <Section title={C.onsiteHeading}>
                  <OnsiteSummary onsite={data.onsite} blind={data.yourScore === null} />
                  <div className="mt-4">
                    <RubricSliders key={JSON.stringify(data.yourRubric)} teamId={teamId} initial={data.yourRubric} />
                  </div>
                </Section>
                <Section title={C.writeHeading}>
                  <NoteForm teamId={teamId} />
                </Section>
              </div>
            </div>
          ) : (
            <p className="mt-8 px-4 py-3 text-[17px]" style={{ border: `1px solid ${G.error}`, color: G.text }} role="alert">
              {C.unavailable}
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen" style={{ background: G.bg, color: G.text, fontFamily: EL_FONT.body }}>
      <div className="mx-auto max-w-[640px] px-5 pb-16 pt-8" lang="th">
        {/* Staff only: the team's own students read this page too. */}
        {staff && <StaffMenu className="mb-6" />}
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
              <OnsiteSummary onsite={data.onsite} blind={false} />
              <Fine>{C.onsiteDisclaimer}</Fine>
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

function OnsiteSummary({ onsite, blind }: { onsite: TeamNotesData["onsite"]; blind: boolean }) {
  if (blind || onsite.average === null) {
    return (
      <p className="mt-2 text-[17px] leading-[1.5]" style={{ color: G.secondary }}>
        {blind ? C.onsiteBlind(onsite.count) : C.onsiteNone}
      </p>
    );
  }
  return (
    <div className="mt-2">
      <p className="leading-none" style={{ fontFamily: EL_FONT.mono }}>
        <span className="text-[44px]" style={{ color: G.number }}>
          {scoreOutOf90(onsite.average)}
        </span>
        <span className="text-[16px]" style={{ color: G.fine }}>
          {" "}
          /90
        </span>
      </p>
      <p className="mt-2 text-[16px]" style={{ color: G.secondary }}>
        {C.onsiteAverage(onsite.count)}
      </p>
    </div>
  );
}

/** The team's board (view-only, desktop) or its evidence boxes, with the toggle. A phone always gets the boxes. */
function BoardPanel({ teamId, board }: { teamId: string; board: BoardData }) {
  const ev = board.evidence;
  const tab = (on: boolean, href: string, label: string) => (
    <Link
      href={href}
      scroll={false}
      aria-current={on ? "page" : undefined}
      className="inline-flex min-h-[40px] items-center px-3 text-[15px]"
      style={on ? { background: G.text, color: G.bg, fontWeight: 500 } : { border: `1px solid ${G.inputBorder}`, color: G.secondary }}
    >
      {label}
    </Link>
  );
  const boxes = ev ? <TeamEvidenceBlocks team={ev} accent={board.accent} /> : <Fine>{C.noBoard}</Fine>;
  return (
    <section className="mt-6 border-t pt-5" style={{ borderColor: G.rule }}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[20px]" style={{ fontWeight: 500 }}>
          {C.boardHeading}
        </h2>
        <nav className="flex" aria-label={C.boardHeading}>
          {tab(board.view === "board", teamNotesHref(teamId), C.viewBoard)}
          {tab(board.view === "boxes", `${teamNotesHref(teamId)}?view=boxes`, C.viewBoxes(ev?.filled ?? 0, ev?.blocks.length ?? 7))}
        </nav>
      </div>
      {board.view === "board" && board.elements.length > 0 ? (
        <>
          <MentorBoardView filesBase={staffBoardFilesBase(teamId)} elements={board.elements} compact />
          <div className="md:hidden">{boxes}</div>
        </>
      ) : (
        <div className="mt-2">{boxes}</div>
      )}
    </section>
  );
}

const inputStyle = { background: G.inputFill, border: `1px solid ${G.inputBorder}`, color: G.text };
const buttonClass = "mt-3 flex min-h-[48px] w-full items-center justify-center px-4 text-[17px]";
const buttonStyle = { background: G.action, color: G.actionInk, fontWeight: 500 };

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
