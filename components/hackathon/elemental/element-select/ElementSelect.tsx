"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { teamElementLockTh } from "@/components/hackathon/poster/elemental/facts";
import { stepElement, type ElementSelectData } from "@/lib/hackathon/elemental/element-select";
import { sfxElement, sfxStart } from "@/lib/hackathon/elemental/quiz-sfx";

import { ElementDetailSheet } from "../ElementDetailSheet";
import { ELEMENT_CHAPTERS, elementLabel, type ElementKey } from "../media";
import { buildBoard, OWNER_PROBLEMS } from "../problem-owners";
import { OwnerProblemSheet } from "../problems/OwnerProblemSheet";
import { IconAssemble, IconFx, PixelCrest } from "../quiz/PixelArt";
import quiz from "../quiz/quiz.module.css";
import { play, startMusic, stop, stopMusic } from "../quiz/sound";
import { SoundToggle } from "../quiz/SoundToggle";
import { SELECT_COPY } from "./copy";
import { ElementBackdrop } from "./ElementBackdrop";
import styles from "./element-select.module.css";
import { HOLD_MS, HoldButton } from "./HoldButton";
import { LockIn } from "./LockIn";
import { ProblemRail } from "./ProblemRail";
import { SelectRow } from "./SelectRow";
import { useStill, useWide } from "./useMedia";

const HOME = "/hackathon/elemental/home";
const TITLE_SEEN_KEY = "elemental-element-title-seen";

function seenTitle(): boolean {
  try {
    return window.localStorage.getItem(TITLE_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markTitleSeen() {
  try {
    window.localStorage.setItem(TITLE_SEEN_KEY, "1");
  } catch {
    // Private mode: the title card shows again next time, which is fine.
  }
}
const SWIPE_PX = 48;

type Saved = { ok: true } | { ok: false; locked: ElementSelectData["locked"] | null };

async function saveElement(token: string, element: ElementKey): Promise<Saved> {
  try {
    const res = await fetch(`/api/hackathon/elemental/${token}/team-element`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ element }),
    });
    if (res.ok) return { ok: true };
    if (res.status !== 409) return { ok: false, locked: null };
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, locked: body?.error === "handed_in" ? "handedIn" : "deadline" };
  } catch {
    return { ok: false, locked: null };
  }
}

/**
 * The team's element, as a game's select screen (Big, 2026-12-04: "make it
 * cinematic", "creative and fun", "let them see problems too"). A title card
 * first: its tap is what lets the browser start sound. Then the select
 * screen: the element's film behind, its pixel crest hanging from the top,
 * its icon, name and problems; the five icons in a row along the bottom;
 * swipe, arrow keys or a tap to move. Press and hold to pick, and the
 * element lands with the quiz's reveal. Any member changes it until hand-in.
 */
