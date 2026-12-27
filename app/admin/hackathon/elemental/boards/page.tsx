import type { Metadata } from "next";
import Link from "next/link";

import { AutoRefresh } from "@/components/admin/hackathon/elemental/AutoRefresh";
import { BoardsSection } from "@/components/admin/hackathon/elemental/BoardsSection";
import { DashSection, QuietNotice } from "@/components/admin/hackathon/elemental/ProgressMeter";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { bangkokDay, bangkokTime } from "@/lib/elemental/core/time";
import { shortDate } from "@/lib/hackathon/elemental/bangkok-date";
import { resolvePublicEdition } from "@/lib/supabase/elemental";
import { loadBoardPreviewRow, loadElementalTeamBoards } from "@/lib/supabase/elemental-boards";

// Reads Supabase on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Elemental team boards" };

export default async function AdminHackathonElementalBoardsPage({
  searchParams,
}: {
  searchParams: Promise<{ edition?: string | string[]; board?: string | string[] }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const editionParam = Array.isArray(sp.edition) ? sp.edition[0] : sp.edition;
  const edition = resolvePublicEdition(editionParam);
  const now = new Date();
  // ?board=<whiteboard id>: one board read as a team's, to try the page before teams have boards.
  const boardParam = Array.isArray(sp.board) ? sp.board[0] : sp.board;
  const [result, preview] = await Promise.all([
    loadElementalTeamBoards(edition, now),
    boardParam ? loadBoardPreviewRow(boardParam, now).catch(() => null) : null,
  ]);

  const today = bangkokDay(now);
  const time = bangkokTime(now);

  return (
    <div className="min-w-0 space-y-4">
      <AutoRefresh />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight">
            {ELEMENTAL.series}: {ELEMENTAL.edition} team boards
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {edition} · refreshed {shortDate(today)} {time}, Bangkok
          </p>
        </div>
        <Link
          href="/admin/hackathon/elemental"
          className="inline-flex min-h-9 items-center rounded-md border border-border px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          ← Back to progress
        </Link>
      </div>

      {boardParam && (
        <div className="space-y-2">
          <QuietNotice>
            {preview
              ? "Preview: this one board read as if it were a team's, not a live team. Edit it and the row follows on the next refresh."
              : "Preview: that board has no team frame (or does not exist)."}
          </QuietNotice>
          {preview && <BoardsSection id="board-preview" title="Board preview" rows={[preview]} nowMs={now.getTime()} boardsMigrationPending={false} />}
        </div>
      )}

      {result.status === "failed" ? (
        <DashSection id="team-boards" title="Team boards">
          <QuietNotice>Team boards did not load. Refresh to try again.</QuietNotice>
        </DashSection>
      ) : result.status === "not_set_up" ? (
        <DashSection id="team-boards" title="Team boards">
          <QuietNotice>
            {result.reason === "board_team_id"
              ? "Per-team boards are not set up yet: waiting on the elemental_boards.team_id migration."
              : "Elemental teams are not set up in this database yet."}
          </QuietNotice>
        </DashSection>
      ) : (
        <BoardsSection
          rows={result.rows}
          nowMs={now.getTime()}
          boardsMigrationPending={result.boardsMigrationPending}
        />
      )}
    </div>
  );
}
