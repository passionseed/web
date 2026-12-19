"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { moveShip } from "@/app/shift-high/actions";
import { SKILLS, STATIONS, skillById } from "@/lib/content/shift-high";
import type { Skill, Station } from "@/lib/content/shift-high/types";
import { currentLevels, type SkillGrant } from "@/lib/shift-high/progress";
import { layoutSky, PLANETS, ringArcs, SKY_BOX, STAR_R, type SkyPlanet } from "@/lib/shift-high/sky";

import { SkillGlyph, SkillGlyphShape } from "./glyphs";
import m from "./map.module.css";
import s from "./sky.module.css";

export type SkyLayer = "map" | "skills" | "both";

type Props = {
  grants: SkillGrant[];
  /** Where this student's ship is, or null when it has not been placed. */
  station: number | null;
  signedIn: boolean;
  initialLayer?: SkyLayer;
  /** Set when the sky belongs to someone else: hides the ship button and the mentors' evidence notes. */
  ownerName?: string;
  /** Rendered under the title, above the layer toggle. */
  slot?: ReactNode;
};

type View = { x: number; y: number; w: number };
type Size = { w: number; h: number };

const SKY = layoutSky(SKILLS, STATIONS);
const STATION_AT = new Map(SKY.stations.map((p) => [p.n, p]));
const STAR_AT = new Map(SKY.stars.map((p) => [p.id, p]));
const STATION_BY_N = new Map(STATIONS.map((st) => [st.n, st]));
const stationKey = (n: number) => `s${n}`;

/** Everything one hop away, so a tap on a station lights its skills and a tap on a skill lights its stations. */
const NEIGHBOURS = (() => {
  const map = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set([a]));
    map.get(a)!.add(b);
  };
  for (const st of SKY.stations) add(stationKey(st.n), stationKey(st.n));
  for (const star of SKY.stars) add(star.id, star.id);
  for (const l of SKY.links) {
    add(l.skill, stationKey(l.station));
    add(stationKey(l.station), l.skill);
  }
  for (const r of SKY.requires) {
    add(r.from, r.to);
    add(r.to, r.from);
  }
  return map;
})();

const LAYERS: { id: SkyLayer; label: string }[] = [
  { id: "map", label: "แผนที่" },
  { id: "skills", label: "สกิล" },
  { id: "both", label: "ทั้งคู่" },
];

const NARROW = 700;
const MIN_W = 260;

function fitWhole({ w, h }: Size): View {
  const width = Math.max(SKY_BOX.w, (SKY_BOX.h * w) / h);
  return { w: width, x: SKY_BOX.x + SKY_BOX.w / 2 - width / 2, y: SKY_BOX.y + SKY_BOX.h / 2 - (width * h) / w / 2 };
}

function fitPlanet(planet: SkyPlanet, { w, h }: Size): View {
  const width = 2 * (planet.r + 115);
  return { w: width, x: planet.cx - width / 2, y: planet.cy - (width * h) / w / 2 };
}

function planetOf(station: number | null): SkyPlanet {
  const n = station ? STATION_BY_N.get(station)?.planet : 1;
  return PLANETS.find((p) => p.n === n) ?? PLANETS[0];
}

function Rocket({ x, y }: { x: number; y: number }) {
  return (
    <g className={s.ship} transform={`translate(${x} ${y - 58}) rotate(180) scale(0.8)`} aria-hidden>
      <path d="M0 -40 C 14 -26, 16 -6, 12 16 L -12 16 C -16 -6, -14 -26, 0 -40 Z" fill="#fff8ec" />
      <circle cx={0} cy={-12} r={5.5} fill="#01062b" />
      <path d="M-12 2 L -23 21 L -10 16 Z M12 2 L 23 21 L 10 16 Z" fill="#ff8f1a" />
    </g>
  );
}

const onEnterOrSpace = (run: () => void) => (e: KeyboardEvent) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  run();
};

