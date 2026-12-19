"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { type Belt, skillById } from "@/lib/content/shift-high";
import type { Skill, Station } from "@/lib/content/shift-high/types";
import { ringArcs, ZONES } from "@/lib/shift-high/sky";

import { SkillGlyphShape } from "./glyphs";
import m from "./map.module.css";
import s from "./sky.module.css";

import { stationKey } from "./SkyScene";

/** Keeps a drag coming to the element that started it. The pointer may already be gone; then there is nothing to keep. */
function capture(e: ReactPointerEvent) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {}
}

/** How much of the sheet shows on a phone: its title only, half the screen, or nearly all of it. */
export type Snap = "peek" | "half" | "full";
const ORDER: Snap[] = ["peek", "half", "full"];
const PEEK_PX = 132;
/** Below this width the sheet rises from the bottom; above it, it is a fixed panel on the right. */
const PHONE = "(max-width: 899px)";
/** Finger speeds, in px per ms: a fast drag moves one stop, a flick down shuts the sheet. */
const FAST = 0.45;
const FLICK = 1.1;

/**
 * The three resting heights in px, from the screen as it is right now. Measured, not written as
 * dvh, because iOS Safari's bottom toolbar comes and goes and takes the viewport's height with it.
 */
function snapHeights(): Record<Snap, number> {
  const h = window.visualViewport?.height ?? window.innerHeight;
  return { peek: PEEK_PX, half: Math.round(h * 0.5), full: Math.round(h - 56) };
}

/**
 * Where a released sheet should settle. A flick down shuts it from anywhere; a fast drag moves one
 * stop the way it was going (and off the bottom stop, shuts it); a slow drag settles on the nearest
 * stop, or shuts it when it was pulled well under the lowest one. Returns null for "close".
 */
export function settle(from: Snap, height: number, speed: number, heights: Record<Snap, number>): Snap | null {
  if (speed > FLICK) return null;
  if (Math.abs(speed) > FAST) {
    const i = ORDER.indexOf(from) + (speed < 0 ? 1 : -1);
    return i < 0 ? null : ORDER[Math.min(i, ORDER.length - 1)];
  }
  if (height < heights.peek * 0.7) return null;
  return ORDER.reduce((best, key) => (Math.abs(heights[key] - height) < Math.abs(heights[best] - height) ? key : best), "peek" as Snap);
}

/**
 * The detail sheet. On a phone it rises from the bottom and rests at three heights, and behaves
 * like an iOS sheet: drag its handle or header to move it, and when its content is scrolled to the
 * top, dragging the content down moves the sheet too. Dragged or flicked down far enough, it shuts.
 * On a wide screen it is a panel on the right and does not move.
 */
