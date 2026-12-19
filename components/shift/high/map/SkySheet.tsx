"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { type Belt, skillById } from "@/lib/content/shift-high";
import type { Skill, Station } from "@/lib/content/shift-high/types";
import { bodyOf } from "@/lib/shift-high/bodies";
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

function snapHeights(): Record<Snap, number> {
  const h = window.innerHeight;
  return { peek: PEEK_PX, half: Math.round(h * 0.5), full: h - 56 };
}

/**
 * The detail sheet. On a phone it rises from the bottom and rests at three heights; drag its top,
 * or tap the handle, to move between them, and drag it down past the lowest to close it.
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
  const drag = useRef<{ id: number; y: number; h: number; t: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [contentKey]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    // Buttons in the head (close) keep their own taps; the handle is part of the drag.
    if (!el || (e.target as Element).closest("button:not([data-handle])")) return;
    // On a wide screen the sheet is a fixed panel.
    if (!window.matchMedia("(max-width: 899px)").matches) return;
    drag.current = { id: e.pointerId, y: e.clientY, h: el.getBoundingClientRect().height, t: e.timeStamp, moved: false };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return;
      d.moved = true;
      capture(e);
      setDragging(true);
    }
    const max = snapHeights().full;
    el.style.height = `${Math.max(48, Math.min(max, d.h - dy))}px`;
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    setDragging(false);
    const heights = snapHeights();
    const now = el.getBoundingClientRect().height;
    const dy = e.clientY - d.y;
    const speed = dy / Math.max(1, e.timeStamp - d.t);
    el.style.height = "";
    // A quick flick moves one stop in its direction; a slow drag settles on the nearest stop.
    if (Math.abs(speed) > 0.5) {
      const i = ORDER.indexOf(snap) + (speed < 0 ? 1 : -1);
      if (i < 0) onClose();
      else onSnap(ORDER[Math.min(i, ORDER.length - 1)]);
      return;
    }
    if (now < heights.peek * 0.7) {
      onClose();
      return;
    }
    onSnap(ORDER.reduce((best, key) => (Math.abs(heights[key] - now) < Math.abs(heights[best] - now) ? key : best), "peek" as Snap));
  };

  const onPointerCancel = () => {
    drag.current = null;
    setDragging(false);
    if (ref.current) ref.current.style.height = "";
  };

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
    >
      <div className={s.grab} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}>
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
      <div ref={bodyRef} className={s.sheetBody}>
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

/** One skill as a row to tap: its ring, its name, how far along, and what comes next. */
export function SkillRow({ skill, level, trainable, onSelect }: { skill: Skill; level: number; trainable: boolean; onSelect: (id: string) => void }) {
  const next = skill.levels[level];
  return (
    <button type="button" className={s.row} onClick={() => onSelect(skill.id)}>
      <SkillBadge skill={skill} level={level} trainable={trainable} />
      <span className={s.rowText}>
        <b>{skill.name}</b>
        <small>{next ? `ถัดไป: ${next.title}` : "ครบทุกเลเวลแล้ว"}</small>
      </span>
      <span className={s.count}>{`${level}/${skill.levels.length}`}</span>
    </button>
  );
}

export function StationHead({ station }: { station: Station }) {
  const zone = ZONES.find((z) => z.n === station.planet);
  const body = bodyOf(station.n);
  return (
    <div className={s.headMain}>
      <span className={s.stationNo}>{station.n}</span>
      <div>
        <h2 className={s.sheetTitle}>{station.question}</h2>
        <p className={s.sheetMeta}>{`สถานี ${station.n} · ช่วง ${zone?.name ?? ""}${body ? ` · ${body.name}` : ""}`}</p>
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
      {ship && <div className={s.shipRow}>{ship}</div>}

      <h3 className={s.sub}>ทำไมต้องรู้</h3>
      <p className={m.p}>{station.soWhat}</p>

      <h3 className={s.sub}>เมนเทอร์จะถามว่า</h3>
      <p className={s.ask}>“{station.mentorAsks}”</p>

      <h3 className={s.sub}>ผ่านสถานีนี้เมื่อ</h3>
      <ul className={s.checks}>
        {station.cleared.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>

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
    </>
  );
}

export function SkillHead({ skill, level, trainable }: { skill: Skill; level: number; trainable: boolean }) {
  return (
    <div className={s.headMain}>
      <SkillBadge skill={skill} level={level} trainable={trainable} size={48} />
      <div>
        <h2 className={s.sheetTitle}>{skill.name}</h2>
        <p className={s.sheetMeta}>{`${skill.nameEn} · เลเวล ${level}/${skill.levels.length}`}</p>
      </div>
    </div>
  );
}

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
  const trainable = ship !== null && skill.stations.includes(ship);
  return (
    <>
      <p className={m.p}>{skill.why}</p>

      {skill.stations.length > 0 && (
        <>
          <div className={s.goRow}>
            <button type="button" className={s.btn} onClick={() => onSelect(stationKey(first))}>
              {`ไปสถานี ${first}`}
            </button>
          </div>
          {skill.stations.length > 1 && (
            <>
              <h3 className={s.sub}>ฝึกได้อีกที่</h3>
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
      )}

      <h3 className={s.sub}>เมนเทอร์จะถามว่า</h3>
      <p className={s.ask}>“{skill.mentorAsks}”</p>

      <h3 className={s.sub}>เลเวล</h3>
      <ol className={s.levels}>
        {skill.levels.map((l) => {
          const note = l.level <= level ? noteFor(l.level) : undefined;
          const state = l.level <= level ? "on" : l.level === level + 1 && trainable ? "next" : "off";
          return (
            <li key={l.level} data-state={state}>
              <span className={s.lv}>{l.level === skill.levels.length ? "MAX" : `Lv${l.level}`}</span>
              <div>
                <p className={s.levelTitle}>{l.title}</p>
                <p className={s.levelText}>{l.canDo}</p>
                <p className={s.levelText}>{`เมนเทอร์ต้องเห็น: ${l.evidence}`}</p>
                {note && <p className={s.note}>{`ได้แล้ว · ${note}`}</p>}
              </div>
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
    </>
  );
}

export function BeltHead({ belt }: { belt: Belt }) {
  const name = (n: number) => ZONES.find((z) => z.n === n)?.name ?? "";
  return (
    <div className={s.headMain}>
      <div>
        <h2 className={s.sheetTitle}>{belt.question}</h2>
        <p className={s.sheetMeta}>{`${belt.place} (${belt.placeEn}) ก่อนข้ามจาก ${name(belt.from)} ไป ${name(belt.to)}`}</p>
      </div>
    </div>
  );
}

export function BeltBody({ belt }: { belt: Belt }) {
  return (
    <>
      <h3 className={s.sub}>ทำไมต้องตอบให้ได้ก่อน</h3>
      <p className={m.p}>{belt.why}</p>

      <h3 className={s.sub}>ข้ามได้เมื่อ</h3>
      <p className={s.ask}>{belt.gate}</p>
    </>
  );
}