export function ElementSelect({ data, demo }: { data: ElementSelectData; demo?: boolean }) {
  const wide = useWide();
  const still = useStill();
  // The title card shows on the first visit only; null until the browser says which (it renders just the film).
  const [started, setStarted] = useState<boolean | null>(null);
  const [focus, setFocus] = useState<ElementKey>(data.element ?? ELEMENT_CHAPTERS[0].key);
  const [current, setCurrent] = useState(data.element);
  const [setBy, setSetBy] = useState(data.setBy);
  const [locked, setLocked] = useState(data.locked);
  const [taps, setTaps] = useState(0);
  const [holding, setHolding] = useState(false);
  const [holds, setHolds] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [landed, setLanded] = useState<ElementKey | null>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const swipeFrom = useRef<{ x: number; y: number } | null>(null);

  const columns = useMemo(() => buildBoard(OWNER_PROBLEMS), []);
  // The totals as they were on load, with this team moved to its new pick.
  const counts = useMemo(() => {
    const next = { ...data.counts };
    if (current !== data.element) {
      if (data.element) next[data.element] = Math.max(0, next[data.element] - 1);
      if (current) next[current] += 1;
    }
    return next;
  }, [data.counts, data.element, current]);
  const column = columns.find((c) => c.chapter.key === focus)!;
  const chapter = column.chapter;
  const until = teamElementLockTh();

  useEffect(() => {
    setStarted(seenTitle());
    return () => stopMusic({ only: ELEMENT_CHAPTERS.map((c) => c.key) });
  }, []);

  const choose = useCallback(
    (key: ElementKey) => {
      setTaps((n) => n + 1);
      setFailed(false);
      play((o, t) => sfxElement(o, t, key), { channel: "preview", replace: true });
      if (key !== focus) {
        setFocus(key);
        startMusic(key);
      }
    },
    [focus],
  );

  useEffect(() => {
    if (!started || landed || sheet) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") choose(stepElement(focus, 1));
      if (e.key === "ArrowLeft") choose(stepElement(focus, -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [started, landed, sheet, focus, choose]);

  function begin() {
    play(sfxStart);
    startMusic(focus);
    setStarted(true);
    markTitleSeen();
  }

  async function lockIn() {
    setSaving(true);
    setFailed(false);
    const result: Saved = demo ? { ok: true } : await saveElement(data.token, focus);
    setSaving(false);
    if (!result.ok) {
      stop("reveal");
      if (result.locked) setLocked(result.locked);
      else setFailed(true);
      return;
    }
    setCurrent(focus);
    setSetBy("team");
    setLanded(focus);
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-noswipe]")) return;
    swipeFrom.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const from = swipeFrom.current;
    swipeFrom.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - from.y)) choose(stepElement(focus, dx < 0 ? 1 : -1));
  };

  const heroCell = wide ? 12 : 9;
  const rowCell = wide ? 6 : 4;
  const isCurrent = focus === current;

  return (
    <main className={styles.stage} onPointerDown={started ? onPointerDown : undefined} onPointerUp={started ? onPointerUp : undefined}>
      <div key={landed ?? "stage"} className={`absolute inset-0 ${landed ? styles.shake : ""}`}>
        <ElementBackdrop focus={focus} still={still} />
      </div>

      <div key={`crest-${focus}`} className={`absolute inset-x-0 top-0 z-10 ${quiz.crestIn}`}>
        <PixelCrest element={focus} cell={wide ? 4 : 3} />
      </div>

      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-2 pt-[max(8px,env(safe-area-inset-top))] lg:px-6">
        <Link href={demo ? `${HOME}/demo` : HOME} className="inline-flex items-center gap-1.5 p-3 text-sm text-[#e6e1d7]" style={{ fontFamily: EL_FONT.body }}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {SELECT_COPY.home}
        </Link>
        <span className="truncate px-2 text-xs text-[#e6e1d7]" style={{ fontFamily: EL_FONT.mono }}>
          {SELECT_COPY.team(data.teamName)}
        </span>
        <SoundToggle color="#e6e1d7" />
      </header>

      {started === null ? null : !started ? (
        <TitleCard data={{ ...data, element: current, setBy }} locked={locked !== "open"} wide={wide} onStart={begin} />
      ) : (
        <div className="relative z-10 flex h-full flex-col">
          <div className="flex min-h-0 flex-1 flex-col justify-end gap-6 overflow-y-auto pb-4 pt-20 lg:max-w-[44rem] lg:justify-center lg:pl-16">
            <section key={focus} className="px-5 lg:px-0" aria-live="polite">
              <div className="mb-5 h-[calc(var(--c)*9px)] lg:mb-8" style={{ "--c": heroCell } as CSSProperties}>
                {holding ? (
                  <IconAssemble key={holds} element={focus} cell={heroCell} durationMs={HOLD_MS} id="hero-build" />
                ) : (
                  <IconFx element={focus} cell={heroCell} id="hero" />
                )}
              </div>
              <h1 className={`text-6xl text-[#faf8f4] lg:text-8xl ${styles.rise}`} style={{ fontFamily: EL_FONT.display, fontWeight: 300, lineHeight: 1.05 }}>
                {elementLabel(chapter.th)}
              </h1>
              <p className={`mt-3 max-w-md text-base text-[#e6e1d7] lg:text-lg ${styles.rise}`} style={{ fontFamily: EL_FONT.body, animationDelay: "80ms" }}>
                {chapter.subtitleTh}
              </p>
              <p className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#f3efe6]/70 ${styles.rise}`} style={{ fontFamily: EL_FONT.mono, animationDelay: "160ms" }}>
                <span>{chapter.en.toUpperCase()}</span>
                <span aria-hidden="true">·</span>
                <span>{SELECT_COPY.teams(counts[focus])}</span>
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[#0c0d0c]" style={{ backgroundColor: chapter.color, fontFamily: EL_FONT.body }}>
                    <Check className="h-3 w-3" aria-hidden="true" strokeWidth={3} />
                    {SELECT_COPY.current}
                  </span>
                ) : null}
              </p>
            </section>
            <ProblemRail column={column} onOpen={setSheet} />
          </div>

          <footer className="relative border-t border-[#f3efe6]/10 bg-[#0c0d0c]/85 px-3 pb-[max(14px,env(safe-area-inset-bottom))] pt-2 lg:flex lg:items-end lg:justify-between lg:gap-10 lg:px-16 lg:pb-8 lg:pt-4">
            <div className="lg:w-[36rem]">
              <SelectRow focus={focus} current={current} counts={counts} taps={taps} cell={rowCell} onChoose={choose} />
            </div>
            <div className="mt-3 flex flex-col items-center gap-2 px-2 text-center lg:mt-0 lg:items-end lg:text-right">
              <Action
                locked={locked}
                until={until}
                isCurrent={isCurrent}
                hasCurrent={current !== null}
                onIsland={data.onIsland}
                setByStaff={isCurrent && setBy === "staff"}
                chapterTh={chapter.th}
                color={chapter.color}
                focus={focus}
                saving={saving}
                failed={failed}
                onHold={(h) => {
                  setHolding(h);
                  if (h) setHolds((n) => n + 1);
                }}
                onDone={lockIn}
              />
            </div>
          </footer>
        </div>
      )}

      {landed ? <LockIn element={landed} teamName={data.teamName} cell={wide ? 18 : 14} demo={demo} homeHref={demo ? `${HOME}/demo` : HOME} onClose={() => setLanded(null)} /> : null}

      <ElementDetailSheet
        chapter={chapter}
        detail={column.detail}
        open={sheet === chapter.key}
        onOpenChange={(next) => setSheet(next ? chapter.key : null)}
        joinHref={HOME}
        registrationOpen={false}
      />
      {column.tiles.map((tile) =>
        tile.kind === "owner" ? (
          <OwnerProblemSheet
            key={tile.key}
            chapter={chapter}
            problem={tile.problem}
            open={sheet === tile.key}
            onOpenChange={(next) => setSheet(next ? tile.key : null)}
            onOpenStarter={() => setSheet(chapter.key)}
            joinHref={HOME}
            registrationOpen={false}
          />
        ) : null,
      )}
    </main>
  );
}

