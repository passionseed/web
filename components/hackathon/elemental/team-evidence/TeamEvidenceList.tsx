import type { ReactNode } from "react";

import { ELEMENT_CHAPTERS } from "@/components/hackathon/elemental/media";
import { EL_FONT, EL_GROUND } from "@/components/hackathon/poster/elemental/brand";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import type { ElementKey } from "@/lib/elemental/core/elements";
import { NOTE_CHANGED, NOTE_TRIED, feedTimeLabel } from "@/lib/hackathon/elemental/owner-feed";
import { TESTER_ZONE, blockIsFilled, type EvidenceBlock, type TeamEvidence } from "@/lib/hackathon/elemental/team-evidence";
import { EVIDENCE_COPY as C } from "@/lib/hackathon/elemental/team-evidence-copy";

/**
 * Read-only team evidence, one row per team: the label, a meter of filled
 * columns and the last edit; tap to open the columns with their notes and
 * the /tester entries. Plain <details>, so it ships no JavaScript and works in
 * the org's no-login page and the mentors' page alike. Every string it shows
 * comes from TeamEvidence, which holds only what the redaction rule
 * (lib/hackathon/elemental/team-evidence.ts) lets through.
 */

const G = EL_GROUND;
const RULE = `1px solid ${G.rule}`;

/** The element's colour, as its chapter on the landing page. */
export function elementAccent(element: ElementKey): string {
  return ELEMENT_CHAPTERS.find((c) => c.key === element)?.color ?? G.action;
}

function Meter({ team, accent }: { team: TeamEvidence; accent: string }) {
  return (
    <span className="mt-2 flex gap-1" aria-hidden="true">
      {team.blocks.map((b) => (
        <span key={b.zone} className="h-1.5 flex-1" style={{ background: blockIsFilled(b, team.testerCount) ? accent : G.cell }} />
      ))}
    </span>
  );
}

