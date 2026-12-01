"use client";

import { PixelIcon } from "@/components/shift/poster/pixel/PixelRects";
import { talkScreen, type TalkState } from "@/lib/shift-island/talk";

import { TALK } from "../copy";
import { PALETTE, WEB_SPRITES } from "../sprites";
import world from "../world.module.css";
import styles from "./talk.module.css";
import { useNowSeconds } from "./useTalk";

/**
 * Top right of the HUD: "คุยกับพี่", a small wood plank with the speech
 * bubble over its label (the board button's set). A lamp dot while the
 * student's request waits for a mentor or a mentor has just gone (the room's
 * link is in the sheet). Shown only while the page has a talk state (the
 * switch is on, a student, the migration applied).
 */
export function TalkButton({ talk, onOpen }: { talk: TalkState; onOpen: () => void }) {
  const live = talk.latest?.status === "waiting" || talk.latest?.status === "answered";
  const now = useNowSeconds(live);
  const screen = talkScreen(talk, now);
  const lit = screen.kind === "waiting" || screen.kind === "answered";
  return (
    <button
      type="button"
      className={`${world.wood} ${world.press} ${styles.button}`}
      data-talk="true"
      data-state={lit ? screen.kind : undefined}
      aria-label={TALK.buttonLabel}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      <span className={styles.icon} aria-hidden="true">
        <PixelIcon grid={WEB_SPRITES.bubble} palette={PALETTE} scale={2} />
        {lit ? <span className={styles.dot} data-testid="talk-dot" /> : null}
      </span>
      <span aria-hidden="true">{TALK.button}</span>
    </button>
  );
}