/** Under the row: hold to pick, "this is yours", or why it can't change now. */
function Action(props: {
  locked: ElementSelectData["locked"];
  until: string;
  isCurrent: boolean;
  hasCurrent: boolean;
  onIsland: boolean;
  setByStaff: boolean;
  chapterTh: string;
  color: string;
  focus: ElementKey;
  saving: boolean;
  failed: boolean;
  onHold: (holding: boolean) => void;
  onDone: () => void;
}) {
  const fine = "text-xs text-[#f3efe6]/60";
  const body = { fontFamily: EL_FONT.body };
  if (props.locked !== "open") {
    return (
      <p className="text-sm text-[#e6e1d7]" style={body}>
        {props.locked === "handedIn" ? SELECT_COPY.lockedHandedIn : SELECT_COPY.locked(props.until)}
      </p>
    );
  }
  const name = elementLabel(props.chapterTh);
  return (
    <>
      {props.isCurrent ? (
        <p className="flex h-14 items-center gap-2 text-base text-[#faf8f4]" style={body}>
          <Check className="h-4 w-4" aria-hidden="true" style={{ color: props.color }} strokeWidth={3} />
          {props.setByStaff ? SELECT_COPY.byStaff : SELECT_COPY.current}
        </p>
      ) : (
        <HoldButton
          element={props.focus}
          label={props.hasCurrent ? SELECT_COPY.holdSwitch(name) : SELECT_COPY.hold(name)}
          color={props.color}
          busy={props.saving}
          onHold={props.onHold}
          onDone={props.onDone}
        />
      )}
      {props.failed ? (
        <p role="alert" className="text-sm text-[#f99a3a]" style={body}>
          {SELECT_COPY.failed}
        </p>
      ) : !props.isCurrent && props.hasCurrent && props.onIsland ? (
        <p className={`${fine} max-w-[22rem]`} style={body}>
          {SELECT_COPY.islandNote}
        </p>
      ) : (
        <p className={`${fine} max-w-[22rem]`} style={body}>
          {SELECT_COPY.until(props.until)}
        </p>
      )}
    </>
  );
}

