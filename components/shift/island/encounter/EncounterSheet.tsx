"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { openEncounter as openEncounterAction } from "@/app/shift/island/encounter-actions";
import { pickGift as pickGiftAction } from "@/app/shift/island/tree-actions";
import { PixelIcon } from "@/components/shift/poster/pixel/PixelRects";
import { RARITY_COLORS, type EncounterChest, type EncounterState, type Rarity } from "@/lib/shift-island/encounter";
import { arrivalClip, itemIcon, revealClip } from "@/lib/shift-island/encounter-art";
import { SHOWS_FROM } from "@/lib/shift-island/tree-closeup";
import { resolveStyle, treeItem } from "@/lib/shift-island/tree-style";
import type { MyTree } from "@/lib/supabase/shift-quests/types";

import { COMMON, ENCOUNTER, TREE } from "../copy";
import island from "../island.module.css";
import { IslandSheet } from "../IslandSheet";
import { SeedHost } from "../seed/SeedHost";
import { ownCloseup, wearing } from "../tree/model";
import { TreeCanvas } from "../tree/TreeCanvas";
import { refreshIsland } from "../useIslandRefresh";
import { useReducedMotion } from "../useReducedMotion";
import styles from "./encounter.module.css";
import { RevealCanvas } from "./RevealCanvas";

export interface EncounterSheetProps {
  open: boolean;
  onClose: () => void;
  /** shift_quest_encounters from the page. */
  state: EncounterState;
  /** The team's tree (schema 13), for the look landing on it; null draws no tree. */
  tree: MyTree | null;
  /** ดูต้นไม้ของทีม: close and open the tree up close. */
  onTree?: () => void;
  /** The open and the pick: the server actions, unless a preview passes others. */
  openEncounter?: typeof openEncounterAction;
  pickGift?: typeof pickGiftAction;
}

type Phase =
  | { at: "ready" }
  | { at: "opening" }
  | { at: "reveal"; chest: EncounterChest }
  | { at: "landed"; chest: EncounterChest }
  | { at: "note"; text: string };

/** A look's name with its part of the tree (สีใบ หยก). */
function lookName(itemId: string): string {
  const item = treeItem(itemId);
  return item ? `${TREE.slots[item.slot]} ${item.name}` : itemId;
}

/** The look as a pixel icon (the reveal's own drawing), for the flight into the tree. */
function LookIcon({ itemId, scale }: { itemId: string; scale: number }) {
  const art = useMemo(() => {
    const icon = itemIcon(itemId);
    if (!icon) return null;
    const keys = new Map<string, string>();
    const grid = icon.map((row) =>
      row
        .map((hex) => {
          if (!hex) return ".";
          if (!keys.has(hex)) keys.set(hex, String.fromCharCode(65 + keys.size));
          return keys.get(hex)!;
        })
        .join(""),
    );
    return { grid, palette: Object.fromEntries([...keys].map(([hex, k]) => [k, hex])) };
  }, [itemId]);
  return art ? <PixelIcon grid={art.grid} palette={art.palette} scale={scale} /> : null;
}

/**
 * P'Seed's chest on the island (20261130160000): the team's chests first (a
 * teammate opened them in Discord; the look waits), then the viewer's own
 * waiting encounters (opened here, rolled in the database). The same reveal
 * as Discord plays on a canvas (the chest shakes, bursts, the look rises in
 * the rarity's beams), then the look flies into the team's tree, the tree
 * wears it at once (the existing pick), and P'Seed cheers in a bubble. The
 * odds are always on screen. Under reduced motion every step is instant.
 */
