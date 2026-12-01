"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

import { bookRound, cancelRound } from "@/app/shift/island/round-actions";
import { TOGETHER_COUNTS_MINUTES, type TogetherState } from "@/lib/shift-island/together";
import { roundView, type RoundCard, type RoundResult, type UpdateRoundState } from "@/lib/shift-island/updateRound";

import { COMMON } from "../copy";
import island from "../island.module.css";
import { IslandSheet } from "../IslandSheet";
import { SeedHostSlot } from "../seed/SeedHostSlot";
import { UPDATE_ROUND } from "./copy";
import styles from "./round.module.css";

interface TodaySheetProps {
  open: boolean;
  onClose: () => void;
  /** The update round as the page read it (shift_quest_update_round). */
  round: UpdateRoundState;
  /** Time together in Discord voice today (shift_quest_together): P'Seed says it first. Null: nothing to say. */
  together?: TogetherState | null;
  /** The campfire voice room in Discord (the page's campfire join link), or null. */
  campfireUrl: string | null;
  /** The viewer is staff: they see totals, booking is for students. */
  staff: boolean;
  /** The small second way: the daily note sheet, unchanged. */
  onNote: () => void;
  /** The actions: the server actions, unless a caller passes others (tests, a local preview). */
  book?: typeof bookRound;
  cancel?: typeof cancelRound;
}

/**
 * The island's "today" (/shift/island?do=today, and the next-step card's
 * line button): it leads with the peer update round. P'Seed invites the
 * student to tonight's round at the campfire, where each person tells their
 * peers 3 things out loud. One button books a seat; booked, it shows the
 * night's total (never who), the time, the Discord room and a cancel. From
 * the round time, tonight's result sits above tomorrow's booking, in neutral
 * words. The daily note stays as a small link under it.
 */
export function TodaySheet({
  open,
  onClose,
  round,
  together = null,
  campfireUrl,
  staff,
  onNote,
  book = bookRound,
  cancel = cancelRound,
}: TodaySheetProps) {
  // The latest answer from an action, until the page reads the round again.
  const [seen, setSeen] = useState(round);
  const [local, setLocal] = useState<UpdateRoundState | null>(null);
  if (seen !== round) {
    setSeen(round);
    setLocal(null);
  }
  const state = local ?? round;
  const view = roundView(state);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [doing, setDoing] = useState<"book" | "cancel" | null>(null);

  function act(kind: "book" | "cancel", day: string) {
    if (pending) return;
    setError(null);
    setDoing(kind);
    startTransition(async () => {
      const result = await (kind === "book" ? book : cancel)({ day });
      if (result.ok) {
        if (result.data.round) setLocal(result.data.round);
      } else {
        setError(result.error || COMMON.failed);
      }
      setDoing(null);
    });
  }

  return (
    <IslandSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={UPDATE_ROUND.title}
    >
      <div className={`${island.form} ${styles.round}`}>
        <Together together={together} />
        <Result result={view.result} campfireUrl={campfireUrl} />
        {view.card ? (
          <Card
            card={view.card}
            time={state.time}
            canBook={state.canBook}
            staff={staff}
            campfireUrl={campfireUrl}
            pending={pending}
            doing={doing}
            onBook={(day) => act("book", day)}
            onCancel={(day) => act("cancel", day)}
          />
        ) : null}
        {error ? (
          <p role="alert" className={island.hint}>
            {error}
          </p>
        ) : null}
        <p className={island.hint}>{UPDATE_ROUND.safety}</p>
        <button type="button" className={`${island.linkButton} ${styles.note}`} aria-haspopup="dialog" onClick={onNote}>
          {UPDATE_ROUND.orNote}
        </button>
      </div>
    </IslandSheet>
  );
}

/**
 * Time together in Discord voice today, the student's own team only, in whole
 * minutes: P'Seed notices it. Once the student's own time reaches 15 minutes,
 * it says the day counts (a build piece too). In voice now with nothing
 * counted yet: that the team is talking now. Never who.
 */