/**
 * The title card: the five icons build themselves one after another, the
 * team's name and where it stands, and a start button. Its tap starts sound.
 */
function TitleCard({ data, locked, wide, onStart }: { data: ElementSelectData; locked: boolean; wide: boolean; onStart: () => void }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= ELEMENT_CHAPTERS.length) return;
    const t = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 250 : 170);
    return () => clearTimeout(t);
  }, [shown]);

  const cell = wide ? 7 : 5;
  const now = data.element ? ELEMENT_CHAPTERS.find((c) => c.key === data.element)! : null;
  const button = { "--btn-bg": "#ffd57a", "--btn-ink": "#0c0d0c", "--btn-edge": "#ffd57a" } as CSSProperties;
  return (
    <div className="relative z-10 flex h-full flex-col items-center justify-center px-6 text-center">
      <div className="flex items-end gap-3 sm:gap-6" aria-hidden="true">
        {ELEMENT_CHAPTERS.map((c, i) => (
          <div key={c.key} style={{ width: cell * 9, height: cell * 9 }}>
            {i < shown ? <IconAssemble element={c.key} cell={cell} durationMs={420} id={`title-${c.key}`} /> : null}
          </div>
        ))}
      </div>
      <h1 className={`mt-14 text-5xl text-[#faf8f4] sm:text-7xl ${styles.rise}`} style={{ fontFamily: EL_FONT.display, fontWeight: 300, animationDelay: "900ms" }}>
        {locked ? SELECT_COPY.titleLocked : SELECT_COPY.title}
      </h1>
      <p className={`mt-4 text-base text-[#e6e1d7] ${styles.rise}`} style={{ fontFamily: EL_FONT.body, animationDelay: "1050ms" }}>
        {now ? SELECT_COPY.now(elementLabel(now.th)) : SELECT_COPY.none}
      </p>
      {now && data.setBy === "staff" && !locked ? (
        <p className={`mt-1 text-sm text-[#f3efe6]/65 ${styles.rise}`} style={{ fontFamily: EL_FONT.body, animationDelay: "1100ms" }}>
          {SELECT_COPY.byStaff}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onStart}
        className={`${styles.pixelButton} ${styles.rise} mt-12 inline-flex h-14 items-center gap-3 px-10 text-lg`}
        style={{ ...button, fontFamily: EL_FONT.body, animationDelay: "1250ms" }}
      >
        <span className={styles.caret} aria-hidden="true">
          ▶
        </span>
        {locked ? SELECT_COPY.startLocked : SELECT_COPY.start}
      </button>
      <p className={`mt-6 text-xs text-[#f3efe6]/55 ${styles.rise}`} style={{ fontFamily: EL_FONT.body, animationDelay: "1350ms" }}>
        {SELECT_COPY.swipe}
      </p>
    </div>
  );
}
