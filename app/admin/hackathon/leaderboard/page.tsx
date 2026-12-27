import type { Metadata } from "next";
import Link from "next/link";

import { BoardHideButton } from "@/components/hackathon/elemental/leaderboard/BoardHideButton";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { requireAdmin } from "@/lib/admin/requireAdmin";
import { rankBoard, type BoardEntry } from "@/lib/hackathon/elemental/team-style-board";
import { loadBoardEntries } from "@/lib/supabase/hackathon-leaderboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Elemental team board" };

/**
 * Staff view of the public team board (/hackathon/elemental/leaderboard):
 * every named team, and hidden ones, in board order (ranked by approved
 * Instagram Story proof, Big 2026-12-02). Paid and devices are the old
 * share-link numbers, for staff only: the public board no longer shows or
 * ranks by them. With a Hide / Show
 * button for a name that slipped past the word check. Needs the
 * 20261128120000 migration for hiding to work.
 */
export default async function AdminLeaderboardPage() {
  await requireAdmin();
  let entries: BoardEntry[] | null = null;
  try {
    entries = await loadBoardEntries(ELEMENTAL.slug);
  } catch (error) {
    console.error("[admin/hackathon/leaderboard] failed to load", error);
  }
  if (!entries) return <p className="text-sm text-muted-foreground">The board failed to load. Try again in a minute.</p>;

  const board = rankBoard(entries);
  const order = new Map(board.map((e, i) => [e.key, i]));
  const ranks = new Map(board.map((e) => [e.key, e.rank]));
  const at = (e: BoardEntry) => order.get(e.key) ?? Number.MAX_SAFE_INTEGER;
  const rows = entries.filter((e) => e.name || e.hidden).sort((a, b) => at(a) - at(b));

  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h2 className="text-lg font-medium tracking-tight">Team board</h2>
        <p className="text-sm text-muted-foreground">
          {rows.length} named teams, {board.filter((e) => e.rank !== null).length} ranked by an approved IG Story.{" "}
          <Link href="/hackathon/elemental/leaderboard" className="underline underline-offset-2">
            Open the public board
          </Link>
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-2 pr-3 font-normal">Rank</th>
              <th className="py-2 pr-3 font-normal">Team</th>
              <th className="py-2 pr-3 font-normal">Schools</th>
              <th className="py-2 pr-3 font-normal">Story</th>
              <th className="py-2 pr-3 text-right font-normal">Paid</th>
              <th className="py-2 pr-3 text-right font-normal">Devices</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.key} className="border-t">
                <td className="py-2 pr-3 tabular-nums">{e.hidden ? "hidden" : (ranks.get(e.key) ?? "–")}</td>
                <td className="py-2 pr-3">
                  {e.name ?? <span className="text-muted-foreground">(no board name yet, not listed)</span>}
                  {e.solo && <span className="ml-2 text-xs text-muted-foreground">solo</span>}
                </td>
                <td className="py-2 pr-3 text-muted-foreground">{e.schools.join(", ")}</td>
                <td className="py-2 pr-3">{e.storyProofAt ? "approved" : ""}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{e.paid}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{e.devices}</td>
                <td className="py-2 text-right">
                  <BoardHideButton kind={e.solo ? "solo" : "team"} id={e.id} hidden={e.hidden} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