function Testers({ team, accent }: { team: TeamEvidence; accent: string }) {
  if (team.testerCount === 0) return null;
  return (
    <div className="mt-3">
      <p className="text-[15px]" style={{ color: G.secondary }}>
        {C.testerCount(team.testerCount)}
      </p>
      {team.testers.length > 0 && (
        <ul className="mt-2 space-y-3">
          {team.testers.map((t, i) => (
            <li key={`${t.at}-${i}`} className="pl-3 text-[16px] leading-[1.55]" style={{ borderLeft: `2px solid ${accent}`, fontWeight: 300 }}>
              {t.tried && (
                <span className="block">
                  <span style={{ color: G.secondary }}>{NOTE_TRIED}: </span>
                  {t.tried}
                </span>
              )}
              {t.changed && (
                <span className="block">
                  <span style={{ color: G.secondary }}>{NOTE_CHANGED}: </span>
                  {t.changed}
                </span>
              )}
              <span className="mt-0.5 block text-[14px] tabular-nums" style={{ color: G.fine }}>
                {feedTimeLabel(t.at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Block({ block, team, accent }: { block: EvidenceBlock; team: TeamEvidence; accent: string }) {
  const title = BOARD_COPY.columns[block.zone]?.title ?? block.zone;
  const isTester = block.zone === TESTER_ZONE;
  const empty = !blockIsFilled(block, team.testerCount);
  return (
    <section className="py-4" style={{ borderTop: RULE }} data-block={block.zone}>
      <h3 className="text-[17px]" style={{ fontWeight: 500 }}>
        {title}
      </h3>
      {empty && (
        <p className="mt-1 text-[16px]" style={{ color: G.fine, fontWeight: 300 }}>
          {C.emptyBlock}
        </p>
      )}
      {!team.textShown && block.count > 0 && (
        <p className="mt-1 text-[16px] tabular-nums" style={{ color: G.secondary, fontWeight: 300 }}>
          {C.noteCount(block.count)}
          {block.updated !== null && ` · ${C.lastEdited(block.updated)}`}
        </p>
      )}
      {block.notes.length > 0 && (
        <ul className="mt-2 space-y-3">
          {block.notes.map((n, i) => (
            <li key={i} className="pl-3 text-[16px] leading-[1.55]" style={{ borderLeft: `2px solid ${accent}`, fontWeight: 300 }}>
              <span className="block whitespace-pre-line break-words">{n.text}</span>
              {n.updated !== null && (
                <span className="mt-0.5 block text-[14px] tabular-nums" style={{ color: G.fine }}>
                  {C.noteTime(n.updated)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {(block.more > 0 || block.held > 0) && (
        <p className="mt-2 text-[15px]" style={{ color: G.fine }}>
          {[block.more > 0 ? C.more(block.more) : null, block.held > 0 ? C.held(block.held) : null].filter(Boolean).join(" · ")}
        </p>
      )}
      {isTester && <Testers team={team} accent={accent} />}
    </section>
  );
}

function TeamRow({ team, accent }: { team: TeamEvidence; accent: string }) {
  return (
    <li style={{ borderBottom: RULE }} data-team={team.plot}>
      <details className="group">
        <summary className="flex min-h-[64px] cursor-pointer list-none items-start gap-3 py-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-[20px] leading-[1.35]" style={{ fontWeight: 400, fontStyle: team.named ? "normal" : "italic" }}>
              {team.label}
            </span>
            <span className="mt-0.5 block text-[15px] leading-[1.5] tabular-nums" style={{ color: G.secondary, fontWeight: 300 }}>
              <span style={{ fontFamily: EL_FONT.mono }}>{team.plot}</span> · {C.filled(team.filled, team.blocks.length)} · {C.lastEdited(team.lastEdited)}
            </span>
            <Meter team={team} accent={accent} />
          </span>
          <span className="mt-1 flex-none text-[18px] transition-transform group-open:rotate-180" style={{ color: G.secondary }} aria-hidden="true">
            ▾
          </span>
        </summary>
        <div className="pb-5">
          {team.blocks.map((b) => (
            <Block key={b.zone} block={b} team={team} accent={accent} />
          ))}
          {team.boardHref && (
            <a
              href={team.boardHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 flex min-h-[48px] items-center justify-center px-4 text-[17px]"
              style={{ border: `1px solid ${G.outline}`, color: G.text }}
            >
              {C.openBoard}
            </a>
          )}
        </div>
      </details>
    </li>
  );
}

/** One team's evidence blocks, open (no row to expand): the "กล่อง" view on a team's notes page. */
export function TeamEvidenceBlocks({ team, accent }: { team: TeamEvidence; accent: string }) {
  return (
    <div>
      {team.blocks.map((b) => (
        <Block key={b.zone} block={b} team={team} accent={accent} />
      ))}
    </div>
  );
}

export function TeamEvidenceList({ teams, accent }: { teams: readonly TeamEvidence[]; accent: string }) {
  if (teams.length === 0) {
    return (
      <p className="mt-3 text-[17px]" style={{ color: G.secondary, fontWeight: 300 }}>
        {C.noTeams}
      </p>
    );
  }
  return (
    <ul className="mt-4" style={{ borderTop: RULE }}>
      {teams.map((t) => (
        <TeamRow key={t.plot} team={t} accent={accent} />
      ))}
    </ul>
  );
}

/** A quiet line: a list that couldn't load or isn't set up yet, or a refusal on the mentors' page. */
export function TeamEvidenceNotice({ children, alert }: { children: string; alert?: boolean }) {
  return (
    <p
      className="mt-3 px-4 py-3 text-[17px]"
      style={{ border: `1px solid ${alert ? G.error : G.rule}`, color: G.text, fontWeight: 300 }}
      role={alert ? "alert" : undefined}
    >
      {children}
    </p>
  );
}

/** A loaded element's teams, or why they aren't shown. `above` renders over the list when it loaded (the mentors' element tabs). */
export function TeamEvidenceResult({
  result,
  element,
  above,
}: {
  result: { status: "ok"; teams: readonly TeamEvidence[] } | { status: "not_set_up" } | { status: "failed" };
  element: ElementKey;
  above?: ReactNode;
}) {
  if (result.status === "not_set_up") return <TeamEvidenceNotice>{C.notSetUp}</TeamEvidenceNotice>;
  if (result.status === "failed") return <TeamEvidenceNotice alert>{C.failed}</TeamEvidenceNotice>;
  return (
    <>
      {above}
      <TeamEvidenceList teams={result.teams} accent={elementAccent(element)} />
    </>
  );
}
