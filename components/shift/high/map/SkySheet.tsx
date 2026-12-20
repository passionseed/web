"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { type Belt, isCoreSkill, LEVEL_RULE, skillById } from "@/lib/content/shift-high";
import type { Skill, Station } from "@/lib/content/shift-high/types";
import { type Reach, REACH_TAG, reachLine, skillReach } from "@/lib/shift-high/reach";
import { ringArcs, ZONES } from "@/lib/shift-high/sky";

import { SkillGlyphShape } from "./glyphs";
import { SeedSays } from "./SeedSays";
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
function snapHeights(el: Element | null): Record<Snap, number> {
  const h = window.visualViewport?.height ?? window.innerHeight;
  // The site's floating header, when the page sits under one (set on .site-shell; 0 without it).
  const nav = el ? parseFloat(getComputedStyle(el).getPropertyValue("--site-nav-h")) || 0 : 0;
  return { peek: PEEK_PX, half: Math.round(h * 0.5), full: Math.round(h - 56 - nav) };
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
 *
 * Built to stay smooth on a slow phone: the sheet is always its full height and is only ever slid
 * with a transform, so moving it never lays out or repaints its content. A drag writes that
 * transform straight on the element, once per frame, with no React render until the finger lifts.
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
  /** One drag: where it began, how far down the sheet sat then, and a running speed. */
  const drag = useRef<{ y: number; from: number; moved: boolean; lastY: number; lastT: number; speed: number; to: number; frame: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  /** The sheet's resting heights in px, once the screen has been measured. */
  const [heights, setHeights] = useState<Record<Snap, number> | null>(null);
  const live = useRef({ snap, onSnap, onClose, heights });
  useEffect(() => {
    live.current = { snap, onSnap, onClose, heights };
  });

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [contentKey]);

  useEffect(() => {
    const measure = () => setHeights(snapHeights(ref.current));
    measure();
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);

  const begin = (y: number, t: number) => {
    const h = live.current.heights;
    if (!h || !window.matchMedia(PHONE).matches) return;
    drag.current = { y, from: h.full - h[live.current.snap], moved: false, lastY: y, lastT: t, speed: 0, to: 0, frame: 0 };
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
    // How far down from fully open the sheet sits. One write per frame, however many moves arrive.
    d.to = Math.max(0, d.from + dy);
    if (!d.frame) {
      d.frame = window.requestAnimationFrame(() => {
        d.frame = 0;
        if (drag.current === d) el.style.transform = `translate3d(0, ${d.to.toFixed(1)}px, 0)`;
      });
    }
    return true;
  };

  const end = () => {
    const d = drag.current;
    const el = ref.current;
    const h = live.current.heights;
    drag.current = null;
    if (!d || !el || !h || !d.moved) return;
    if (d.frame) window.cancelAnimationFrame(d.frame);
    setDragging(false);
    const to = settle(live.current.snap, h.full - d.to, d.speed, h);
    el.style.transform = "";
    if (to) live.current.onSnap(to);
    else live.current.onClose();
  };

  const cancel = () => {
    const d = drag.current;
    if (d?.frame) window.cancelAnimationFrame(d.frame);
    drag.current = null;
    setDragging(false);
    if (ref.current) ref.current.style.transform = "";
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
      style={heights ? ({ "--sheet-full": `${heights.full}px`, "--sheet-y": `${heights.full - heights[snap]}px` } as CSSProperties) : undefined}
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

/**
 * A skill's glyph inside its level ring: a lit segment for each level a mentor gave, plain for the
 * rest. `fresh` marks the level just granted, which the grant moment settles in. A `shut` skill (not
 * open to the team yet) is its glyph alone, faint, with no ring.
 */
export function SkillBadge({ skill, level, size = 44, fresh, shut }: { skill: Skill; level: number; size?: number; fresh?: number; shut?: boolean }) {
  return (
    <svg
      className={s.badge}
      width={size}
      height={size}
      viewBox="-24 -24 48 48"
      aria-hidden="true"
      data-has={level > 0 ? "true" : "false"}
      data-max={level === skill.levels.length ? "true" : "false"}
      data-shut={shut ? "true" : "false"}
    >
      {!shut &&
        ringArcs(skill.levels.length, 20).map((d, i) => (
          <path key={d} className={s.seg} d={d} data-state={i + 1 === fresh ? "new" : i < level ? "on" : "off"} />
        ))}
      <g className={s.glyph} transform="translate(-11.4 -11.4) scale(0.95)">
        <SkillGlyphShape id={skill.id} />
      </g>
    </svg>
  );
}

const levelName = (skill: Skill, n: number) => (n === skill.levels.length ? "MAX" : `Lv${n}`);

/** Small line icons for the blocks' left edge: the eye finds a block by its icon before it reads its label. */
const ICONS = {
  goal: <path d="M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8M16 4h4v4" />,
  skills: <path d="M12 3l2.600 5.400 5.900.800-4.300 4.100 1 5.900L12 16.400 6.800 19.200l1-5.900L3.500 9.200l5.900-.800z" />,
  how: <path d="M5 12h13M13 6l6 6-6 6" />,
  mentor: <path d="M4 5h16v11H11l-4 3.500V16H4z" />,
  why: <path d="M9 9.500a3 3 0 1 1 4.500 2.600c-1 .600-1.500 1.200-1.500 2.400M12 18v.500" />,
  levels: <path d="M5 19v-5M12 19V9M19 19V4" />,
} as const;

function Icon({ kind, className }: { kind: keyof typeof ICONS; className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[kind]}
    </svg>
  );
}

/**
 * One part of a sheet: an icon on the left to jump to, a short label, and its content. Every sheet
 * leads with one focal part, its goal: the only raised surface, with the largest type. Every other
 * part is a plain row under it, split by a hairline, so the eye lands on the goal first.
 */
function Block({ kind, label, aside, children }: { kind: keyof typeof ICONS; label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={s.block} data-kind={kind}>
      <Icon kind={kind} className={s.blockIcon} />
      <div className={s.blockMain}>
        <h3 className={s.blockLabel}>
          {label}
          {aside}
        </h3>
        {children}
      </div>
    </section>
  );
}

/** A label over a group of tiles: the same icon column and label as a block, without the surface. */
function GroupLabel({ kind, label, sub }: { kind: keyof typeof ICONS; label: string; sub?: string }) {
  return (
    <div className={s.group}>
      <Icon kind={kind} className={s.blockIcon} />
      <div>
        <h3 className={s.blockLabel}>{label}</h3>
        {sub && <p className={s.groupSub}>{sub}</p>}
      </div>
    </div>
  );
}

/** Body text kept to two lines until asked for more, so a block can be taken in at a glance. */
function Brief({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  // About two lines on a phone; shorter text needs no toggle.
  const long = text.length > 76;
  return (
    <>
      <p className={s.brief} data-open={open || !long ? "true" : "false"}>
        {text}
      </p>
      {long && (
        <button type="button" className={s.more} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "ย่อ" : "ดูเพิ่ม"}
        </button>
      )}
    </>
  );
}

/** One skill as a tile to tap: its ring, its name, and how far along (or, not open yet, a quiet word). */
export function SkillTile({ skill, level, reach, onSelect }: { skill: Skill; level: number; reach: Reach; onSelect: (id: string) => void }) {
  const shut = reach !== "open";
  return (
    <button type="button" className={s.tile} data-shut={shut ? "true" : "false"} onClick={() => onSelect(skill.id)}>
      <SkillBadge skill={skill} level={level} size={40} shut={shut} />
      <span className={s.tileName}>{skill.name}</span>
      <span className={s.count}>{shut ? REACH_TAG[reach] : `${level}/${skill.levels.length}`}</span>
    </button>
  );
}

/**
 * A station's skills: round 1's core skills (and any a mentor already gave a level to) as tiles,
 * then the rest folded into one quiet line that opens to show them.
 */
function StationSkills({ station, levels, zone, onSkill }: { station: Station; levels: Map<string, number>; zone: number; onSkill: (id: string) => void }) {
  const rows = station.skills.flatMap((id) => {
    const skill = skillById(id);
    if (!skill) return [];
    const level = Math.min(levels.get(id) ?? 0, skill.levels.length);
    return [{ skill, level, reach: skillReach(skill, zone, level), core: isCoreSkill(id) }];
  });
  const shown = [...rows.filter((r) => r.core), ...rows.filter((r) => !r.core && r.level > 0)];
  const later = rows.filter((r) => !r.core && r.level === 0);
  const tile = (r: (typeof rows)[number]) => <SkillTile key={r.skill.id} skill={r.skill} level={r.level} reach={r.reach} onSelect={onSkill} />;
  return (
    <>
      {shown.length > 0 && <div className={s.tiles}>{shown.map(tile)}</div>}
      {later.length > 0 && (
        <details className={s.later}>
          <summary>{`อีก ${later.length} สกิลเปิดรอบหน้า`}</summary>
          <div className={s.tiles}>{later.map(tile)}</div>
        </details>
      )}
    </>
  );
}

export function StationHead({ station }: { station: Station }) {
  const zone = ZONES.find((z) => z.n === station.planet);
  return (
    <div className={s.headMain}>
      <span className={s.stationNo}>{station.n}</span>
      <div>
        <h2 className={s.sheetTitle}>{station.name}</h2>
        <p className={s.sheetMeta}>{station.question}</p>
        <p className={s.sheetMeta}>{`สถานี ${station.n} · ช่วง ${zone?.name ?? ""}${zone?.gloss ? ` (${zone.gloss})` : ""}`}</p>
      </div>
    </div>
  );
}

/** Ticks kept on this device only: nothing is sent anywhere, and no mentor sees them. */
function useTicks(key: string, count: number) {
  const [done, setDone] = useState<boolean[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(key) ?? "[]");
      setDone(Array.isArray(saved) ? saved.map(Boolean) : []);
    } catch {}
  }, [key]);
  const toggle = (i: number) => {
    const next = Array.from({ length: count }, (_, k) => (k === i ? !done[k] : Boolean(done[k])));
    setDone(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };
  return { done, toggle, ticked: done.slice(0, count).filter(Boolean).length };
}