export function Sheet({
  open,
  snap,
  onSnap,
  onClose,
  label,
  head,
  contentKey,
  children,
}: {
  open: boolean;
  snap: Snap;
  onSnap: (snap: Snap) => void;
  onClose: () => void;
  label: string;
  /** Always visible, and where the sheet is dragged from. */
  head: ReactNode;
  /** Changes when the sheet shows something else, so it scrolls back to the top. */
  contentKey: string | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  /** One drag: where and when it began, the sheet's height then, and the last two samples for its speed. */
  const drag = useRef<{ y: number; h: number; moved: boolean; lastY: number; lastT: number; speed: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  /** The screen's height in px, once measured: the sheet's resting heights come from it. */
  const [heights, setHeights] = useState<Record<Snap, number> | null>(null);
  const live = useRef({ snap, onSnap, onClose });
  useEffect(() => {
    live.current = { snap, onSnap, onClose };
  });

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [contentKey]);

  useEffect(() => {
    const measure = () => setHeights(snapHeights());
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);

  const begin = (y: number, t: number) => {
    const el = ref.current;
    if (!el || !window.matchMedia(PHONE).matches) return;
    drag.current = { y, h: el.getBoundingClientRect().height, moved: false, lastY: y, lastT: t, speed: 0 };
  };

  /** Returns true once the drag has taken hold and is moving the sheet. */
  const move = (y: number, t: number): boolean => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el) return false;
    const dy = y - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return false;
      d.moved = true;
      setDragging(true);
    }
    if (t > d.lastT) d.speed = 0.6 * ((y - d.lastY) / (t - d.lastT)) + 0.4 * d.speed;
    d.lastY = y;
    d.lastT = t;
    el.style.height = `${Math.max(0, Math.min(snapHeights().full, d.h - dy))}px`;
    return true;
  };

  const end = () => {
    const d = drag.current;
    const el = ref.current;
    drag.current = null;
    if (!d || !el || !d.moved) return;
    setDragging(false);
    const to = settle(live.current.snap, el.getBoundingClientRect().height, d.speed, snapHeights());
    el.style.height = "";
    if (to) live.current.onSnap(to);
    else live.current.onClose();
  };

  const cancel = () => {
    drag.current = null;
    setDragging(false);
    if (ref.current) ref.current.style.height = "";
  };

  // The handle and the header: always a drag.
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Buttons in the head (close) keep their own taps; the handle is part of the drag.
    if ((e.target as Element).closest("button:not([data-handle])")) return;
    begin(e.clientY, e.timeStamp);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const wasMoving = drag.current?.moved;
    if (move(e.clientY, e.timeStamp) && !wasMoving) capture(e);
  };

  // The content: a drag only when it starts at the top and goes down; otherwise it scrolls as usual.
  // Touch listeners are attached by hand because they must be able to stop the scroll (not passive).
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    let pulling: boolean | null = null;
    let startY = 0;
    const onStart = (e: TouchEvent) => {
      pulling = null;
      startY = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY;
      if (pulling === null) {
        if (Math.abs(y - startY) < 6) return;
        // Decided once per touch: at the top and heading down, the finger has the sheet.
        pulling = body.scrollTop <= 0 && y > startY;
        if (pulling) begin(startY, e.timeStamp);
      }
      if (!pulling) return;
      e.preventDefault();
      move(y, e.timeStamp);
    };
    const onEnd = () => {
      if (pulling) end();
      pulling = null;
    };
    body.addEventListener("touchstart", onStart, { passive: true });
    body.addEventListener("touchmove", onMove, { passive: false });
    body.addEventListener("touchend", onEnd);
    body.addEventListener("touchcancel", onEnd);
    return () => {
      body.removeEventListener("touchstart", onStart);
      body.removeEventListener("touchmove", onMove);
      body.removeEventListener("touchend", onEnd);
      body.removeEventListener("touchcancel", onEnd);
    };
    // begin, move and end only read refs, so one set of listeners serves for good.
  }, []);

  return (
    <aside
      ref={ref}
      className={s.sheet}
      data-open={open ? "true" : "false"}
      data-snap={snap}
      data-drag={dragging ? "true" : "false"}
      aria-label={label}
      aria-hidden={!open}
      inert={!open}
      style={heights ? ({ "--sheet-h": `${heights[snap]}px` } as CSSProperties) : undefined}
    >
      <div className={s.grab} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={end} onPointerCancel={cancel}>
        <button
          type="button"
          className={s.handle}
          data-handle=""
          aria-label={snap === "full" ? "ย่อแผ่นลง" : "ขยายแผ่นขึ้น"}
          onClick={() => onSnap(snap === "full" ? "half" : snap === "half" ? "full" : "half")}
        >
          <i />
        </button>
        <div className={s.head}>
          {head}
          <button type="button" className={s.close} onClick={onClose} aria-label="ปิด">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      {/* Reading on means wanting more room: the first scroll inside the sheet opens it fully. */}
      <div ref={bodyRef} className={s.sheetBody} onScroll={(e) => snap === "half" && !dragging && e.currentTarget.scrollTop > 8 && onSnap("full")}>
        {children}
      </div>
    </aside>
  );
}