export function SkyMap({ grants, station, signedIn, initialLayer = "both", ownerName, slot }: Props) {
  const [layer, setLayer] = useState<SkyLayer>(initialLayer);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  /** What the sheet shows. It outlives `selected` so the sheet keeps its content while it slides away. */
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [ship, setShip] = useState<number | null>(station);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const svgRef = useRef<SVGSVGElement>(null);
  const sizeRef = useRef<Size | null>(null);
  const startStation = useRef(station);
  const gesture = useRef({ pointers: new Map<number, { x: number; y: number }>(), moved: 0, pinch: 0, hit: null as string | null });

  const levels = useMemo(() => currentLevels(grants), [grants]);
  const grantAt = useMemo(() => new Map(grants.map((g) => [`${g.skillId}:${g.level}`, g])), [grants]);

  // Fit the sky to its box: the whole map on a wide screen, the ship's planet on a phone.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const next = { w: el.clientWidth, h: el.clientHeight };
      if (!next.w || !next.h) return;
      const before = sizeRef.current;
      sizeRef.current = next;
      setSize(next);
      const narrow = next.w < NARROW;
      if (narrow && before && before.w < NARROW) return;
      setView(narrow ? fitPlanet(planetOf(startStation.current), next) : fitWhole(next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const zoomAt = (px: number, py: number, factor: number) => {
    const box = sizeRef.current;
    if (!box) return;
    setView((v) => {
      if (!v) return v;
      const w = Math.min(fitWhole(box).w * 1.15, Math.max(MIN_W, v.w / factor));
      const k = v.w / box.w;
      const k2 = w / box.w;
      return { w, x: v.x + px * k - px * k2, y: v.y + py * k - py * k2 };
    });
  };
  const zoomRef = useRef(zoomAt);
  useEffect(() => {
    zoomRef.current = zoomAt;
  });

  // The wheel listener must be non-passive to stop the page from scrolling while zooming.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomRef.current(e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.12 : 0.89);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const close = () => {
    setOpen(false);
    setSelected(null);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /** Opens the sheet for a station or a skill and, on a phone, moves what it lights up above the sheet. */
  const select = (id: string) => {
    setSelected(id);
    setSheetId(id);
    setOpen(true);
    setError(null);
    const box = sizeRef.current;
    const el = svgRef.current;
    if (!box || !el || box.w >= NARROW) return;
    const points = [...(NEIGHBOURS.get(id) ?? [])]
      .map((key) => STAR_AT.get(key) ?? STATION_AT.get(Number(key.slice(1))))
      .filter((p) => p !== undefined);
    if (!points.length) return;
    // Halfway between the thing tapped and everything it lights up, so both stay in view.
    const self = STAR_AT.get(id) ?? STATION_AT.get(Number(id.slice(1))) ?? points[0];
    const cx = (self.x + points.reduce((sum, p) => sum + p.x, 0) / points.length) / 2;
    const cy = (self.y + points.reduce((sum, p) => sum + p.y, 0) / points.length) / 2;
    const top = el.getBoundingClientRect().top;
    const visible = Math.max(160, Math.min(box.h, window.innerHeight * 0.54 - Math.max(0, top)));
    setView((v) => (v ? { w: v.w, x: cx - v.w / 2, y: cy - ((visible / 2) * v.w) / box.w } : v));
  };

  const goPlanet = (planet: SkyPlanet | null) => {
    const box = sizeRef.current;
    if (box) setView(planet ? fitPlanet(planet, box) : fitWhole(box));
  };

  const local = (e: ReactPointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    g.pointers.set(e.pointerId, local(e));
    g.moved = 0;
    if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()];
      g.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      g.hit = null;
      return;
    }
    g.hit = (e.target as Element).closest<SVGGElement>("[data-id]")?.dataset.id ?? null;
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    const last = g.pointers.get(e.pointerId);
    const box = sizeRef.current;
    if (!last || !box) return;
    const now = local(e);
    g.pointers.set(e.pointerId, now);
    if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinch > 0 && d > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / g.pinch);
      g.pinch = d;
      g.moved = 99;
      return;
    }
    const dx = now.x - last.x;
    const dy = now.y - last.y;
    g.moved += Math.abs(dx) + Math.abs(dy);
    if (g.moved > 6) setView((v) => (v ? { w: v.w, x: v.x - (dx * v.w) / box.w, y: v.y - (dy * v.w) / box.w } : v));
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g.pointers.delete(e.pointerId)) return;
    if (g.pointers.size > 0 || g.moved > 6) return;
    if (g.hit) select(g.hit);
    else close();
  };

  // A cancelled gesture (the browser took over, e.g. a scroll) only forgets the pointer; it never selects.
  const onPointerCancel = (e: ReactPointerEvent<SVGSVGElement>) => {
    gesture.current.pointers.delete(e.pointerId);
  };

  const place = (n: number) =>
    startTransition(async () => {
      setError(null);
      const result = await moveShip(n);
      if (result.ok) setShip(n);
      else setError(result.error);
    });

  const active = hovered ?? selected;
  const lit = active ? NEIGHBOURS.get(active) : undefined;
  const isLit = (id: string) => Boolean(lit?.has(id));
  const viewBox = view && size ? `${view.x} ${view.y} ${view.w} ${(view.w * size.h) / size.w}` : `${SKY_BOX.x} ${SKY_BOX.y} ${SKY_BOX.w} ${SKY_BOX.h}`;
  const scale = view && size ? size.w / view.w : 1;
  const zoomedIn = scale >= 1.2;
  // Star names stay about 12px on screen even when the whole map is zoomed out.
  const nameSize = Math.max(15, 12 / scale);
  const shipPoint = ship ? STATION_AT.get(ship) : undefined;
  const hover = (id: string | null) => (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && gesture.current.pointers.size === 0) setHovered(id);
  };

  const sheetStation = sheetId?.startsWith("s") ? STATION_BY_N.get(Number(sheetId.slice(1))) : undefined;
  const sheetSkill = sheetId && !sheetStation ? skillById(sheetId) : undefined;

  return (
    <>
      {slot}
      <div className={s.bar}>
        <div className={s.toggle} role="group" aria-label="เลือกว่าจะดูอะไร">
          {LAYERS.map((l) => (
            <button key={l.id} type="button" aria-pressed={layer === l.id} onClick={() => setLayer(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <div className={s.jump} role="group" aria-label="ไปที่ดาว">
          {PLANETS.map((p) => (
            <button key={p.n} type="button" onClick={() => goPlanet(p)}>
              {`ดาว ${p.n}`}
            </button>
          ))}
          <button type="button" onClick={() => goPlanet(null)}>
            ทั้งหมด
          </button>
        </div>
      </div>

      <div className={s.stage} data-docked={open ? "true" : "false"}>
        <svg
          ref={svgRef}
          className={s.sky}
          viewBox={viewBox}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label={`แผนที่ SHIFT High: 4 ดาว 12 สถานี กับสกิล ${SKILLS.length} ดวง${ownerName ? ` ของ${ownerName}` : ""}`}
          data-layer={layer}
          data-focus={active ? "true" : "false"}
          data-names={zoomedIn ? "true" : "false"}
          style={{ "--star-name": `${nameSize.toFixed(1)}px` } as CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <g className={s.base}>
            {PLANETS.map((p) => (
              <g key={p.n}>
                <circle cx={p.cx} cy={p.cy} r={p.r} fill={p.fill} />
                <text className={s.planetName} x={p.cx} y={p.cy - p.r - 22} textAnchor="middle">
                  {`ดาว ${p.n} · ${p.name}`}
                </text>
              </g>
            ))}
            <path d={SKY.route} fill="none" stroke="#01062b" strokeWidth={12} strokeLinecap="round" opacity={0.5} />
            <path d={SKY.route} fill="none" stroke="#fff8ec" strokeWidth={4} strokeDasharray="3 13" strokeLinecap="round" />
          </g>

          <g>
            {SKY.links.map((l) => {
              const a = STAR_AT.get(l.skill)!;
              const b = STATION_AT.get(l.station)!;
              const on = active === l.skill || active === stationKey(l.station);
              return <line key={`${l.skill}:${l.station}`} className={s.link} data-hl={on ? "true" : "false"} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            })}
            {SKY.requires.map((r) => {
              const a = STAR_AT.get(r.from)!;
              const b = STAR_AT.get(r.to)!;
              const on = active === r.from || active === r.to;
              return (
                <line key={`${r.from}>${r.to}`} className={s.link} data-kind="requires" data-hl={on ? "true" : "false"} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              );
            })}
          </g>

          {SKY.stations.map((p) => {
            const st = STATION_BY_N.get(p.n)!;
            const id = stationKey(p.n);
            return (
              <g
                key={p.n}
                className={s.station}
                role="button"
                tabIndex={0}
                aria-label={`สถานี ${p.n}: ${st.question}`}
                data-id={id}
                data-hl={isLit(id) ? "true" : "false"}
                data-sel={selected === id ? "true" : "false"}
                onKeyDown={onEnterOrSpace(() => select(id))}
                onPointerEnter={hover(id)}
                onPointerLeave={hover(null)}
              >
                <circle className={s.ring} cx={p.x} cy={p.y} r={34} />
                <circle className={s.node} cx={p.x} cy={p.y} r={25} />
                <text x={p.x} y={p.y + 8} textAnchor="middle">
                  {p.n}
                </text>
              </g>
            );
          })}
          {shipPoint && <Rocket x={shipPoint.x} y={shipPoint.y} />}

          {SKY.stars.map((p) => {
            const skill = skillById(p.id)!;
            const level = Math.min(levels.get(p.id) ?? 0, skill.levels.length);
            const trainable = ship !== null && skill.stations.includes(ship);
            return (
              <g
                key={p.id}
                className={s.star}
                transform={`translate(${p.x} ${p.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${skill.name} เลเวล ${level} จาก ${skill.levels.length}`}
                data-id={p.id}
                data-hl={isLit(p.id) ? "true" : "false"}
                data-sel={selected === p.id ? "true" : "false"}
                data-has={level > 0 ? "true" : "false"}
                data-max={level === skill.levels.length ? "true" : "false"}
                onKeyDown={onEnterOrSpace(() => select(p.id))}
                onPointerEnter={hover(p.id)}
                onPointerLeave={hover(null)}
              >
                <circle className={s.disc} r={STAR_R + 4} />
                <g className={s.in}>
                  {ringArcs(skill.levels.length, STAR_R - 2).map((d, i) => (
                    <path key={d} className={s.seg} d={d} data-state={i < level ? "on" : i === level && trainable ? "next" : "off"} />
                  ))}
                  <g transform="translate(-11.4 -11.4) scale(0.95)">
                    <SkillGlyphShape id={p.id} />
                  </g>
                </g>
                <text className={s.starName} y={STAR_R + 8 + nameSize} textAnchor="middle">
                  {skill.name}
                </text>
              </g>
            );
          })}
        </svg>
        <div className={s.zoom}>
          <button type="button" aria-label="ซูมออก" onClick={() => size && zoomAt(size.w / 2, size.h / 2, 0.74)}>
            −
          </button>
          <button type="button" aria-label="ซูมเข้า" onClick={() => size && zoomAt(size.w / 2, size.h / 2, 1.35)}>
            +
          </button>
        </div>
      </div>

      <p className={m.rule}>
        ยานเราอยู่ที่ <em>สถานีแรกที่ยังตอบไม่ได้</em> แตะสถานีเพื่อดูว่าต้องทำอะไร แตะดาวสกิลเพื่อดูว่าฝึกได้ที่ไหน
      </p>
      <p className={s.legend}>
        <span>
          <i className={s.swatch} style={{ background: "#ffd166" }} />
          เลเวลที่เมนเทอร์ให้แล้ว
        </span>
        <span>
          <i className={s.swatch} style={{ background: "#7fd4ff" }} />
          เลเวลถัดไปที่ฝึกได้ที่สถานีของยาน
        </span>
      </p>

      <aside className={s.sheet} data-open={open ? "true" : "false"} aria-hidden={!open} inert={!open}>
        {sheetStation && (
          <StationSheet
            station={sheetStation}
            levels={levels}
            onClose={close}
            onSkill={select}
            ship={
              ownerName ? null : signedIn ? (
                <>
                  <button className={m.btn} disabled={pending || ship === sheetStation.n} onClick={() => place(sheetStation.n)}>
                    {ship === sheetStation.n ? "ยานเราอยู่ที่นี่" : "ยานเราอยู่ที่สถานีนี้"}
                  </button>
                  {error && <p className={m.error}>{error}</p>}
                </>
              ) : (
                <Link className={m.chip} href="/login?next=/shift-high/map">
                  ล็อกอินเพื่อปักยานของทีม
                </Link>
              )
            }
          />
        )}
        {sheetSkill && (
          <SkillSheet
            skill={sheetSkill}
            level={Math.min(levels.get(sheetSkill.id) ?? 0, sheetSkill.levels.length)}
            ship={ship}
            noteFor={(n) => (ownerName ? undefined : grantAt.get(`${sheetSkill.id}:${n}`)?.evidence)}
            onClose={close}
            onSelect={select}
          />
        )}
      </aside>
    </>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button className={m.close} onClick={onClose} aria-label="ปิด">
      ×
    </button>
  );
}

function StationSheet({
  station,
  levels,
  ship,
  onClose,
  onSkill,
}: {
  station: Station;
  levels: Map<string, number>;
  ship: ReactNode;
  onClose: () => void;
  onSkill: (id: string) => void;
}) {
  return (
    <>
      <div className={s.head}>
        <div>
          <p className={m.kicker}>{`ดาว ${station.planet} · สถานี ${station.n}`}</p>
          <h2 className={m.h2}>{station.question}</h2>
        </div>
        <CloseButton onClose={onClose} />
      </div>

      <p className={m.label}>ทำไมต้องรู้</p>
      <p className={m.p}>{station.soWhat}</p>

      <p className={m.label}>เมนเทอร์จะถามว่า</p>
      <p className={m.ask}>“{station.mentorAsks}”</p>

      <p className={m.label}>ผ่านสถานีนี้เมื่อ</p>
      <ul className={`${m.list} ${s.checks}`}>
        {station.cleared.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>

      <p className={m.label}>สกิลที่ได้ฝึก</p>
      <ul className={s.skillList}>
        {station.skills.map((id) => {
          const skill = skillById(id);
          if (!skill) return null;
          const level = Math.min(levels.get(id) ?? 0, skill.levels.length);
          const next = skill.levels[level];
          return (
            <li key={id}>
              <button type="button" onClick={() => onSkill(id)}>
                <SkillGlyph id={id} size={28} />
                <span>
                  <b>{skill.name}</b>
                  <span className={s.count}>{`${level}/${skill.levels.length}`}</span>
                  <small>{next ? `ถัดไป: ${next.title}` : "ครบทุกเลเวลแล้ว"}</small>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {ship && (
        <>
          <p className={m.label}>ยานของเรา</p>
          {ship}
        </>
      )}
    </>
  );
}

function SkillSheet({
  skill,
  level,
  ship,
  noteFor,
  onClose,
  onSelect,
}: {
  skill: Skill;
  level: number;
  ship: number | null;
  /** The mentor's evidence note for a granted level, when the viewer may see it. */
  noteFor: (level: number) => string | undefined;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const first = ship !== null && skill.stations.includes(ship) ? ship : skill.stations[0];
  return (
    <>
      <div className={s.head}>
        <div className={s.headMain}>
          <SkillGlyph id={skill.id} size={36} />
          <div>
            <h2 className={m.h2}>{skill.name}</h2>
            <p className={m.kicker}>{`${skill.nameEn} · ${level}/${skill.levels.length}`}</p>
          </div>
        </div>
        <CloseButton onClose={onClose} />
      </div>

      <p className={m.p} style={{ marginTop: 12 }}>
        {skill.why}
      </p>

      {skill.stations.length > 0 && (
        <div className={s.goRow}>
          {[first, ...skill.stations.filter((n) => n !== first)].map((n) => (
            <button key={n} type="button" className={n === first ? m.btn : `${m.btn} ${m.ghost}`} onClick={() => onSelect(stationKey(n))}>
              {n === first ? `ไปสถานี ${n}` : `สถานี ${n}`}
            </button>
          ))}
        </div>
      )}

      <p className={m.label}>เมนเทอร์จะถามว่า</p>
      <p className={m.ask}>“{skill.mentorAsks}”</p>

      <ol className={m.levels} style={{ marginTop: 18 }}>
        {skill.levels.map((l) => {
          const note = l.level <= level ? noteFor(l.level) : undefined;
          return (
            <li key={l.level} className={m.level} data-on={l.level <= level ? "true" : "false"}>
              <span className={m.lv}>{l.level === skill.levels.length ? "MAX" : `Lv${l.level}`}</span>
              <div>
                <p className={m.levelTitle}>{l.title}</p>
                <p className={m.levelText}>{l.canDo}</p>
                <p className={m.levelText}>{`เมนเทอร์ต้องเห็น: ${l.evidence}`}</p>
                {note && <p className={m.note}>{`ได้แล้ว · ${note}`}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {skill.requires?.length ? (
        <>
          <p className={m.label}>ควรมีก่อน</p>
          <div className={m.chips}>
            {skill.requires.map((id) => (
              <button key={id} type="button" className={s.chipButton} onClick={() => onSelect(id)}>
                {skillById(id)?.name ?? id}
              </button>
            ))}
          </div>
        </>
      ) : null}

      {skill.learn?.length ? (
        <>
          <p className={m.label}>เรียนต่อ</p>
          <div className={m.chips}>
            {skill.learn.map((l) => (
              <Link key={l.href} className={m.chip} href={l.href}>
                {l.label}
              </Link>
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