/** Boxes to tick, a line each. */
function Checks({ items, done, toggle }: { items: string[]; done: boolean[]; toggle: (i: number) => void }) {
  return (
    <ul className={s.checks}>
      {items.map((text, i) => (
        <li key={text}>
          <label>
            <input type="checkbox" checked={Boolean(done[i])} onChange={() => toggle(i)} />
            <span className={s.box} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span>{text}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** The station's goal, its one focal part: the checks that clear it, and how many are ticked. */
function StationGoal({ station }: { station: Station }) {
  const { done, toggle, ticked } = useTicks(`shift-high:checks:${station.n}`, station.cleared.length);
  return (
    <Block kind="goal" label="ผ่านสถานีนี้เมื่อ" aside={<span className={s.labelCount}>{`${ticked}/${station.cleared.length}`}</span>}>
      <Checks items={station.cleared} done={done} toggle={toggle} />
    </Block>
  );
}

export function StationBody({
  station,
  levels,
  zone,
  ship,
  onSkill,
}: {
  station: Station;
  levels: Map<string, number>;
  /** The team's stage (see lib/shift-high/reach). */
  zone: number;
  /** The ship button or the log-in link; nothing on someone else's sky. */
  ship: ReactNode;
  onSkill: (id: string) => void;
}) {
  return (
    <>
      <StationGoal key={station.n} station={station} />

      <SeedSays key={`seed-${station.n}`} station={station} />

      <GroupLabel kind="skills" label="สกิลที่ได้ฝึก" sub={LEVEL_RULE} />
      <StationSkills key={`skills-${station.n}`} station={station} levels={levels} zone={zone} onSkill={onSkill} />

      <Block kind="mentor" label="เมนเทอร์จะถามว่า">
        <p className={s.ask}>“{station.mentorAsks}”</p>
      </Block>
      <Block kind="why" label="ทำไมต้องรู้">
        <Brief key={station.n} text={station.soWhat} />
      </Block>

      {ship && <div className={s.shipRow}>{ship}</div>}
    </>
  );
}

export function SkillHead({ skill, level, reach }: { skill: Skill; level: number; reach: Reach }) {
  const line = reachLine(skill, reach);
  return (
    <div className={s.headMain}>
      <SkillBadge skill={skill} level={level} size={48} shut={line !== null} />
      <div>
        <h2 className={s.sheetTitle}>{skill.name}</h2>
        {skill.gloss && <p className={s.gloss}>{skill.gloss}</p>}
        {/* Not open yet: one line on when it opens, in place of the counter. */}
        <p className={s.sheetMeta}>{line ?? `เลเวล ${level}/${skill.levels.length}`}</p>
      </div>
    </div>
  );
}

/**
 * A skill, read backwards from the goal, one block each: the evidence for the next level (what to
 * bring a mentor), how, what the mentor will ask, why, then the whole ladder kept short, and last
 * where to go and train it.
 */
export function SkillBody({
  skill,
  level,
  reach,
  ship,
  noteFor,
  onSelect,
}: {
  skill: Skill;
  level: number;
  /** Not open yet: no next goal, only what the skill is and where it is trained. */
  reach: Reach;
  ship: number | null;
  /** The mentor's evidence note for a granted level, when the viewer may see it. */
  noteFor: (level: number) => string | undefined;
  onSelect: (id: string) => void;
}) {
  const first = ship !== null && skill.stations.includes(ship) ? ship : skill.stations[0];
  const shut = reach !== "open";
  const next = skill.levels[level];
  return (
    <>
      {/* How a level is earned, said once, right under the ring in the head. */}
      {!shut && <p className={s.rule}>{LEVEL_RULE}</p>}
      {shut ? null : next ? (
        <>
          <Block kind="goal" label={`เป้าต่อไป ${levelName(skill, next.level)} · ${next.title}`}>
            <p className={s.hero}>{next.evidence}</p>
          </Block>
          <Block kind="how" label="ทำยังไง">
            <Brief key={skill.id} text={next.canDo} />
          </Block>
        </>
      ) : (
        <Block kind="goal" label="เป้าต่อไป">
          <p className={s.hero}>ครบทุกเลเวลแล้ว</p>
        </Block>
      )}

      <Block kind="mentor" label="เมนเทอร์จะถามว่า">
        <p className={s.ask}>“{skill.mentorAsks}”</p>
      </Block>
      <Block kind="why" label="ทำไมต้องรู้">
        <Brief key={skill.id} text={skill.why} />
      </Block>

      <Block kind="levels" label="เลเวล">
        <ol className={s.levels}>
          {skill.levels.map((l) => {
            const reached = l.level <= level;
            const note = reached ? noteFor(l.level) : undefined;
            // A skill not open yet has no goal at the top, so its next level opens here like the rest.
            const state = reached ? "on" : !shut && l.level === level + 1 ? "next" : "off";
            const title = (
              <>
                <span className={s.lv}>{levelName(skill, l.level)}</span>
                <span className={s.levelTitle}>{l.title}</span>
                {reached && (
                  <svg className={s.tick} viewBox="0 0 24 24" width="18" height="18" role="img" aria-label="ได้แล้ว">
                    <path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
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
      </Block>

      {skill.requires?.length ? (
        <>
          <h3 className={s.tilesLabel}>ควรมีก่อน</h3>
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
          <h3 className={s.tilesLabel}>เรียนต่อ</h3>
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

/**
 * A belt is a checkpoint, not a lock. Its one focal part is the gate: the condition as a box the
 * team ticks for themselves (kept on this device), and once it is ticked, the button that flies
 * the ship through the ring into the next zone.
 */
export function BeltBody({ belt, onFly }: { belt: Belt; onFly: (belt: Belt) => void }) {
  const { done, toggle, ticked } = useTicks(`shift-high:belt:${belt.n}`, 1);
  const next = ZONES.find((z) => z.n === belt.to)?.name ?? "";
  return (
    <>
      <Block kind="goal" label="ผ่านได้เมื่อ">
        <Checks items={[belt.gate]} done={done} toggle={toggle} />
        <button type="button" className={`${s.btn} ${s.wideBtn} ${s.flyBtn}`} disabled={ticked === 0} onClick={() => onFly(belt)}>
          บินข้ามด่าน
        </button>
        <p className={s.flyHint}>{ticked ? `ข้ามไปช่วง ${next}` : "ติ๊กก่อน ถ้าทีมมีสิ่งนี้แล้วจริงๆ"}</p>
      </Block>
      <Block kind="why" label="ทำไมต้องรู้">
        <Brief key={belt.n} text={belt.why} />
      </Block>
    </>
  );
}
