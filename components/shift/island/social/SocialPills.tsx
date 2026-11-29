"use client";

import { useEffect, useState } from "react";

import type { SocialState } from "@/lib/shift-island/social";

import world from "../world.module.css";
import { SOCIAL } from "./copy";
import styles from "./social.module.css";
import type { DailyDm } from "./useDailyDm";

/** The daily DM's link carries ?src=reminder (bot/src/quests/weblink.ts TODAY_QUERY). */
export function cameFromDailyDm(search: string): boolean {
  return new URLSearchParams(search).get("src") === "reminder";
}

/**
 * Under the HUD chip, in the coin pill's column: people on the island, up
 * front (20261130120000_shift_quest_social). "เพื่อนรอ N งาน" opens the peer
 * check (anonymous, cross-team, 10 a day: the database's rules); "เพื่อนเช็ก
 * งานคุณแล้ว" (a check landed today) opens the board, where the quest's tile
 * counts them; and after arriving from the daily DM, a one-tap way to turn it
 * off. Nothing shows when there is nothing to say.
 */
export function SocialPills({
  social,
  daily,
  onPeer,
  onBoard,
}: {
  social: SocialState | null | undefined;
  daily: DailyDm;
  /** Opens the peer check; absent on a database without it. */
  onPeer?: () => void;
  onBoard?: () => void;
}) {
  const [fromDm, setFromDm] = useState(false);
  useEffect(() => {
    setFromDm(cameFromDailyDm(window.location.search));
  }, []);

  const peers = social && onPeer ? social.peerWaiting : 0;
  const checked = social && onBoard ? social.checkedToday : 0;
  const offer = fromDm && daily.shown && daily.on;
  if (!peers && !checked && !offer) return null;

  return (
    <div className={styles.pills}>
      {peers > 0 ? (
        <button type="button" className={styles.pill} aria-haspopup="dialog" aria-label={SOCIAL.peerWaitingLabel(peers)} onClick={onPeer}>
          <span className={`${styles.face} ${world.glass}`} aria-hidden="true">
            {SOCIAL.peerWaiting(peers)}
          </span>
        </button>
      ) : null}
      {checked > 0 ? (
        <button type="button" className={styles.pill} aria-haspopup="dialog" aria-label={SOCIAL.checkedTodayLabel(checked)} onClick={onBoard}>
          <span className={`${styles.face} ${world.glass}`} aria-hidden="true">
            {SOCIAL.checkedToday}
          </span>
        </button>
      ) : null}
      {offer ? (
        <span className={`${styles.face} ${styles.dm} ${world.glass}`}>
          <span>{SOCIAL.fromDm}</span>
          <button
            type="button"
            className={styles.off}
            aria-label={SOCIAL.fromDmOffLabel}
            disabled={daily.pending}
            onClick={() => daily.set(false)}
          >
            {SOCIAL.fromDmOff}
          </button>
        </span>
      ) : null}
    </div>
  );
}
