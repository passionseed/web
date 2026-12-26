/** A form that asks one question a screen and ends with one look at it all. Shared by the team's send and the mentor's note. */
export const LOOK = "look";

type Flow<D, S extends string> = {
  draft: D & { /** The screen that is open. Null: the first question without an answer. */ at: S | typeof LOOK | null };
  setDraft: (patch: Partial<D & { at: S | typeof LOOK | null }>) => void;
  /** The questions that must be answered, in order. They may change with the answers. */
  asksFor: (draft: D) => S[];
  /** What is missing on a screen. Null: nothing. */
  gapAt: (draft: D, at: S) => string | null;
  /** Screens that may be opened from the last look and may be skipped. */
  extras: readonly S[];
};

const toTop = () => window.scrollTo({ top: 0 });

export function askFlow<D extends object, S extends string>({ draft, setDraft, asksFor, gapAt, extras }: Flow<D, S>) {
  const open = (now: D): S | typeof LOOK => asksFor(now).find((ask) => gapAt(now, ask) !== null) ?? LOOK;
  const applies = (at: S | typeof LOOK) => (at === LOOK ? open(draft) === LOOK : extras.includes(at) || asksFor(draft).includes(at));
  return {
    // A screen that no longer applies (the answer before it changed) gives way to the first open question.
    at: draft.at !== null && applies(draft.at) ? draft.at : open(draft),
    go: (screen: S | typeof LOOK) => {
      setDraft({ at: screen } as Partial<D & { at: S | typeof LOOK | null }>);
      toTop();
    },
    /** Keeps an answer and goes on to the next question without one. */
    answer: (patch: Partial<D>) => {
      setDraft({ ...patch, at: open({ ...draft, ...patch }) } as Partial<D & { at: S | typeof LOOK | null }>);
      toTop();
    },
  };
}
