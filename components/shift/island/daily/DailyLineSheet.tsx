"use client";

import { useId, useState, useTransition, type ComponentProps, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

import { writeDailyLine, type DailyLineResult } from "@/app/shift/island/daily-actions";
import { openOptions } from "@/lib/shift-island/tree-style";
import { TEXT_LIMITS, type MyTree } from "@/lib/supabase/shift-quests/types";

import { COMMON, DETAIL, REFLECT, TREE } from "../copy";
import { Field } from "../Field";
import island from "../island.module.css";
import { IslandSheet } from "../IslandSheet";
import { GiftPicker } from "../tree/GiftPicker";
import tree from "../tree/tree.module.css";
import { DAILY_CHIPS, DAILY_LINE, type DailyChip } from "./copy";
import { dailyLine } from "./dailyLine";

interface DailyLineSheetProps {
  open: boolean;
  onClose: () => void;
  /** The student's own quest instance the line is filed under (the day's quest), or null. */
  instanceId: string | null;
  /** Today's line is already in (the page says so): the sheet says more are welcome. */
  lineToday: boolean;
  /** The save itself: the server action, unless a caller passes another (tests, a local preview). */
  save?: typeof writeDailyLine;
  /** The gift's pick action (GiftPicker's default when left out). */
  pickGift?: ComponentProps<typeof GiftPicker>["pickGift"];
}

/** The day's gift as something to draw, or null (none, no tree with it, or nothing left to offer). */
function offerOf(result: DailyLineResult | null): { gift: { id: string; options: string[] }; tree: MyTree } | null {
  if (!result?.gift || !result.tree || openOptions(result.tree.owned, result.gift.options).length === 0) return null;
  return { gift: result.gift, tree: result.tree };
}

/**
 * Today's line: one tap on how the work is going (ยังไม่ได้เริ่ม, ทำแล้ว,
 * ติดอยู่), a few words if the student wants, saved privately under their
 * quest. The day's first line earns the team a gift (pick 1 of up to 3
 * looks), shown right here; a gift never grows the tree. Opened from the
 * next-step card, and straight from /shift/island?do=today.
 */
export function DailyLineSheet({ open, onClose, instanceId, lineToday, save = writeDailyLine, pickGift }: DailyLineSheetProps) {
  const [result, setResult] = useState<DailyLineResult | null>(null);
  // A fresh form each time the sheet opens again after a save.
  const [round, setRound] = useState(0);

  function close() {
    onClose();
    if (result) {
      setResult(null);
      setRound((n) => n + 1);
    }
  }

  return (
    <IslandSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title={DAILY_LINE.title}
      description={result ? undefined : lineToday ? DAILY_LINE.again : undefined}
    >
      {result ? (
        <Saved result={result} onBack={close} pickGift={pickGift} />
      ) : (
        <DailyForm key={round} instanceId={instanceId} save={save} onSaved={setResult} />
      )}
    </IslandSheet>
  );
}

function DailyForm({
  instanceId,
  save,
  onSaved,
}: {
  instanceId: string | null;
  save: typeof writeDailyLine;
  onSaved: (result: DailyLineResult) => void;
}) {
  const textId = useId();
  const choiceName = useId();
  const [chip, setChip] = useState<DailyChip | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const check = dailyLine(chip, text);
    if (!check.ok) {
      return setError(check.reason === "short" ? DAILY_LINE.needMore : DETAIL.errors.tooLong(TEXT_LIMITS.learned));
    }
    setError(null);
    startTransition(async () => {
      const saved = await save({ learned: check.line, instanceId });
      if (saved.ok) onSaved(saved.data);
      else setError(saved.error || COMMON.failed);
    });
  }

  return (
    <form className={island.form} onSubmit={onSubmit} noValidate>
      <fieldset>
        <legend className={island.label}>{DAILY_LINE.ask}</legend>
        <div className={island.routePicker}>
          {DAILY_CHIPS.map((value) => (
            <label key={value} className={island.routeOption} data-checked={chip === value ? "true" : undefined}>
              <input
                type="radio"
                name={choiceName}
                value={value}
                checked={chip === value}
                onChange={() => {
                  setChip(value);
                  setError(null);
                }}
                className={island.choiceInput}
              />
              <span>{DAILY_LINE.chips[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field
        id={textId}
        label={DAILY_LINE.more}
        hint={DAILY_LINE.moreHint}
        value={text}
        max={TEXT_LIMITS.learned}
        error={error ?? undefined}
        rows={2}
        onChange={(value) => {
          setText(value);
          if (error) setError(null);
        }}
      />
      <p className={island.hint}>{REFLECT.private}</p>
      <button type="submit" className={`ei-button-dawn ${island.primary}`} disabled={pending} aria-busy={pending}>
        {pending ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
        <span>{pending ? COMMON.saving : DAILY_LINE.save}</span>
      </button>
    </form>
  );
}

function Saved({
  result,
  onBack,
  pickGift,
}: {
  result: DailyLineResult;
  onBack: () => void;
  pickGift?: ComponentProps<typeof GiftPicker>["pickGift"];
}) {
  const giftHeadingId = useId();
  const [settled, setSettled] = useState(false);
  const offer = offerOf(result);

  return (
    <div className={island.form}>
      <p role="status" className={island.todayDone}>
        {DAILY_LINE.done}
      </p>
      {offer && !settled ? (
        <section aria-labelledby={giftHeadingId} className={tree.card}>
          <h3 id={giftHeadingId} className={tree.heading}>
            {DAILY_LINE.giftHeading}
          </h3>
          <GiftPicker
            tree={offer.tree}
            gift={offer.gift}
            onPicked={() => setSettled(true)}
            onLater={onBack}
            pickGift={pickGift}
          />
        </section>
      ) : null}
      <button type="button" className={`ei-button-dawn ${island.primary}`} onClick={onBack}>
        <span>{TREE.closeup.close}</span>
      </button>
    </div>
  );
}