function Together({ together }: { together: TogetherState | null }) {
  if (!together) return null;
  if (together.teamMinutes > 0) {
    return (
      <SeedHostSlot mood="wow" speaker={UPDATE_ROUND.host}>
        {UPDATE_ROUND.together(together.teamMinutes)}
        {together.todayMinutes >= TOGETHER_COUNTS_MINUTES ? (
          <>
            <br />
            {UPDATE_ROUND.togetherCounted}
          </>
        ) : null}
      </SeedHostSlot>
    );
  }
  if (together.live) return <p className={styles.result}>{UPDATE_ROUND.togetherLive}</p>;
  return null;
}

/** Tonight's result once the round time has come: on now (join, or listen), joined, or over. */
function Result({ result, campfireUrl }: { result: RoundResult; campfireUrl: string | null }) {
  if (!result) return null;
  if (result === "live" || result === "listen") {
    return (
      <>
        <SeedHostSlot mood="talk" speaker={UPDATE_ROUND.host}>
          {result === "live" ? UPDATE_ROUND.live : UPDATE_ROUND.listen}
        </SeedHostSlot>
        <DiscordLink url={campfireUrl} primary={result === "live"} />
      </>
    );
  }
  return (
    <p role="status" className={styles.result}>
      {result === "joined" ? UPDATE_ROUND.joined : UPDATE_ROUND.over}
    </p>
  );
}

function DiscordLink({ url, primary }: { url: string | null; primary: boolean }) {
  if (!url) return null;
  return (
    <a
      className={primary ? `ei-button-dawn ${island.primary}` : `${island.quietButton} ${styles.discord}`}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {UPDATE_ROUND.discord}
    </a>
  );
}

interface CardProps {
  card: RoundCard;
  time: string;
  canBook: boolean;
  staff: boolean;
  campfireUrl: string | null;
  pending: boolean;
  doing: "book" | "cancel" | null;
  onBook: (day: string) => void;
  onCancel: (day: string) => void;
}

/** The open night: P'Seed's invitation and one button, or the seat with its total, time, room and cancel. */
function Card({ card, time, canBook, staff, campfireUrl, pending, doing, onBook, onCancel }: CardProps) {
  if (card.kind === "booked") {
    return (
      <>
        <SeedHostSlot mood="wink" speaker={UPDATE_ROUND.host}>
          {UPDATE_ROUND.bookedBubble(time, card.tonight)}
        </SeedHostSlot>
        <p role="status" className={styles.count}>
          {UPDATE_ROUND.count(card.count)}
        </p>
        <p className={island.hint}>{UPDATE_ROUND.when(time)}</p>
        <div className={styles.actions}>
          <DiscordLink url={campfireUrl} primary={false} />
          <button type="button" className={island.linkButton} disabled={pending} aria-busy={doing === "cancel"} onClick={() => onCancel(card.day)}>
            {doing === "cancel" ? UPDATE_ROUND.cancelling : UPDATE_ROUND.cancel}
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      <SeedHostSlot mood="idle" speaker={UPDATE_ROUND.host}>
        {UPDATE_ROUND.invite(time, card.tonight)}
      </SeedHostSlot>
      <ol className={styles.three} aria-label={UPDATE_ROUND.threeLabel}>
        {UPDATE_ROUND.three.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <p className={styles.count}>{UPDATE_ROUND.count(card.count)}</p>
      {canBook ? (
        <button
          type="button"
          className={`ei-button-dawn ${island.primary}`}
          disabled={pending}
          aria-busy={doing === "book"}
          onClick={() => onBook(card.day)}
        >
          {doing === "book" ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
          <span>{doing === "book" ? UPDATE_ROUND.booking : UPDATE_ROUND.book}</span>
        </button>
      ) : (
        <p className={island.hint}>{staff ? UPDATE_ROUND.staffNote : UPDATE_ROUND.consentNote}</p>
      )}
    </>
  );
}
