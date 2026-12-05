"use client";

import { useId, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { askToTalk, readTalk } from "@/app/shift/island/talk-actions";
import { TALK_KINDS, TALK_LINE_MAX, talkScreen, type TalkKind, type TalkLatest, type TalkState } from "@/lib/shift-island/talk";

import { COMMON, TALK } from "../copy";
import { useDraft } from "../drafts";
import { Field } from "../Field";
import island from "../island.module.css";
import styles from "./talk.module.css";
import { useNowSeconds, useTalkPoll } from "./useTalk";

interface TalkPanelProps {
  /** The talk state the island holds (the page's read or a newer answer). */
  talk: TalkState;
  /** A newer state from an ask or a re-read, lifted to the island (the HUD button's dot reads it too). */
  onTalk: (next: TalkState | null) => void;
  /** The quest the request is about (the caller's own instance), or null. */
  instanceId: string | null;
  /** The usual help form, shown outside the hours under when พี่ is around. */
  fallback: ReactNode;
  /** The actions: the server actions, unless a caller passes others (tests, a local preview). */
  ask?: typeof askToTalk;
  read?: typeof readTalk;
}

/**
 * The stuck sheet's talk mode ("คุยกับพี่"): pick อัปเดตความคืบหน้า or
 * ติด อยากคุย, add a line if you like, and a mentor is pinged. Then it waits
 * (asking again every 20 seconds while open), shows the Discord room's link
 * once a mentor goes, or a neutral note when nobody could come within the
 * wait (the request stays in the mentors' queue). Outside the hours it says
 * when พี่ is around and shows the usual help form. Group voice only.
 */
export function TalkPanel({ talk, onTalk, instanceId, fallback, ask = askToTalk, read = readTalk }: TalkPanelProps) {
  useTalkPoll(talk, true, read, onTalk);
  const now = useNowSeconds(talk.latest != null);
  const screen = talkScreen(talk, now);
  // A fresh ask under a past answer or the missed note (inside the hours).
  const [again, setAgain] = useState(false);
  if (screen.kind === "waiting" && again) setAgain(false);

  const form = (
    <TalkForm
      instanceId={instanceId}
      ask={ask}
      onSent={(next) => {
        setAgain(false);
        onTalk(next);
      }}
    />
  );

  switch (screen.kind) {
    case "waiting":
      return (
        <div className={`${island.form} ${styles.panel}`}>
          <Status latest={screen.latest}>{TALK.waiting}</Status>
          <p className={island.hint}>{TALK.waitingHint(talk.waitMinutes)}</p>
        </div>
      );
    case "answered":
      return (
        <div className={`${island.form} ${styles.panel}`}>
          <Status latest={screen.latest}>{TALK.answered}</Status>
          {screen.latest.joinUrl ? (
            <a className={`ei-button-dawn ${island.primary}`} href={screen.latest.joinUrl} target="_blank" rel="noopener noreferrer">
              {TALK.join}
            </a>
          ) : (
            <p className={island.hint}>{TALK.joinInHelp}</p>
          )}
          <Again show={screen.again} open={again} onOpen={() => setAgain(true)} form={form} />
        </div>
      );
    case "missed":
      return (
        <div className={`${island.form} ${styles.panel}`}>
          <Status latest={screen.latest}>{TALK.missed}</Status>
          {screen.again ? null : <p className={island.hint}>{hours(talk)}</p>}
          <Again show={screen.again} open={again} onOpen={() => setAgain(true)} form={form} />
        </div>
      );
    case "ask":
      return <div className={`${island.form} ${styles.panel}`}>{form}</div>;
    case "closed":
      return (
        <div className={`${island.form} ${styles.panel}`}>
          <p role="status" className={styles.status}>
            {hours(talk)}
          </p>
          <p className={styles.leave}>{TALK.leave}</p>
          {fallback}
        </div>
      );
    default: {
      const unhandled: never = screen;
      return unhandled;
    }
  }
}

/** When พี่ is around: later today, or (after the hours) the next time. */
function hours(talk: TalkState): string {
  return talk.laterToday ? TALK.later(talk.from, talk.to) : TALK.after(talk.from, talk.to);
}

/** The request's state as a quiet stamped line: what was asked, then where it stands. */
function Status({ latest, children }: { latest: TalkLatest; children: ReactNode }) {
  return (
    <div role="status" className={styles.status} data-status={latest.status}>
      <span className={styles.kind}>{TALK.kinds[latest.kind]}</span>
      <span>{children}</span>
    </div>
  );
}

/** ขอคุยอีกเรื่อง: a text button that opens a fresh ask, inside the hours only. */
function Again({ show, open, onOpen, form }: { show: boolean; open: boolean; onOpen: () => void; form: ReactNode }) {
  if (!show) return null;
  if (open) return <>{form}</>;
  return (
    <button type="button" className={island.linkButton} onClick={onOpen}>
      {TALK.again}
    </button>
  );
}

function TalkForm({
  instanceId,
  ask,
  onSent,
}: {
  instanceId: string | null;
  ask: typeof askToTalk;
  onSent: (next: TalkState | null) => void;
}) {
  const lineId = useId();
  const choiceName = useId();
  const [kind, setKind] = useState<TalkKind>("progress");
  const [line, setLine, clearLine] = useDraft(`talk:${instanceId ?? "general"}`, "");
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const text = line.trim();
    startTransition(async () => {
      const result = await ask({ kind, line: text || null, instanceId });
      if (result.ok) {
        toast.success(TALK.sent);
        clearLine();
        onSent(result.data.talk);
      } else {
        toast.error(result.error || COMMON.failed);
      }
    });
  }

  return (
    <form className={island.form} onSubmit={onSubmit} noValidate>
      <fieldset className={island.choices}>
        <legend className={island.label}>{TALK.choice}</legend>
        {TALK_KINDS.map((value) => (
          <label key={value} className={`${island.choice} ${styles.choice}`} data-checked={kind === value ? "true" : undefined}>
            <input
              type="radio"
              name={choiceName}
              value={value}
              checked={kind === value}
              onChange={() => setKind(value)}
              className={island.choiceInput}
            />
            <span className={styles.choiceText}>
              <span>{TALK.kinds[value]}</span>
              <span className={styles.choiceHint}>{TALK.kindHints[value]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Field id={lineId} label={TALK.line} value={line} max={TALK_LINE_MAX} rows={2} onChange={setLine} />
      <p className={island.hint}>{TALK.fine}</p>
      <button type="submit" className={`ei-button-dawn ${island.primary}`} disabled={pending} aria-busy={pending}>
        {pending ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
        <span>{pending ? COMMON.sending : TALK.send}</span>
      </button>
    </form>
  );
}
