/**
 * Finds (and with --write, fixes) drift on every Elemental team board: layout
 * pieces deleted, missing, unlocked or moved, starter tags lost, copies of
 * starters or columns, notes without a section tag, and frames whose plot
 * label is wrong (slot 104 and 106 were both "water-10" before migration
 * 20261205160000). Uses the rule the save route applies (lib/elemental/board/layout.ts).
 *
 *   pnpm tsx scripts/elemental/board-layout-repair.ts          # dry run: counts only
 *   pnpm tsx scripts/elemental/board-layout-repair.ts --write  # fix, through whiteboard_merge_elements
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the
 * environment. Prints board ids and counts only: never note text or names.
 * Idempotent: a second --write finds nothing.
 */
import { createClient } from "@supabase/supabase-js";

import { FRAME_TAG, plotLabel } from "../../lib/elemental/board/contract";
import { type BoardEl, boardFixes, driftOf, isTeamFrame } from "../../lib/elemental/board/layout";

const write = process.argv.includes("--write");

/** The frame relabelled to its team's plot label, or null when it is right. */
export function relabel(frame: BoardEl, label: string): BoardEl | null {
  if (frame.customData?.[FRAME_TAG.label] === label && frame.name === label) return null;
  return { ...frame, name: label, customData: { ...frame.customData, [FRAME_TAG.label]: label } };
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: links, error: linkError } = await db.from("elemental_boards").select("board_id, team_id");
  if (linkError) throw linkError;
  const { data: teams, error: teamError } = await db.from("elemental_teams").select("id, element, slot");
  if (teamError) throw teamError;
  const teamById = new Map((teams ?? []).map((t) => [t.id as string, t as { element: string; slot: number }]));

  const totals: Record<string, number> = {};
  const boardsWith: Record<string, number> = {};
  let boards = 0;
  let fixed = 0;
  const rows = (links ?? []) as { board_id: string; team_id: string | null }[];
  for (let i = 0; i < rows.length; i += 20) {
    const batch = rows.slice(i, i + 20);
    const { data, error } = await db.from("whiteboards").select("id, elements").in("id", batch.map((b) => b.board_id));
    if (error) throw error;
    for (const board of data ?? []) {
      boards += 1;
      let elements = (board.elements ?? []) as BoardEl[];
      const link = batch.find((b) => b.board_id === board.id);
      const team = link?.team_id ? teamById.get(link.team_id) : undefined;
      const drift: Record<string, number> = {};
      const changes = new Map<string, BoardEl>();
      for (const frame of elements.filter((el) => isTeamFrame(el) && !el.isDeleted)) {
        const label = team ? relabel(frame, plotLabel(team.element, team.slot)) : null;
        if (label) {
          drift.labelWrong = 1;
          changes.set(label.id, label);
          elements = elements.map((el) => (el.id === label.id ? label : el));
        }
        for (const [k, v] of Object.entries(driftOf(elements, frame.id))) drift[k] = (drift[k] ?? 0) + v;
        const { fixes, tags } = boardFixes(elements, frame.id, { sections: true });
        if (tags.length) drift.notesUntagged = tags.length;
        for (const el of [...fixes, ...tags]) changes.set(el.id, el);
      }
      for (const [k, v] of Object.entries(drift)) {
        totals[k] = (totals[k] ?? 0) + v;
        boardsWith[k] = (boardsWith[k] ?? 0) + 1;
      }
      if (Object.keys(drift).length) console.log(`${board.id.slice(0, 8)} ${JSON.stringify(drift)}`);
      if (write && changes.size) {
        const now = Date.now();
        // Saved as the board's owner (staff), whom Postgres lets change anything on the canvas.
        const owner = elements.find((el) => isTeamFrame(el))?.customData?.owner;
        const p_elements = [...changes.values()].map((el) => ({
          ...el,
          customData: { ...el.customData, ...(typeof owner === "string" ? { updatedBy: owner } : {}) },
          version: (el.version ?? 0) + 1,
          versionNonce: Math.floor(Math.random() * 2 ** 31),
          updated: now,
        }));
        const { error: saveError } = await db.rpc("whiteboard_merge_elements", { p_board: board.id, p_elements });
        if (saveError) throw saveError;
        fixed += 1;
      }
    }
  }
  console.log(`\n${write ? "WRITE" : "DRY RUN"}: ${boards} boards scanned`);
  for (const k of Object.keys(totals).sort()) console.log(`  ${k}: ${totals[k]} on ${boardsWith[k]} boards`);
  if (write) console.log(`  boards written: ${fixed}`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : "failed");
    process.exit(1);
  });
}
