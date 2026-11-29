"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { placePiece, undoPiece } from "@/app/shift/island/build-actions";
import { BUILD_PIECES, BUILD_SPOTS, piecesLeft, placement, type BuildPieceKey, type BuildState, type Placement } from "@/lib/shift-island/builds";
import type { CloseupInput } from "@/lib/shift-island/tree-closeup";

import { COMMON } from "../copy";
import island from "../island.module.css";
import { IslandSheet } from "../IslandSheet";
import tree from "../tree/tree.module.css";
import { TreeCanvas } from "../tree/TreeCanvas";
import styles from "./build.module.css";
import { BUILD } from "./copy";
import { PieceIcon } from "./PieceIcon";

interface BuildSheetProps {
  open: boolean;
  onClose: () => void;
  /** The builds from the page (shift_quest_builds). A newer one (after a refresh) replaces the local copy. */
  builds: BuildState;
  /** The team's tree close-up, to show the pieces where they stand; null shows no picture. */
  closeup: CloseupInput | null;
}

/** A tile's state line: what a tap does (or would, with a piece waiting), or why it never could. */
function tileTag(p: Placement): string {
  if (p.ok) return p.upgrade ? BUILD.grow(p.level) : BUILD.fresh;
  if (p.reason === "piece_maxed") return BUILD.maxed;
  return BUILD.full;
}

/**
 * สร้างบนแปลง: the team's plot with what it has built, how many pieces wait
 * to be placed, and the catalog. One tap places a piece (a new one in the
 * next free spot, or the next level of one the plot has); the student's own
 * last piece today can be taken back. The database decides every tap; the
 * sheet only shows what it will do.
 */
export function BuildSheet({ open, onClose, builds: given, closeup }: BuildSheetProps) {
  const headingId = useId();
  const [builds, setBuilds] = useState(given);
  const [last, setLast] = useState(given);
  if (given !== last) {
    setLast(given);
    setBuilds(given);
  }
  const sending = useRef(false);
  const [pending, setPending] = useState<BuildPieceKey | "undo" | null>(null);

  const left = piecesLeft(builds);
  const name = (piece: BuildPieceKey) => BUILD.pieces[piece];

  async function run(what: BuildPieceKey | "undo") {
    if (sending.current) return;
    sending.current = true;
    setPending(what);
    try {
      const result = what === "undo" ? await undoPiece() : await placePiece(what);
      if (result.ok) {
        const next = result.data.builds;
        setBuilds(next);
        if (what === "undo") toast.success(BUILD.undone);
        else {
          const level = next.pieces.find((p) => p.piece === what)?.level ?? 1;
          toast.success(level > 1 ? BUILD.grown(name(what), level) : BUILD.placed(name(what)));
        }
      } else {
        toast.error(result.error || COMMON.failed);
      }
    } catch {
      toast.error(COMMON.failed);
    } finally {
      sending.current = false;
      setPending(null);
    }
  }

  return (
    <IslandSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={BUILD.title}
      description={builds.open ? BUILD.left(left) : BUILD.closed}
    >
      <div className={tree.stack}>
        {closeup ? (
          <figure className={tree.closeup}>
            <div className={tree.closeupFrame}>
              <TreeCanvas input={closeup} scale={2} pieces={builds.pieces} label={BUILD.preview} />
            </div>
            <figcaption className={tree.caption}>
              <p>{BUILD.spots(builds.pieces.length, BUILD_SPOTS)}</p>
            </figcaption>
          </figure>
        ) : null}

        <div className={tree.card}>
          <p className={styles.count} role="status">
            {builds.open ? BUILD.left(left) : BUILD.closed}
          </p>
          <p className={tree.hint}>{BUILD.earn}</p>
          {builds.open && left === 0 ? <p className={tree.line}>{BUILD.none}</p> : null}
          <p className={tree.hint}>{BUILD.team}</p>
        </div>

        <section aria-labelledby={headingId} className={tree.stack}>
          <div>
            <h3 id={headingId} className={tree.heading}>
              {BUILD.pick}
            </h3>
            <p className={tree.hint}>{BUILD.pickHint}</p>
          </div>
          <ul className={`${tree.tiles} ${styles.tiles}`}>
            {BUILD_PIECES.map(({ key, max }) => {
              const own = builds.pieces.find((p) => p.piece === key);
              const level = own?.level ?? 0;
              const p = placement(builds, key);
              // What a tap would do with a piece waiting: the tag reads the same whether or not one waits now.
              const would = placement({ ...builds, open: true, earned: builds.placed + 1 }, key);
              const busy = pending === key;
              return (
                <li key={key}>
                  <button
                    type="button"
                    className={tree.tile}
                    aria-busy={busy || undefined}
                    disabled={!p.ok || pending != null}
                    onClick={() => run(key)}
                  >
                    <PieceIcon piece={key} level={would.ok ? would.level : Math.max(level, 1)} />
                    <span className={tree.tileName}>{name(key)}</span>
                    {level > 0 ? <span className={tree.tileSlot}>{BUILD.level(level, max)}</span> : null}
                    <span className={tree.tileTag} data-tone={busy ? "busy" : undefined}>
                      {busy ? BUILD.saving : tileTag(would)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {builds.undo ? (
          <div>
            <button type="button" className={island.quietButton} disabled={pending != null} onClick={() => run("undo")}>
              {BUILD.undo(name(builds.undo.piece))}
            </button>
            <p className={tree.hint}>{BUILD.undoHint}</p>
          </div>
        ) : null}
      </div>
    </IslandSheet>
  );
}
