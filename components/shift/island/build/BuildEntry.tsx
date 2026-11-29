"use client";

import { useState } from "react";

import { piecesLeft, type BuildState } from "@/lib/shift-island/builds";
import type { MyTree } from "@/lib/supabase/shift-quests/types";

import island from "../island.module.css";
import { ownCloseup } from "../tree/model";
import styles from "./build.module.css";
import { BuildSheet } from "./BuildSheet";
import { BUILD } from "./copy";

/**
 * The way in to building, from the team's own plot (the tree close-up): one
 * button with the pieces waiting, and the build sheet it opens over the
 * close-up. Nothing for a viewer without a plot (a hackathon player).
 */
export function BuildEntry({ builds, tree }: { builds: BuildState | null | undefined; tree: MyTree | null }) {
  const [open, setOpen] = useState(false);
  if (!builds?.project) return null;
  const left = builds.open ? piecesLeft(builds) : 0;
  return (
    <>
      <button type="button" className={`ei-button-dawn ${island.primary} ${styles.entry}`} onClick={() => setOpen(true)}>
        <span>{BUILD.open}</span>
        {left > 0 ? <span className={styles.badge}>{BUILD.badge(left)}</span> : null}
      </button>
      <BuildSheet open={open} onClose={() => setOpen(false)} builds={builds} closeup={tree ? ownCloseup(tree) : null} />
    </>
  );
}