/** A skill's glyph inside its level ring: yellow for levels a mentor gave, blue for the next one the ship can train. */
export function SkillBadge({ skill, level, trainable, size = 44 }: { skill: Skill; level: number; trainable: boolean; size?: number }) {
  return (
    <svg
      className={s.badge}
      width={size}
      height={size}
      viewBox="-24 -24 48 48"
      aria-hidden="true"
      data-has={level > 0 ? "true" : "false"}
      data-max={level === skill.levels.length ? "true" : "false"}
    >
      {ringArcs(skill.levels.length, 20).map((d, i) => (
        <path key={d} className={s.seg} d={d} data-state={i < level ? "on" : i === level && trainable ? "next" : "off"} />
      ))}
      <g transform="translate(-11.4 -11.4) scale(0.95)">
        <SkillGlyphShape id={skill.id} />
      </g>
    </svg>
  );
}

const levelName = (skill: Skill, n: number) => (n === skill.levels.length ? "MAX" : `Lv${n}`);

/** One skill as a row to tap: its ring, its name, and one line naming its next level. The evidence is a tap away. */
export function SkillRow({ skill, level, trainable, onSelect }: { skill: Skill; level: number; trainable: boolean; onSelect: (id: string) => void }) {
  const next = skill.levels[level];
  return (
    <button type="button" className={s.row} onClick={() => onSelect(skill.id)}>
      <SkillBadge skill={skill} level={level} trainable={trainable} />
      <span className={s.rowText}>
        <b>{skill.name}</b>
        <small>{next ? `${levelName(skill, next.level)} ${next.title}` : "ครบทุกเลเวลแล้ว"}</small>
      </span>
      <span className={s.count}>{`${level}/${skill.levels.length}`}</span>
    </button>
  );
}

export function StationHead({ station }: { station: Station }) {
  const zone = ZONES.find((z) => z.n === station.planet);
  return (
    <div className={s.headMain}>
      <span className={s.stationNo}>{station.n}</span>
      <div>
        <h2 className={s.sheetTitle}>{station.question}</h2>
        <p className={s.sheetMeta}>{`สถานี ${station.n} · ช่วง ${zone?.name ?? ""}`}</p>
      </div>
    </div>
  );
}