export function EncounterSheet({
  open,
  onClose,
  state,
  tree,
  onTree,
  openEncounter = openEncounterAction,
  pickGift = pickGiftAction,
}: EncounterSheetProps) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>({ at: "ready" });
  // Chests used and own encounters opened here, until the page reads the database again.
  const [used, setUsed] = useState<ReadonlySet<string>>(new Set());
  const [mineLeft, setMineLeft] = useState(state.mine);
  const [lastMine, setLastMine] = useState(state.mine);
  if (state.mine !== lastMine) {
    setLastMine(state.mine);
    setMineLeft(state.mine);
  }
  const busy = useRef(false);

  const chests = state.chests.filter((c) => !used.has(c.gift));
  const next = chests[0] ?? null;
  const canOpenMine = mineLeft > 0 && !state.kept;
  const waiting = chests.length + (canOpenMine ? mineLeft : 0);
  const arrival = useMemo(() => arrivalClip(), []);

  function close() {
    onClose();
    // Back to the start for the next time it opens.
    window.setTimeout(() => setPhase({ at: "ready" }), 300);
  }

  /** Puts the look on the tree (the existing pick); the reveal never waits for it. */
  function wear(chest: EncounterChest) {
    void pickGift(chest.gift, chest.item)
      .then((result) => {
        if (result.ok) {
          refreshIsland();
        } else if (result.code !== "gift_gone") toast.error(result.error || COMMON.failed);
      })
      .catch(() => toast.error(COMMON.failed));
  }

  async function start() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (next) {
        setUsed((s) => new Set(s).add(next.gift));
        setPhase({ at: "reveal", chest: next });
        wear(next);
        return;
      }
      setPhase({ at: "opening" });
      const result = await openEncounter();
      if (!result.ok) {
        toast.error(result.error || COMMON.failed);
        setPhase({ at: "ready" });
        return;
      }
      const r = result.data;
      setMineLeft(r.left);
      if (r.state === "opened") {
        const chest = { gift: r.gift.id, item: r.item, rarity: r.rarity };
        setUsed((s) => new Set(s).add(chest.gift));
        setPhase({ at: "reveal", chest });
        wear(chest);
      } else {
        setPhase({ at: "note", text: r.state === "kept" ? ENCOUNTER.kept : r.state === "noplot" ? ENCOUNTER.noPlot : ENCOUNTER.none });
      }
    } catch {
      toast.error(COMMON.failed);
      setPhase({ at: "ready" });
    } finally {
      busy.current = false;
    }
  }

  const footer = <p className={styles.odds}>{ENCOUNTER.odds(state.odds)}</p>;

  return (
    <IslandSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={ENCOUNTER.title}
      description={phase.at === "ready" ? (next ? ENCOUNTER.leadTeam : ENCOUNTER.lead) : undefined}
      footer={footer}
    >
      <div className={styles.stack}>
        {phase.at === "ready" || phase.at === "opening" ? (
          <>
            <div className={styles.stage}>
              <RevealCanvas clip={arrival} still={reduced} playing={open} label={ENCOUNTER.arrivalAlt} />
            </div>
            {waiting > 0 ? (
              <button type="button" className={`ei-button-dawn ${island.primary}`} disabled={phase.at === "opening"} aria-busy={phase.at === "opening" || undefined} onClick={() => void start()}>
                {phase.at === "opening" ? COMMON.saving : next ? ENCOUNTER.reveal : ENCOUNTER.open}
              </button>
            ) : (
              <p className={styles.note}>{state.kept ? ENCOUNTER.kept : ENCOUNTER.none}</p>
            )}
          </>
        ) : null}

        {phase.at === "reveal" || phase.at === "landed" ? (
          <Reveal
            chest={phase.chest}
            landed={phase.at === "landed"}
            reduced={reduced}
            before={tree}
            onRevealed={() => setPhase((p) => (p.at === "reveal" ? { at: "landed", chest: p.chest } : p))}
          />
        ) : null}

        {phase.at === "note" ? <p className={styles.note}>{phase.text}</p> : null}

        {phase.at === "landed" || phase.at === "note" ? (
          <div className={styles.actions}>
            {phase.at === "landed" && waiting > 0 ? (
              <button type="button" className={`ei-button-dawn ${island.primary}`} onClick={() => void start()}>
                {ENCOUNTER.more}
              </button>
            ) : null}
            {onTree && tree ? (
              <button type="button" className={island.quietButton} onClick={onTree}>
                {ENCOUNTER.toTree}
              </button>
            ) : null}
            <button type="button" className={island.quietButton} onClick={close}>
              {ENCOUNTER.done}
            </button>
          </div>
        ) : null}
      </div>
    </IslandSheet>
  );
}

interface RevealProps {
  chest: EncounterChest;
  landed: boolean;
  reduced: boolean;
  /** The tree before the look, to land on. */
  before: MyTree | null;
  onRevealed: () => void;
}

/** The canvas reveal, then the look's flight into the tree and P'Seed's cheer. */
function Reveal({ chest, landed, reduced, before, onRevealed }: RevealProps) {
  const clip = useMemo(() => revealClip(chest.rarity, chest.item), [chest.rarity, chest.item]);
  const name = lookName(chest.item);
  const rarity = ENCOUNTER.rarity[chest.rarity];
  // The team's own tree at its own stage wearing the look (only a mentor grows the tree); a look that does not show
  // yet at that stage (blooms before stage 7) lands on the gift tiles' preview instead.
  const slot = treeItem(chest.item)?.slot;
  const after =
    before && slot && before.stage >= SHOWS_FROM[slot]
      ? { ...ownCloseup(before), style: { ...resolveStyle(before.equipped), [slot]: chest.item } }
      : before
        ? wearing(before, chest.item)
        : null;
  const tone = RARITY_COLORS[chest.rarity as Rarity];
  return (
    <div className={styles.reveal} data-rarity={chest.rarity} data-landed={landed || undefined}>
      {!landed ? (
        <div className={styles.stage}>
          <RevealCanvas key={`${chest.gift}`} clip={clip} still={reduced} onDone={onRevealed} label={ENCOUNTER.revealAlt(name, rarity)} />
        </div>
      ) : (
        <>
          <div className={styles.landing} style={{ ["--rarity" as string]: tone.ray, ["--rarity-core" as string]: tone.core }}>
            <span className={styles.rarityTag}>{rarity}</span>
            <div className={styles.treeFrame}>
              {/* The tree before the look, then wearing it once the look lands (at once under reduced motion). */}
              {before ? (
                <>
                  <TreeCanvas input={ownCloseup(before)} scale={2} view="tree" className={styles.treeBefore} />
                  {after ? <TreeCanvas input={after} scale={2} view="tree" className={styles.treeAfter} label={name} /> : null}
                </>
              ) : null}
              <span className={styles.flyer} aria-hidden="true">
                <LookIcon itemId={chest.item} scale={3} />
              </span>
            </div>
          </div>
          <div className={styles.cheer}>
            <SeedHost mood="happy" size={64}>
              {ENCOUNTER.got(name)}
            </SeedHost>
          </div>
        </>
      )}
    </div>
  );
}