export function StationBody({
  station,
  levels,
  shipAt,
  ship,
  onSkill,
}: {
  station: Station;
  levels: Map<string, number>;
  /** Where the ship is, so the rows can mark the level it can train next. */
  shipAt: number | null;
  /** The ship button or the log-in link; nothing on someone else's sky. */
  ship: ReactNode;
  onSkill: (id: string) => void;
}) {
  return (
    <>
      <h3 className={s.sub}>สกิลที่ได้ฝึก</h3>
      <ul className={s.rows}>
        {station.skills.map((id) => {
          const skill = skillById(id);
          if (!skill) return null;
          return (
            <li key={id}>
              <SkillRow
                skill={skill}
                level={Math.min(levels.get(id) ?? 0, skill.levels.length)}
                trainable={shipAt !== null && skill.stations.includes(shipAt)}
                onSelect={onSkill}
              />
            </li>
          );
        })}
      </ul>

      {/* Same order as a skill: what to show, how a mentor checks it, then why it matters. */}
      <h3 className={s.sub}>ผ่านสถานีนี้เมื่อ</h3>
      <ul className={s.checks}>
        {station.cleared.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>

      <h3 className={s.sub}>เมนเทอร์จะถามว่า</h3>
      <p className={s.ask}>“{station.mentorAsks}”</p>
      <p className={s.why}>{station.soWhat}</p>

      {ship && <div className={s.shipRow}>{ship}</div>}
    </>
  );
}

export function SkillHead({ skill, level, trainable }: { skill: Skill; level: number; trainable: boolean }) {
  return (
    <div className={s.headMain}>
      <SkillBadge skill={skill} level={level} trainable={trainable} size={48} />
      <div>
        <h2 className={s.sheetTitle}>{skill.name}</h2>
        <p className={s.sheetMeta}>{`เลเวล ${level}/${skill.levels.length}`}</p>
      </div>
    </div>
  );
}

/**
 * A skill, read backwards from the goal: first the evidence for the next level (what to bring a
 * mentor), then how, then why and what the mentor will ask, then the whole ladder kept short, and
 * last where to go and train it.
 */
export function SkillBody({
  skill,
  level,
  ship,
  noteFor,
  onSelect,
}: {
  skill: Skill;
  level: number;
  ship: number | null;
  /** The mentor's evidence note for a granted level, when the viewer may see it. */
  noteFor: (level: number) => string | undefined;
  onSelect: (id: string) => void;
}) {
  const first = ship !== null && skill.stations.includes(ship) ? ship : skill.stations[0];
  const next = skill.levels[level];
  return (
    <>
      {next ? (
        <section className={s.goal}>
          <h3 className={s.sub}>{`เป้าต่อไป ${levelName(skill, next.level)} · ${next.title}`}</h3>
          <p className={s.goalText}>{next.evidence}</p>
          <p className={s.goalHow}>{next.canDo}</p>
        </section>
      ) : (
        <p className={s.goalText}>ครบทุกเลเวลแล้ว</p>
      )}

      <h3 className={s.sub}>เมนเทอร์จะถามว่า</h3>
      <p className={s.ask}>“{skill.mentorAsks}”</p>
      <p className={s.why}>{skill.why}</p>

      {/* No heading: the header already says "เลเวล 2/5", and each row starts with its level. */}
      <ol className={s.levels}>
        {skill.levels.map((l) => {
          const reached = l.level <= level;
          const note = reached ? noteFor(l.level) : undefined;
          const state = reached ? "on" : l.level === level + 1 ? "next" : "off";
          const title = (
            <>
              <span className={s.lv}>{levelName(skill, l.level)}</span>
              <span className={s.levelTitle}>{l.title}</span>
              {reached && (
                <svg className={s.tick} viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="ได้แล้ว">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </>
          );
          return (
            <li key={l.level} data-state={state}>
              {state === "next" ? (
                // Its details are the goal at the top of the sheet; here it only marks the place.
                <div className={s.levelLine}>{title}</div>
              ) : (
                // One open at a time (they share a name), so the next level never scrolls out of sight.
                <details name={`levels-${skill.id}`}>
                  <summary className={s.levelLine}>{title}</summary>
                  <div className={s.levelMore}>
                    {note && <p className={s.note}>{note}</p>}
                    {!reached && <p>{l.canDo}</p>}
                    <p>{`เมนเทอร์ต้องเห็น: ${l.evidence}`}</p>
                  </div>
                </details>
              )}
            </li>
          );
        })}
      </ol>

      {skill.requires?.length ? (
        <>
          <h3 className={s.sub}>ควรมีก่อน</h3>
          <div className={s.chips}>
            {skill.requires.map((id) => (
              <button key={id} type="button" className={s.chip} onClick={() => onSelect(id)}>
                {skillById(id)?.name ?? id}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {skill.learn?.length ? (
        <>
          <h3 className={s.sub}>เรียนต่อ</h3>
          <div className={s.chips}>
            {skill.learn.map((l) => (
              <Link key={l.href} className={s.chip} href={l.href}>
                {l.label}
              </Link>
            ))}
          </div>
        </>
      ) : null}

      {skill.stations.length > 0 && (
        <>
          {/* One action, full width; the other stations that train it sit under it and need no heading. */}
          <button type="button" className={`${s.btn} ${s.wideBtn}`} onClick={() => onSelect(stationKey(first))}>
            {`ไปสถานี ${first}`}
          </button>
          <div className={s.chips}>
            {skill.stations
              .filter((n) => n !== first)
              .map((n) => (
                <button key={n} type="button" className={s.chip} onClick={() => onSelect(stationKey(n))}>
                  {`สถานี ${n}`}
                </button>
              ))}
          </div>
        </>
      )}
    </>
  );
}

export function BeltHead({ belt }: { belt: Belt }) {
  const name = (n: number) => ZONES.find((z) => z.n === n)?.name ?? "";
  return (
    <div className={s.headMain}>
      <div>
        <h2 className={s.sheetTitle}>{belt.question}</h2>
        <p className={s.sheetMeta}>{`ก่อนข้ามจาก ${name(belt.from)} ไป ${name(belt.to)}`}</p>
      </div>
    </div>
  );
}

export function BeltBody({ belt }: { belt: Belt }) {
  return (
    <>
      <h3 className={s.sub}>ผ่านได้เมื่อ</h3>
      <p className={s.ask}>{belt.gate}</p>
      <p className={m.note}>{belt.why}</p>
    </>
  );
}
